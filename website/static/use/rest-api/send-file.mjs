/* send-file.mjs: sends one file through the REST API of Send, encrypted on this machine, with the same code as send.sgit.ai.
 *
 *   node send-file.mjs report.pdf          Node 22 or newer. No packages
 *
 * The first time it gets our code, the release v0.1.3 of api.send.sgit.ai, into the folder send-v0.1.3. Each time it checks
 * every file of it against the list of hashes of that release, and the list against the hash that stands below.
 *
 * It asks for your access key and for a passphrase, and shows neither. With nobody there to answer, it takes them from the
 * environment variables SEND_ACCESS_KEY and SEND_WORDS. SEND_HOST is another server than https://send.sgraph.ai */
import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { pathToFileURL } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'

const RELEASE = 'https://api.send.sgit.ai/v0.1.3/', LIST = 'cd619b9e99d3ab95b1d62ef7336136b31e5f16978b91924a3665ba394dbf8bd5'
const { env } = process, endpoint = env.SEND_HOST || 'https://send.sgraph.ai', file = process.argv[2]
const stop = why => { console.error(why); process.exit(1) }
if (!file) stop('Give the name of a file.')
const bytes = await readFile(file).catch(() => stop('There is no such file.'))
const send = await ourCode()

const accessToken = env.SEND_ACCESS_KEY || (await ask('Your access key (it is not shown): ')).trim() || stop('There is no access key. Put it in the environment variable SEND_ACCESS_KEY.')
let passphrase = send.secret.tidy(env.SEND_WORDS ?? await ask('A passphrase for the picture (it is not shown), or only Enter for none: '))
while (passphrase && env.SEND_WORDS === undefined && passphrase !== send.secret.tidy(await ask('The same once more: '))) passphrase = send.secret.tidy(await ask('That was not the same. The passphrase again, or only Enter for none: '))

// Encrypts the file, and then calls create, upload and complete.
const api = new send.SendTransfers({ endpoint, accessToken })
const { transferId, keyString, deleteSecret } = await api.send({ bytes, filename: path.basename(file), expiresAt: Date.now() + 7 * 86400e3, revocable: true })
    .catch(e => stop(`It was not sent. ${e.message} ${e.detail ?? ''}`))
await rm(file + '.private.json', { force: true })          // an old one would keep the rights that it had
await writeFile(file + '.private.json', JSON.stringify({ key: keyString, delete_secret: deleteSecret, transfer_id: transferId }), { mode: 0o600, flag: 'wx' })

// The picture: where the file is and its key, encrypted, as a QR code with no web address in it.
const sealed = await send.secret.seal({ text: `1\n${transferId}\n${keyString}`, template: 'file', opens: passphrase ? 'passphrase' : 'open', passphrase, endsAt: null })
const code = send.qr.modules(send.secret.toText(Buffer.concat([Buffer.from('file.'), sealed])), { ecc: 'M' })
await writeFile(file + '.png', png(code))
console.log(`${file}.png opens it at https://send.sgit.ai/open/, ${passphrase ? 'with your passphrase' : 'for whoever has it'}`)

/** Our released code. Nothing of it runs before all of it is checked. */
async function ourCode() {
    const folder = path.join(import.meta.dirname, 'send-v0.1.3')
    /** A file from the folder, or from the release when it is not there or not the right one. */
    async function get(name, hash) {
        const at = path.join(folder, name), right = data => createHash('sha256').update(data).digest('hex') === hash
        const kept = await readFile(at).catch(() => null)
        if (kept && right(kept)) return kept
        const data = Buffer.from(await fetch(RELEASE + name).then(a => a.ok ? a.arrayBuffer() : stop(`${RELEASE}${name} did not come: ${a.status}`), () => stop(`${RELEASE}${name} did not come.`)))
        if (!right(data)) stop(`${RELEASE}${name} is not the file that we released. Nothing was run and nothing was sent.`)
        await mkdir(path.dirname(at), { recursive: true }); await writeFile(at, data)
        return data
    }
    const { entries } = JSON.parse(await get('manifest.json', LIST))
    for (const [name, { sha256 }] of Object.entries(entries)) if (/^(send|vendor)\/.*\.m?js$/.test(name)) await get(name, sha256)
    await writeFile(path.join(folder, 'package.json'), '{ "type": "module" }')
    return import(pathToFileURL(path.join(folder, 'send/send-api.js')))
}
/** An answer that is not shown while it is typed. Empty when nobody is there. */
async function ask(question) {
    if (!process.stdin.isTTY) return ''
    process.stderr.write(question)
    const lines = createInterface({ input: process.stdin, output: new Writable({ write: (a, b, ok) => ok() }), terminal: true })
    lines.on('SIGINT', () => { process.stderr.write('\n'); process.exit(130) })
    const answer = await lines.question(''); lines.close(); process.stderr.write('\n')
    return answer
}
/** A QR code as a black and white PNG: 8 pixels for each square, and 4 squares of white around it. */
function png({ size, dark }, scale = 8, quiet = 4) {
    const side = (size + 2 * quiet) * scale, rows = Buffer.alloc((side + 1) * side), head = Buffer.alloc(13)
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
        const r = Math.floor(y / scale) - quiet, c = Math.floor(x / scale) - quiet
        rows[y * (side + 1) + 1 + x] = r >= 0 && c >= 0 && r < size && c < size && dark(r, c) ? 0 : 255
    }
    head.writeUInt32BE(side, 0); head.writeUInt32BE(side, 4); head[8] = 8
    const part = (name, data) => { const body = Buffer.concat([Buffer.from(name), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out }
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), part('IDAT', deflateSync(rows)), part('IEND', Buffer.alloc(0))])
}

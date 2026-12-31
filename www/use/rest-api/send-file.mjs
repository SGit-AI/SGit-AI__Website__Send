/* send-file.mjs: sends one file through the REST API of Send, encrypted on this machine, with the same code as send.sgit.ai.
 *
 *   node send-file.mjs report.pdf                      two pictures, report.pdf.png and report.pdf.key.png: whoever has both
 *   node send-file.mjs report.pdf --for THEIR-KEY      one picture that only their key opens (a file with their public key, "to.…")
 *   node send-file.mjs report.pdf --anybody            one picture, and whoever has it can open the file
 *
 * Node 22 or newer. No packages.
 *
 * The first time it gets our code, the release v0.1.3 of api.send.sgit.ai, into the folder send-v0.1.3. Each time it checks
 * every file of it against the list of hashes of that release, and the list against the hash that stands below.
 *
 * It asks for your access key, and does not show it. With nobody there to answer, it takes it from SEND_ACCESS_KEY.
 * SEND_HOST is another server than https://send.sgraph.ai. There are no words any more: when SEND_WORDS is set, it stops before it sends anything. */
import { createHash, randomInt } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { pathToFileURL } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'

const RELEASE = 'https://api.send.sgit.ai/v0.1.3/', LIST = 'cd619b9e99d3ab95b1d62ef7336136b31e5f16978b91924a3665ba394dbf8bd5'
const { env } = process, endpoint = env.SEND_HOST || 'https://send.sgraph.ai', [file, ...options] = process.argv.slice(2), LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'
const stop = why => { console.error(why); process.exit(1) }
if ('SEND_WORDS' in env) stop('SEND_WORDS is set, and a picture with words is made no more. Nothing was sent. Now there are two pictures that go by two ways (the default), --for THEIR-KEY for one person, or --anybody for whoever has the picture. Take SEND_WORDS out of the environment.')
if (!file) stop('Give the name of a file.')
const how = !options.length ? 'pair' : options.length === 1 && options[0] === '--anybody' ? 'anybody' : options.length === 2 && options[0] === '--for' ? 'person' : stop('After the file: nothing (two pictures), --for THEIR-KEY, or --anybody.')
const theirs = how === 'person' ? (await readFile(options[1], 'utf8').catch(() => stop(`There is no file ${options[1]}.`))).trim().replace(/^https:\/\/send\.sgit\.ai\/send\/#/, '') : null
const bytes = await readFile(file).catch(() => stop('There is no such file.'))
const send = await ourCode()
const to = theirs === null ? null : await send.keys.readPublicKey(theirs).then(k => k.publicKey, () => stop(`${options[1]} is not a public key as our pages give it: one line, "to." and letters. Nothing was sent.`))

const accessToken = env.SEND_ACCESS_KEY || (await ask('Your access key (it is not shown): ')).trim() || stop('There is no access key. Put it in the environment variable SEND_ACCESS_KEY.')

// Encrypts the file, and then calls create, upload and complete.
const api = new send.SendTransfers({ endpoint, accessToken })
const { transferId, keyString, deleteSecret } = await api.send({ bytes, filename: path.basename(file), expiresAt: Date.now() + 7 * 86400e3, revocable: true })
    .catch(e => stop(`It was not sent. ${e.message} ${e.detail ?? ''}`))
await rm(file + '.private.json', { force: true })          // an old one would keep the rights that it had
await writeFile(file + '.private.json', JSON.stringify({ key: keyString, delete_secret: deleteSecret, transfer_id: transferId }), { mode: 0o600, flag: 'wx' })

// The pictures: where the file is and its key, encrypted, as QR codes with no web address in them.
const text = `1\n${transferId}\n${keyString}`, qr = (bytes, at) => writeFile(at, png(send.qr.modules(send.secret.toText(Buffer.from(bytes)), { ecc: 'M' })))
await rm(file + '.key.png', { force: true })          // one from before would go with the wrong file
if (how === 'pair') {          // the key of the open kind goes into a picture of its own (pair.mjs on our pages)
    const mark = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''), sealed = Buffer.from(await send.secret.seal({ text, template: `file-${mark}`, opens: 'open', endsAt: null }))
    await qr(Buffer.concat([Buffer.from(`part.${mark}file.`), sealed.subarray(0, 5), sealed.subarray(37)]), file + '.png'); await qr(Buffer.concat([Buffer.from(`key.${mark}`), sealed.subarray(5, 37)]), file + '.key.png')
    console.log(`${file}.png and ${file}.key.png open it at https://send.sgit.ai/open/, together. Send them by two different ways, never in the same chat. Pair ${mark}.`)
} else {
    const sealed = await send.secret.seal({ text, template: 'file', opens: to ? 'person' : 'open', to: to ?? undefined, endsAt: null })
    await qr(Buffer.concat([Buffer.from('file.'), sealed]), file + '.png')
    console.log(`${file}.png opens it at https://send.sgit.ai/open/, ${to ? `only with the key ${send.secret.inspect(sealed).to}` : 'for whoever has it'}`)
}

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

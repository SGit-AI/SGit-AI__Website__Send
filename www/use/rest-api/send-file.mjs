/* send-file.mjs: sends one file through the REST API of Send, encrypted on this machine, with the same code as send.sgit.ai.
 *
 *   git clone --depth 1 https://github.com/SGit-AI/SGit-AI__Website__Send__API
 *   node send-file.mjs report.pdf          Node 22 or newer. No packages
 *
 * SEND_ACCESS_KEY  your access key    SEND_WORDS  a passphrase for the picture, if you want one    SEND_HOST  another server */
import { readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import * as send from './SGit-AI__Website__Send__API/releases/v0.1.3/send/send-api.js'

const { SEND_ACCESS_KEY: accessToken, SEND_WORDS: passphrase, SEND_HOST: endpoint = 'https://send.sgraph.ai' } = process.env, file = process.argv[2]
if (!file || !accessToken) { console.error('Give the name of a file, and set SEND_ACCESS_KEY'); process.exit(1) }

// Encrypts the file, and then calls create, upload and complete.
const api = new send.SendTransfers({ endpoint, accessToken })
const { transferId, keyString, deleteSecret } = await api.send({ bytes: await readFile(file), filename: basename(file), expiresAt: Date.now() + 7 * 86400e3, revocable: true })
    .catch(e => { console.error(`It was not sent. ${e.message} ${e.detail ?? ''}`); process.exit(1) })
await writeFile(file + '.private.json', JSON.stringify({ key: keyString, delete_secret: deleteSecret, transfer_id: transferId }), { mode: 0o600 })

// The picture: where the file is and its key, encrypted, as a QR code with no web address in it.
const sealed = await send.secret.seal({ text: `1\n${transferId}\n${keyString}`, template: 'file', opens: passphrase ? 'passphrase' : 'open', passphrase, endsAt: null })
const code = send.qr.modules(send.secret.toText(Buffer.concat([Buffer.from('file.'), sealed])), { ecc: 'M' })
await writeFile(file + '.png', png(code))
console.log(`${file}.png opens it at https://send.sgit.ai/open/, ${passphrase ? 'with your passphrase' : 'for whoever has it'}`)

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

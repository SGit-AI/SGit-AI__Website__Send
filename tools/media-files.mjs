/* media-files.mjs: the list of the files in the public vault behind /admin/media/, with their size and SHA-256 (Issues__Send #501).
 *
 *   node tools/media-files.mjs            writes website/data/media-files.json. Do it after somebody pushed to the vault
 *   node tools/media-files.mjs --check    opens the real vault and gets every file that the page offers. For every day, and not for the gate: it needs the network
 *
 * SEND_API=<a checkout of api.send.sgit.ai>. The vault is read with its public read key, which stands in media.json. */
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), json = async f => JSON.parse(await readFile(path.join(ROOT, f), 'utf8')), LIST = 'website/data/media-files.json'
const pin = await json('tools/api.json'), api = process.env.SEND_API ?? path.join(ROOT, '..', 'SGit-AI__Website__Send__API')
const { vault } = await import(path.resolve(api, 'releases', pin.release, 'send/send-api.js')), media = await json('website/data/media.json')
;(await import(path.resolve(api, 'releases', pin.release, 'tests/_lib.mjs'))).loadVaultLibrary(); await vault.ready(); const box = await vault.openReadOnly(vault.client({ endpoint: 'https://send.sgraph.ai' }), media.vault.key)
const wanted = [...new Set(media.items.flatMap(i => [...i.play ?? [], ...i.get ?? [], ...i.pictures ?? []].map(f => f.file).concat(i.show ?? [])))].sort(), check = process.argv.includes('--check'), was = check ? (await json(LIST)).files : {}, files = {}
let bad = 0
for (const f of wanted) {
    const at = f.lastIndexOf('/'), bytes = await vault.readFile(box, '/' + f.slice(0, at), f.slice(at + 1)).then(b => new Uint8Array(b), e => { bad++; console.error(`${f}: ${e.message}`) }); if (!bytes) continue
    files[f] = { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
    if (check && files[f].sha256 !== was[f]?.sha256) { bad++; console.error(`${f}: not the file that the list has`) }
}
if (!check && !bad) await writeFile(path.join(ROOT, LIST), JSON.stringify({ note: 'Made by tools/media-files.mjs from the public vault. Do not edit.', files }, null, 1) + '\n')
console.log(`${Object.keys(files).length} files, ${bad} wrong`); process.exit(bad ? 1 : 0)

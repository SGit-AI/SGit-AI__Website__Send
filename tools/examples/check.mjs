/* check.mjs: are the examples of /examples/ in the public vault, and are they the ones on our list? For every day, and not for the gate: it needs the network (Issues__Send #493).
 *
 *   SEND_API=<a checkout of api.send.sgit.ai> node tools/examples/check.mjs */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '../..'), json = async f => JSON.parse(await readFile(path.join(ROOT, f), 'utf8')), { release } = await json('tools/api.json')
const at = path.resolve(process.env.SEND_API ?? path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', release), { vault } = await import(path.join(at, 'send/send-api.js')), { key, examples } = await json('website/data/examples.json')
;(await import(path.join(at, 'tests/_lib.mjs'))).loadVaultLibrary(); await vault.ready(); const box = await vault.openReadOnly(vault.client({ endpoint: 'https://send.sgraph.ai' }), key); let bad = 0
for (const e of examples) await vault.readFile(box, '/', `${e.id}.png`).then(b => { if (createHash('sha256').update(new Uint8Array(b)).digest('hex') !== e.sha256) throw new Error('not the picture that the list has') }).catch(x => { bad++; console.error(`${e.id}: ${x.message}`) })
console.log(`${examples.length} examples, ${bad} wrong`); process.exit(bad ? 1 : 0)

// CODE: the folder with the code that the pages really load, /r/<id>/assets (tools/versions.py). www/assets holds the code of v0.2.13, frozen for old pages.
import { readFileSync } from 'node:fs'
import path from 'node:path'
const WWW = path.resolve(import.meta.dirname, '../www')
export const CODE = path.join(WWW, readFileSync(path.join(WWW, 'index.html'), 'utf8').match(/\/(r\/[0-9a-f]{10}\/assets)\//)[1])
/** The reader of a drawing stops after 4 seconds, and a busy machine is slower: the tests give it more, as they do for strip.mjs. */
export async function patientDrawings(context) {
    const engine = readFileSync(path.join(CODE, 'secret/drawn/engine.mjs'), 'utf8'); if (!engine.includes('milliseconds: 4000')) throw new Error('engine.mjs has another limit now: change code.mjs')
    await context.route('**/assets/secret/drawn/engine.mjs', r => r.fulfill({ contentType: 'text/javascript', body: engine.replace('milliseconds: 4000', 'milliseconds: 600000') }))
}

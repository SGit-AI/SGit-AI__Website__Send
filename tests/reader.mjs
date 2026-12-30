/* reader.mjs: /feedback/ writes only to the readers that stand in page.mjs. A test has a made-up reader, whose private key it holds: this puts it into that line, in the browser of the test alone.
 * bundles: { label, encrypt, sign }, as in a key file. With none, the page is as it is built. */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { CODE } from './code.mjs'
export const LINE = /^const READERS = \[.*\]$/m
export const pageCode = () => { const code = readFileSync(path.join(CODE, 'feedback/page.mjs'), 'utf8'); if (!LINE.test(code)) throw new Error('page.mjs names its readers in another way now: change reader.mjs'); return code }
const whole = pem => `sha256:${createHash('sha256').update(Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ''), 'base64')).digest('hex')}`
export const readBy = (context, ...bundles) => context.route('**/assets/feedback/page.mjs', r => r.fulfill({ contentType: 'text/javascript', body: pageCode().replace(LINE, () => `const READERS = ${JSON.stringify(bundles.map(b => ({ name: b.label, key: whole(b.encrypt), signs: whole(b.sign) })))}`) }))

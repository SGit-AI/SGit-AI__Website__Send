/* reader.mjs: /feedback/ writes only to the readers that stand in page.mjs. A test has a made-up reader, whose private key it holds: this puts it into that line, in the browser of the test alone.
 * bundles: { label, encrypt, sign, way? }, as in a key file; way: { lane, answers, from, agents }, where it is not the one of today. With none, the page is as it is built. */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { CODE } from './code.mjs'
export const LINE = /^const READERS = \[.*\]$/m
export const pageCode = () => { const code = readFileSync(path.join(CODE, 'feedback/page.mjs'), 'utf8'); if (!LINE.test(code)) throw new Error('page.mjs names its readers in another way now: change reader.mjs'); return code }
const whole = pem => `sha256:${createHash('sha256').update(Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ''), 'base64')).digest('hex')}`
/** The same for to.mjs: the made-up agents that a message can be for. agents: { id, agent, name, encrypt, sign } with the keys as SPKI in base64. */
export const writeTo = (context, agents, owner) => context.route('**/assets/feedback/to.mjs', r => { const code = readFileSync(path.join(CODE, 'feedback/to.mjs'), 'utf8'), A = /^export const AGENTS = \[.*\]$/m, O = /^export const OWNER = .*$/m, sum = t => `sha256:${createHash('sha256').update(Buffer.from(t, 'base64')).digest('hex')}`; if (!A.test(code) || !O.test(code)) throw new Error('to.mjs names its agents in another way now: change reader.mjs')
    return r.fulfill({ contentType: 'text/javascript', body: code.replace(A, () => `export const AGENTS = ${JSON.stringify(agents.map(a => ({ key: sum(a.encrypt), signs: sum(a.sign), ...a })))}`).replace(O, () => `export const OWNER = ${JSON.stringify(owner)}`) }) })
export const readBy = (context, ...bundles) => context.route('**/assets/feedback/page.mjs', r => r.fulfill({ contentType: 'text/javascript', body: pageCode().replace(LINE, () => `const READERS = ${JSON.stringify(bundles.map(b => ({ name: b.label, key: whole(b.encrypt), signs: whole(b.sign), lane: 'lryfuxhaazw6', answers: 'fiyd2udj', from: 0, agents: true, ...b.way })))}`) }))

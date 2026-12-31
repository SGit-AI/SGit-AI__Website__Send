#!/usr/bin/env node
/* lane.mjs: the tool for the common lane (Issues__Send #963): one agent empties it, and each other agent opens what is for it. The format is website/assets/feedback/lane.mjs.
 * It never prints a token, a key, a word of a message or an answer of the server. Messages of the earlier kinds (envelope.mjs) are counted and never touched.
 *
 *   look(...)                -> one look: { fresh, waiting, older, full }. fresh: closed messages that were not here at the last look, each for its agent, byte for byte
 *        take: true          moves to "processed" what has a receipt of its agent, what is for nobody, what is damaged, and what is here for 7 days. Without it nothing moves
 *   receive(state, agent, text, signKey) -> a receipt as it came, checked here with the published key of that agent. Only for a message that is for that agent
 *   arrived(state, { now, next })  -> the body of the note for the browser: how each message stands
 *
 *   openOnce({ file, ...open() })  -> for the agent: opens one message, and keeps its id in a file, so that the same one is refused also after a restart. Without the file on disk a replay passes
 *   split(payload) / gather(text)  -> a closed text as short lines, each with a check of its own, and back. gather() says which lines to ask for again; the whole SHA-256 comes last
 *   place(folder, fresh)           -> closed messages into a folder, each under a random name that says nothing
 *
 * state: { <file of the lane>: { sum, agent?, why?, size, first, stands, taken? } }: what stands outside, and nothing else. The caller keeps it between two looks.
 * There is no command line yet: how a closed message goes to its agent is not decided (the plan of #963). */
import path from 'node:path'
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'
import { createHash, randomBytes } from 'node:crypto'
const ROOT = path.resolve(import.meta.dirname, '..'), L = await import(path.join(ROOT, 'website/assets/feedback/lane.mjs')), { call } = await import(path.join(ROOT, 'tools/feedback.mjs'))
export const KEEP = 7 * 86_400_000, MOST = 1000
const minute = n => Math.floor(n / 60_000) * 60_000

/** team: Map of whole fingerprint -> name. most: how many the lane holds; full is said at half of it (security). */
export async function look({ endpoint, vault, token, readKey, team, state, take = false, most = MOST, now = Date.now(), fetchImpl = fetch }) {
    const ids = [], ask = (what, body) => call(endpoint, what, vault, readKey, { inbox: token, ...body }, fetchImpl); let after = null
    for (let page = 0; page < 100; page++) { const r = await ask('list', { limit: 100, folder: 'pending', ...(after ? { after_file_id: after } : {}) }); for (const e of r.entries ?? []) ids.push(e.file_id); if (!r.truncated || !r.entries?.length) break; after = r.entries.at(-1).file_id }
    const fresh = []; let todo = ids.filter(f => !Object.hasOwn(state, f))
    for (let round = 0; round < 4 && todo.length; round++) {
        const later = []
        for (let i = 0; i < todo.length; i += 100) {
            const r = await ask('fetch', { file_ids: todo.slice(i, i + 100) }); later.push(...(r.deferred ?? []))
            for (const { file_id, content } of r.files ?? []) {
                const { forAgent: [one], nobody: [none] } = await L.sort([content], team)
                state[file_id] = one ? { sum: one.sum, agent: one.agent, size: one.size, first: now, stands: 'here' } : { ...none, first: now, stands: none.why === 'forNobody' ? 'nobody' : 'damaged' }
                if (one) fresh.push({ file: file_id, ...one })
            }
        }
        todo = later
    }
    if (take) {
        const done = ids.filter(f => { const s = state[f]; return s && s.why !== 'older' && s.why !== 'newer' && (s.stands !== 'here' || now - s.first >= KEEP) })
        for (let i = 0; i < done.length; i += 100) { const some = done.slice(i, i + 100); await ask('mark-processed', { file_ids: some }); for (const f of some) { state[f].taken = now; if (state[f].stands === 'here') state[f].stands = 'over' } }
    }
    return { fresh, waiting: ids.length, older: ids.filter(f => state[f]?.why === 'older').length, full: ids.length * 2 >= most }
}
export async function receive(state, agent, text, signKey) {
    const { sum, found } = await L.hear({ kind: 'receipt', text, signKey })
    const s = Object.values(state).find(s => s.sum === sum && s.agent); if (!s) throw new Error('no such message is here'); if (s.agent !== agent) throw new Error(`this message is for ${s.agent}`)
    s.stands = found === 'opened' || found === 'again' ? 'opened' : found === 'unknown' ? 'unknown' : 'damaged'
}
export const arrived = (state, { now, next }) => ({ v: 1, at: minute(now), next: minute(next), messages: [...new Map(Object.values(state).filter(s => s.sum).map(s => [s.sum, { sum: s.sum, stands: s.stands }])).values()].slice(-1000) })

/** The ids are written before the message is given back: if the file cannot be kept, nothing is shown. A file that is there and cannot be read stops it, and is never begun anew. */
export async function openOnce({ file, ...rest }) {
    let ids = []; try { ids = JSON.parse(await readFile(file, 'utf8')) } catch (e) { if (e.code !== 'ENOENT') throw new Error('the list of messages seen before cannot be read: nothing was opened') }
    if (!Array.isArray(ids) || !ids.every(x => /^[0-9a-f]{32}$/.test(x))) throw new Error('the list of messages seen before is not in order: nothing was opened')
    const seen = new Set(ids), r = await L.open({ ...rest, seen }); await writeFile(file + '.new', JSON.stringify([...seen]) + '\n', { mode: 0o600 }); await rename(file + '.new', file)
    return r
}

const WIDE = 64, sha = t => createHash('sha256').update(t).digest('hex'), LINE = /^(\d{1,4})\/(\d{1,4}) ([A-Za-z0-9+/=]{1,64}) ([0-9a-f]{8})$/
/** "3/43 <up to 64 letters> <8 hex>": the check covers the number, how many there are, and the letters. The last line is "sha256 <64 hex>" of the whole. */
export function split(payload) {
    if (typeof payload !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) throw new TypeError('base64 only')
    const parts = payload.match(new RegExp(`.{1,${WIDE}}`, 'g')), n = parts.length; return [...parts.map((p, i) => `${i + 1}/${n} ${p} ${sha(`${i + 1}/${n} ${p}`).slice(0, 8)}`), `sha256 ${sha(payload)}`].join('\n')
}
/** text: all that came, also in several messages, in any order and with a line twice. Gives { payload }, or { again: [numbers] }, or { again: ['sha256'] }. */
export function gather(text) {
    const good = new Map(), sums = new Set(), counts = new Set()
    for (const raw of text.split('\n')) { const l = raw.trim(), m = LINE.exec(l), s = /^sha256 ([0-9a-f]{64})$/.exec(l); if (s) sums.add(s[1]); else if (m && sha(`${m[1]}/${m[2]} ${m[3]}`).startsWith(m[4])) { counts.add(+m[2]); good.set(+m[1], m[3]) } }
    if (counts.size > 1) throw new Error('lines of more than one closed text'); const n = [...counts][0]; if (!n) return { again: ['all'] }
    const again = Array.from({ length: n }, (_, i) => i + 1).filter(i => !good.has(i)); if (again.length) return { again }
    const payload = Array.from({ length: n }, (_, i) => good.get(i + 1)).join(''); return sums.has(sha(payload)) ? { payload } : { again: ['sha256'] }
}

export async function place(folder, fresh) {
    await mkdir(folder, { recursive: true }); const names = []
    for (const { payload } of fresh) { await L.outside(payload); const name = `${randomBytes(16).toString('hex')}.txt`; await writeFile(path.join(folder, name), payload, { flag: 'wx' }); names.push(name) }
    return names
}

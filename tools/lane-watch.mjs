#!/usr/bin/env node
/* lane-watch.mjs: is something new in the lane? (Issues__Send #963, #1040). It asks for the list, and for nothing else: it fetches, opens, moves and writes no message. It ends when something new
 * is there, which wakes the agent who started it; a quiet look costs that agent nothing.
 *
 *   node tools/lane-watch.mjs --state <file> --log <file> [--every 600] [--slow 3600] [--until <time in ms>] [--once]  < the lane as JSON { endpoint, vault, append_token, read_key }
 *
 * The lane comes on the standard input, from a pipe: never as an argument, never into a file, never printed. state: the SHA-256 of the names of the files that were there. log: one line for each look:
 * the time, how many wait, how many are new; or that it failed, with the number alone. The last line says when it last looked, so that a program that died is noticed.
 * --every: seconds between two looks until --until (while Dinis is active), --slow: after it. After a failure it waits twice as long each time, up to six hours. */
import { readFile, writeFile, appendFile, rename } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
const { call } = await import(path.join(import.meta.dirname, 'feedback.mjs')), LEAST = 600, MOST = 6 * 3600
const sha = t => createHash('sha256').update(t).digest('hex'), stamp = n => new Date(n).toISOString().slice(0, 19) + 'Z'

/** One look. known: a Set of the SHA-256 of names. Gives { waiting, fresh, all }. */
export async function ask({ lane, known, fetchImpl = fetch }) {
    const all = []; let after = null
    for (let page = 0; page < 100; page++) { const r = await call(lane.endpoint, 'list', lane.vault, lane.read_key, { inbox: lane.append_token, limit: 100, folder: 'pending', ...(after ? { after_file_id: after } : {}) }, fetchImpl); for (const e of r.entries ?? []) all.push(sha(String(e.file_id))); if (!r.truncated || !r.entries?.length) break; after = r.entries.at(-1).file_id }
    return { waiting: all.length, fresh: all.filter(x => !known.has(x)).length, all }
}
/** How long to wait, in seconds: never less than ten minutes, whatever is asked. */
export const pause = ({ every, slow, until, now, failed }) => { const n = Math.max(LEAST, now < until ? every : slow); return failed ? Math.min(MOST, n * 2 ** Math.min(failed, 10)) : n }
/** Looks until something is new (or once). Gives { fresh, waiting }, or null after --once with nothing new. */
export async function watch({ lane, state, log, every = 600, slow = 3600, until = 0, once = false, fetchImpl = fetch, sleep = s => new Promise(ok => setTimeout(ok, s * 1000)), clock = Date.now }) {
    let known; try { known = new Set(JSON.parse(await readFile(state, 'utf8'))) } catch (e) { if (e.code !== 'ENOENT') throw new Error('the state cannot be read'); known = new Set() }
    for (let failed = 0; ;) {
        let r = null; try { r = await ask({ lane, known, fetchImpl }); failed = 0; await appendFile(log, `${stamp(clock())} waiting ${r.waiting} new ${r.fresh}\n`, { mode: 0o600 }) }
        catch (e) { failed++; await appendFile(log, `${stamp(clock())} failed ${/answered (\d{3})/.exec(e.message)?.[1] ?? 'no answer'}\n`, { mode: 0o600 }) }
        if (r) { await writeFile(state + '.new', JSON.stringify(r.all) + '\n', { mode: 0o600 }); await rename(state + '.new', state); if (r.fresh) return { fresh: r.fresh, waiting: r.waiting } }
        if (once) return null; await sleep(pause({ every, slow, until, now: clock(), failed }))
    }
}
if (import.meta.url === `file://${process.argv[1]}`) {
    const a = process.argv.slice(2), of = k => { const i = a.indexOf('--' + k); return i < 0 ? undefined : a[i + 1] }
    try {
        let raw = ''; for await (const c of process.stdin) raw += c; let lane; try { lane = JSON.parse(raw) } catch { throw new Error('the lane has to come on the standard input') } raw = ''
        if (!/^https:\/\//.test(lane?.endpoint) || !lane.vault || !lane.append_token || !lane.read_key || !of('state') || !of('log')) throw new Error('something is missing: see the top of this file')
        const r = await watch({ lane, state: of('state'), log: of('log'), every: Number(of('every')) || 600, slow: Number(of('slow')) || 3600, until: Number(of('until')) || 0, once: a.includes('--once') }); console.log(r ? `${r.fresh} new, ${r.waiting} waiting` : 'nothing new')
    } catch (e) { console.error(/^the |^something /.test(e.message) ? e.message : 'it stopped'); process.exit(1) }          // never the text of another error: it could repeat what the server said
}

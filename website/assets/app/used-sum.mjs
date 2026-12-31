/* used-sum.mjs: the numbers of /sent/used/ (Issues__Send #490). Pure: it takes the entries of the keyring, what Google said, and gives numbers. It asks nobody and keeps nothing.
 *   ofFiles(entries, now) -> { works: [entries], room, soon: [{ e, name, ends }], noEnd, unsized, over: [entries] }
 *       works  not stopped and not past its end, as far as this browser knows. room: the bytes of those whose size is known; unsized: how many have none
 *       soon   those that end in the next seven days, the first one first. noEnd: how many never end, or we do not know when. over: stopped, or past their end
 *   ofDrive(files, entries) -> { made, room, personas, others, othersRoom }      files: what listMine() gave. made: what was sent and what somebody keeps (#508). The preview of a large file counts in room, and not as a file
 *   ofRoom(quota)           -> { limit, used, left, bin } in bytes; limit and left are null when Google names no limit; or null when it said nothing that is a number */
import { stateOf, nameOf } from './sent-list.mjs'
import { join, PREVIEW } from './drive-list.mjs'

const WEEK = 7 * 86400000, size = x => { const n = Number(x); return Number.isFinite(n) && n >= 0 ? n : 0 }, sum = l => l.reduce((n, x) => n + size(x), 0)
export function ofFiles(entries, now = Date.now()) {
    const over = entries.filter(e => ['stopped', 'ended', 'gone'].includes(stateOf(e, undefined, now)[0])), gone = new Set(over), works = entries.filter(e => !gone.has(e))
    return { works, over, room: sum(works.map(e => e.size)), unsized: works.filter(e => !size(e.size)).length, noEnd: works.filter(e => !e.ends).length,
        soon: works.filter(e => e.ends && e.ends - now <= WEEK).sort((a, b) => a.ends - b.ends).map(e => ({ e, name: nameOf(e), ends: e.ends })) }
}
export function ofDrive(files, entries) {
    const { ours, kept, others, identities } = join(files, entries)
    return { made: ours.length + kept.length, room: sum([...ours.map(x => x.file), ...kept].map(f => f.size)) + sum(files.filter(f => f.appProperties?.kind === PREVIEW).map(f => f.size)), personas: identities, others: others.length, othersRoom: sum(others.map(f => f.size)) }
}
export function ofRoom(q) {
    const n = x => typeof x === 'string' && /^\d{1,18}$/.test(x) ? Number(x) : null, used = n(q?.usage), limit = n(q?.limit); if (used === null) return null
    return { used, limit, left: limit === null ? null : Math.max(0, limit - used), bin: n(q?.usageInDriveTrash) }
}

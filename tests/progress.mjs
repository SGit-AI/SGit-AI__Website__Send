/* progress.mjs: what a part of the tests was doing when run.mjs stopped it. It said "something hangs" for every one, and on 31 December 2026 that was wrong: 19 of the 20 tests of
 * feedback_page had passed, one after the other, and only the time in parts.json was old. As a reporter of node it writes one line when a test begins and one when it ends, to a file that is still there after the stop. */
export default async function* reporter(source) {
    for await (const { type, data } of source) if (type === 'test:fail') { const r = redLine(data); if (r) yield JSON.stringify({ red: r }) + '\n' } else if ((type === 'test:dequeue' || type === 'test:complete') && !(data.nesting === 0 && /\.mjs$/.test(data.name))) yield JSON.stringify({ at: Date.now(), ends: type === 'test:complete', suite: type === 'test:complete' && data.details?.type === 'suite', id: `${data.nesting} ${data.line}:${data.column} ${data.name}`, name: data.name }) + '\n'
}
/** One red test as { name, says, at }: what it says, and the line of the test file where it stopped. Nothing for a test that is only red because one inside it is, or because one around it ended. */
function redLine({ name, file, line, details }) {
    const e = details?.error, kind = e?.failureType; if (kind === 'subtestsFailed' || kind === 'cancelledByParent' || kind === 'parentAlreadyFinished') return null
    const c = e?.cause ?? e, says = String(c?.message ?? c ?? 'it says nothing').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 6).join(' / '), stack = [...String(c?.stack ?? '').matchAll(/(test_\w+\.mjs):(\d+)(?::\d+)?/g)][0]
    return { name: /\.mjs$/.test(name) ? 'the end of the file, after its tests' : name, says: says.length > 400 ? says.slice(0, 399) + '…' : says, at: stack ? `tests/${stack[1]}:${stack[2]}` : file ? `tests/${file.split(/[\\/]/).pop()}:${line}` : '' }
}
/** Every red test that the reporter wrote down, also of a part that was stopped later. */
export const reds = text => text.split('\n').flatMap(l => { try { return JSON.parse(l).red ?? [] } catch { return [] } })
/** All red lines of a run, the last thing that it says. Until 31 December 2026 only the first of each part was named, and two of three were found a run later (Issues__Send #535). bad: [{ name, why, reds, again }]. */
export function redList(bad) {
    if (!bad.length) return ''
    const n = bad.reduce((n, r) => n + Math.max(1, r.reds.length), 0), one = r => [...r.reds.map(x => `    ${x.at ? `${x.at}  ` : ''}${x.name}${x.says && `\n        ${x.says}`}`), ...r.reds.length && !r.stopped ? [] : [`    ${r.why}`]].join('\n')
    return `ALL THAT IS RED: ${n} line${n > 1 ? 's' : ''} in ${bad.length} part${bad.length > 1 ? 's' : ''}\n${bad.map(r => `\n  ${r.name}\n${one(r)}\n    again: ${r.again}`).join('\n')}`
}
/** { ended, quiet, running }: how many tests had ended, for how many seconds none had, and [name, seconds] of those that were running. text: what the reporter wrote. */
export function progress(text, now = Date.now()) {
    const going = new Map(); let ended = 0, last = 0
    for (const line of text.split('\n')) {
        let e; try { e = JSON.parse(line) } catch { continue } if (e.red) continue          // the last line can be cut off
        last ||= e.at; if (!e.ends) going.set(e.id, e); else { going.delete(e.id); if (!e.suite) { ended++; last = e.at } }
    }
    const s = at => Math.round((now - at) / 1000)
    return { ended, quiet: last ? s(last) : 0, running: [...going.values()].filter((e, i, all) => !all.slice(i + 1).some(x => parseInt(x.id) > parseInt(e.id))).map(e => [e.name, s(e.at)]) }          // not what only holds others. When a test begins node 22 can call it a suite, so only the depth counts here
}
const short = name => name.length > 90 ? name.slice(0, 89) + '…' : name
/** The line for a part that took too long. Slow: tests ended until shortly before. */
export function tooLong(p, limit, usual) {
    const now = p.running.slice(0, 3).map(([name, s]) => `"${short(name)}" (for ${s} s)`).join(', '), slow = p.ended > 0 && p.quiet < limit / 4
    return `it was stopped after ${limit} seconds, and ${usual} are usual. ${p.ended} tests had ended${now ? `, and this one was running: ${now}` : ''}. ${slow ? 'It was still going on, so it may only be slow: look at its seconds in tests/parts.json' : `Nothing had ended for ${p.quiet} seconds: something may hang`}`
}
/** A part that is good, and has used more than half of its time: before it is stopped one day. */
export const nearLimit = (seconds, limit, usual) => seconds > limit / 2 ? `it took ${seconds} of the ${limit} seconds after which it is stopped, and tests/parts.json says ${usual}: write there what it takes now, or make it faster` : ''

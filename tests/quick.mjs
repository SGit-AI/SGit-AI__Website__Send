/* quick.mjs: which parts run.mjs --short takes: those that found most red runs for their seconds, from found.json, until the time is full (Issues__Send #535). It is a look before a push. A release runs every part. */
/** What a part costs on a machine of ours: over all parts it is 1.2 times slower than GitHub (31 December 2026). */
export const cost = p => p.here ?? p.seconds * 1.2
export const key = p => `${p.file}:${p.part ?? ''}`
/** parts: the list of parts.json. reds: the lines of found.json. seconds: what there is on a machine of ours, added up over all parts. Returns { parts, found, of }: how many of these runs would have been red with the set. */
export function quick(parts, reds, seconds) {
    const all = parts.filter(p => !p.where), take = []; let left = seconds, open = [...reds]
    for (;;) {
        const best = all.filter(p => !take.includes(p) && cost(p) <= left).map(p => ({ p, n: open.filter(r => r.parts.includes(key(p))).length })).filter(x => x.n).sort((a, b) => b.n / cost(b.p) - a.n / cost(a.p) || (key(a.p) < key(b.p) ? -1 : 1))[0]
        if (!best) break
        take.push(best.p); left -= cost(best.p); open = open.filter(r => !r.parts.includes(key(best.p)))
    }
    // what is left of the time goes to the other parts of those runs: a run was red in two or three places
    for (const p of all.filter(p => !take.includes(p) && reds.some(r => r.parts.includes(key(p)))).sort((a, b) => cost(a) - cost(b))) if (cost(p) <= left) { take.push(p); left -= cost(p) }
    return { parts: take, found: reds.length - open.length, of: reds.length }
}
/** A line that names a part which is not there any more would never be found again. */
export const unknown = (parts, reds) => [...new Set(reds.flatMap(r => r.parts))].filter(k => !parts.some(p => key(p) === k))

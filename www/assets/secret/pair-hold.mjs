/* pair-hold.mjs: the half of a pair that came first waits here, in this page's memory only, never in storage, until the other half comes
 * (Issues__Send #522). /secret/, /open/ and the home box use it the same way. give() takes what pair.mjs which() read from a picture. */
import { rejoin, PairError, SAY } from './pair.mjs'
const halves = new Map()          // mark -> { part, key }

/** Gives { joined: { sealed, inner, mark } } when both halves are here, or { waiting: words } when one is missing. A half of another pair
 *  while one waits is said plainly, and the one that waited stays. */
export function give(half) {
    const mine = halves.get(half.mark) ?? {}
    if (!mine.part && !mine.key) for (const [m, h] of halves) if (h[half.kind === 'part' ? 'key' : 'part']) throw Object.assign(new PairError('other'), { waiting: m })
    mine[half.kind] = half; halves.set(half.mark, mine)
    if (mine.part && mine.key) { halves.delete(half.mark); return { joined: rejoin(mine.part, mine.key) } }
    return { waiting: `${half.kind === 'part' ? SAY.half : SAY.key} (pair ${half.mark})` }
}
/** Forgets every half: Start again, or a page that leaves. */
export const forget = () => halves.clear()
/** The template name of a secret from a pair, as the page knows it: the mark at its end is taken away before it is looked up (security, #522 c). */
export const plainTemplate = t => String(t ?? '').replace(/-[a-hj-km-np-z2-9]{4}$/, '')

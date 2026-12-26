/* secret/pair-hold.mjs, with its comments: website/assets/secret/pair-hold.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { rejoin, PairError, SAY } from './pair.mjs'
const halves = new Map()          // mark -> { part, key }

export function give(half) {
    const mine = halves.get(half.mark) ?? {}
    if (!mine.part && !mine.key) for (const [m, h] of halves) if (h[half.kind === 'part' ? 'key' : 'part']) throw Object.assign(new PairError('other'), { waiting: m })
    mine[half.kind] = half; halves.set(half.mark, mine)
    if (mine.part && mine.key) { halves.delete(half.mark); return { joined: rejoin(mine.part, mine.key) } }
    return { waiting: `${half.kind === 'part' ? SAY.half : SAY.key} (pair ${half.mark})` }
}
export const forget = () => halves.clear()
export const plainTemplate = t => String(t ?? '').replace(/-[a-hj-km-np-z2-9]{4}$/, '')

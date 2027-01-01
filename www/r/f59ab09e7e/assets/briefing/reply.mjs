/* briefing/reply.mjs, with its comments: website/assets/briefing/reply.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const MOST = { picks: 12, notes: 40, text: 2000, choices: 5, words: 12000 }
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/u
export const oneLine = (x, most) => typeof x === 'string' && x.length <= most && !HIDDEN.test(x)
export const lines = (x, most = MOST.words) => typeof x === 'string' && x.length <= most && oneLine(x.replaceAll('\n', ''), most)
export const shown = x => x.replace(/\r\n?|[\u2028\u2029]/g, '\n').replaceAll('\t', ' ').replace(new RegExp(HIDDEN.source, 'gu'), c => c === '\n' ? c : '')
const ID = /^[A-Za-z0-9_/-]{1,64}$/, whole = (n, most) => Number.isInteger(n) && n >= 0 && n < most
export const idOf = (id, place) => typeof id === 'string' && ID.test(id) ? id : place
export function check(r, { words: asked = false } = {}) {
    const only = (o, ...names) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => names.includes(k)), words = t => t === undefined || typeof t === 'string' && t.length > 0 && t.length <= MOST.text
    if (!only(r, 'seen', 'picks', 'notes', ...asked ? ['words'] : []) || r.words !== undefined && !(r.words && lines(r.words)) || r.seen !== true || !Array.isArray(r.picks) || r.picks.length > MOST.picks || !Array.isArray(r.notes) || r.notes.length > MOST.notes) return null
    const good = r.picks.every(p => only(p, 'id', 'pick', 'text') && ID.test(p.id) && typeof p.id === 'string' && (p.pick === undefined || whole(p.pick, MOST.choices)) && words(p.text) && (p.pick !== undefined || p.text !== undefined))
        && r.notes.every(n => only(n, 'on', 'asks', 'text') && typeof n.on === 'string' && ID.test(n.on) && Array.isArray(n.asks) && n.asks.length <= 2 && new Set(n.asks).size === n.asks.length && n.asks.every(a => whole(a, 2)) && words(n.text) && (n.asks.length > 0 || n.text !== undefined))
    if (!good || new Set(r.picks.map(p => p.id)).size !== r.picks.length || new Set(r.notes.map(n => n.on)).size !== r.notes.length) return null
    return { seen: true, picks: r.picks.map(({ id, pick, text }) => ({ id, ...(pick === undefined ? {} : { pick }), ...(text === undefined ? {} : { text }) })), notes: r.notes.map(({ on, asks, text }) => ({ on, asks: [...asks], ...(text === undefined ? {} : { text }) })), ...(r.words === undefined ? {} : { words: r.words }) }
}

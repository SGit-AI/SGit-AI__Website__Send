/* ask/find.mjs, with its comments: website/assets/ask/find.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { ANSWERS } from './answers.mjs'
import { PAGES } from './tools.mjs'
const SMALL = { en: 'the an of to in on is it my do does how can what where which who why with for and or not be if this that you your me at from have has there when', pt: 'os as um uma de do da dos das em no na nos nas que se como posso onde qual quem para por com meu minha esta este isto nao sao ser tem ha foi quando' }
const flat = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const words = (text, lang) => { const small = new Set(SMALL[lang].split(' ')); return [...new Set((flat(text).match(/[a-z0-9£]+/g) ?? []).filter(w => w.length > 1 && !small.has(w)).map(w => w.slice(0, 6)))] }
const same = (a, b) => a === b || a.length > 3 && b.startsWith(a) || b.length > 3 && a.startsWith(b)
const FITS = 0.2
const CLEAR = 0.6
function ranking(text, lang) {
    const asked = words(text, lang); if (!asked.length) return []
    const all = [...ANSWERS.map(a => ({ hit: { answer: a.id }, page: a.page, strong: words(a.q[lang], lang), weak: words(`${a.more[lang]} ${a.says.map(x => x[lang]).join(' ')}`, lang) })), ...Object.entries(PAGES).map(([page, p]) => ({ hit: { page }, page, strong: words(p[lang], lang), weak: [] }))]
    const rare = w => Math.log(1 + all.length / (1 + all.filter(x => [...x.strong, ...x.weak].some(y => same(w, y))).length))
    const whole = 2 * asked.reduce((n, w) => n + rare(w), 0)
    const ranked = all.map(x => ({ ...x, n: asked.reduce((n, w) => n + (x.strong.some(y => same(w, y)) ? 2 : x.weak.some(y => same(w, y)) ? 1 : 0) * rare(w), 0) })).filter(x => x.n > 0 && x.n >= FITS * whole).sort((a, b) => b.n - a.n), out = []
    for (const x of ranked) if (out.length < 3 && x.n >= ranked[0].n / 3 && !(x.hit.page && out.some(o => o.page === x.page))) out.push(x)
    return out.map(x => ({
        hit: x.hit, share: x.n / whole,
        hasTopic: x.strong.some(w => w !== 'send' && asked.some(q => q !== 'send' && same(w, q))),
        own: x.strong.length === asked.length && asked.every(w => x.strong.includes(w))
    }))
}
export const find = (text, lang) => ranking(text, lang).map(x => x.hit)
export const clear = (text, lang) => { const [a, b] = ranking(text, lang); return a?.hit.answer && a.hasTopic && (a.own || a.share >= CLEAR && !(b?.share > a.share / 2)) ? a.hit.answer : null }
export function part(text, asked, lang, { most = 10000 } = {}) {
    if (text.length <= most) return text
    const cut = text.split(/^(?=#{2,4} )/m), all = cut.slice(1).map((t, at) => { const end = t.indexOf('\n'), name = t.slice(0, end < 0 ? t.length : end).replace(/^#+ /, '').replace(/\s*\{#[\w-]+\}\s*$/, ''); return { at, t, name, head: words(name, lang), body: words(t, lang) } }), ask = words(asked, lang)
    const rare = w => Math.log(1 + all.length / (1 + all.filter(p => p.body.some(b => same(w, b))).length)), points = p => ask.reduce((n, w) => n + (p.head.some(h => same(w, h)) ? 2 : p.body.some(b => same(w, b)) ? 1 : 0) * rare(w), 0)
    let left = most - cut[0].length; const best = all.map(p => ({ ...p, n: points(p) })).filter(p => p.n > 0).sort((a, b) => b.n - a.n).slice(0, 8).filter((p, i) => (left -= p.t.length) >= 0 || i === 0).sort((a, b) => a.at - b.at), rest = all.filter(p => !best.some(b => b.at === p.at))
    return [cut[0].slice(0, 2500), ...best.map(p => p.t), `[This page has more parts. Ask for it again with other words to read them: ${rest.map(p => p.name).join(' · ')}]`].join('\n\n')
}

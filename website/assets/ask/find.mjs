/* find.mjs: the search of Ask Send when nobody presses a ready question (Issues__Send #951). It runs in the browser and asks nobody.
 *
 * It is the second best, and the panel says so: of thirty questions of visitors, a plain search of our titles found the right page for 9 (30 December 2026). So it says honestly when nothing fits. */
import { ANSWERS } from './answers.mjs'
import { PAGES } from './tools.mjs'
const SMALL = { en: 'the an of to in on is it my do does how can what where which who why with for and or not be if this that you your me at from have has there when', pt: 'os as um uma de do da dos das em no na nos nas que se como posso onde qual quem para por com meu minha esta este isto nao sao ser tem ha foi quando' }
const flat = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
/** The words of a text without the small ones, cut to six letters, so that "encrypted" and "encrypts" are one word. */
export const words = (text, lang) => { const small = new Set(SMALL[lang].split(' ')); return [...new Set((flat(text).match(/[a-z0-9£]+/g) ?? []).filter(w => w.length > 1 && !small.has(w)).map(w => w.slice(0, 6)))] }
const same = (a, b) => a === b || a.length > 3 && b.startsWith(a) || b.length > 3 && a.startsWith(b)
/** How much of a question has to be there, of 1. Below it we say that no page says this: one small word in common ("it says", "my phone") is no answer. Of cl-2.send.conductor's thirty questions, six without an answer of ours fell away with it in English, and none that had the right one first. */
const FITS = 0.2
/** Clear: it is a ready question in its own words, or so much of the question is there, and the next one has at most half of it. Then the panel gives the answer at once. Of the same thirty this holds for no answer that is another question's. */
const CLEAR = 0.6
function ranking(text, lang) {
    const asked = words(text, lang); if (!asked.length) return []
    const all = [...ANSWERS.map(a => ({ hit: { answer: a.id }, page: a.page, strong: words(a.q[lang], lang), weak: words(`${a.more[lang]} ${a.says.map(x => x[lang]).join(' ')}`, lang) })), ...Object.entries(PAGES).map(([page, p]) => ({ hit: { page }, page, strong: words(p[lang], lang), weak: [] }))]
    const rare = w => Math.log(1 + all.length / (1 + all.filter(x => [...x.strong, ...x.weak].some(y => same(w, y))).length))
    const whole = 2 * asked.reduce((n, w) => n + rare(w), 0)
    const ranked = all.map(x => ({ ...x, n: asked.reduce((n, w) => n + (x.strong.some(y => same(w, y)) ? 2 : x.weak.some(y => same(w, y)) ? 1 : 0) * rare(w), 0) })).filter(x => x.n > 0 && x.n >= FITS * whole).sort((a, b) => b.n - a.n), out = []
    for (const x of ranked) if (out.length < 3 && x.n >= ranked[0].n / 3 && !(x.hit.page && out.some(o => o.page === x.page))) out.push(x)
    // The name Send can rank a suggestion. An automatic reply needs
    // a match in the ready question beyond the name, even when its answer shares other words.
    return out.map(x => ({
        hit: x.hit, share: x.n / whole,
        hasTopic: x.strong.some(w => w !== 'send' && asked.some(q => q !== 'send' && same(w, q))),
        own: x.strong.length === asked.length && asked.every(w => x.strong.includes(w))
    }))
}
/** Up to three: { answer } or { page }, the best first. [] when no word fits: then the panel says that no page says this. */
export const find = (text, lang) => ranking(text, lang).map(x => x.hit)
/** The id of the one ready answer that this question clearly asks for, or null. */
export const clear = (text, lang) => { const [a, b] = ranking(text, lang); return a?.hit.answer && a.hasTopic && (a.own || a.share >= CLEAR && !(b?.share > a.share / 2)) ? a.hit.answer : null }
/** The parts of a long page that a question is about, for a model: the beginning, the parts under the headings that fit best, up to `most` letters, in the order of the page, and the names of the others. A page that is not longer than that comes whole. Each part is as it stands; nothing is written anew. */
export function part(text, asked, lang, { most = 10000 } = {}) {
    if (text.length <= most) return text
    const cut = text.split(/^(?=#{2,4} )/m), all = cut.slice(1).map((t, at) => { const end = t.indexOf('\n'), name = t.slice(0, end < 0 ? t.length : end).replace(/^#+ /, '').replace(/\s*\{#[\w-]+\}\s*$/, ''); return { at, t, name, head: words(name, lang), body: words(t, lang) } }), ask = words(asked, lang)
    const rare = w => Math.log(1 + all.length / (1 + all.filter(p => p.body.some(b => same(w, b))).length)), points = p => ask.reduce((n, w) => n + (p.head.some(h => same(w, h)) ? 2 : p.body.some(b => same(w, b)) ? 1 : 0) * rare(w), 0)
    let left = most - cut[0].length; const best = all.map(p => ({ ...p, n: points(p) })).filter(p => p.n > 0).sort((a, b) => b.n - a.n).slice(0, 8).filter((p, i) => (left -= p.t.length) >= 0 || i === 0).sort((a, b) => a.at - b.at), rest = all.filter(p => !best.some(b => b.at === p.at))
    return [cut[0].slice(0, 2500), ...best.map(p => p.t), `[This page has more parts. Ask for it again with other words to read them: ${rest.map(p => p.name).join(' · ')}]`].join('\n\n')
}

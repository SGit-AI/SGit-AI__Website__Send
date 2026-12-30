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

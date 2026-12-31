/* lang.mjs: what the tests of another language share (Issues__Send #554, #581): the list, and which texts on a page are not in it. */
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WAIT } from './browser.mjs'

export const LANG = path.join(ROOT, 'website/lang/pt'), OTHER = ['settings.json', 'card.json', 'terms.json', 'ask.json', 'pictures.json'], FILES = (await readdir(LANG)).filter(f => !OTHER.includes(f)), WORDS = Object.assign({}, ...await Promise.all(FILES.map(async f => JSON.parse(await readFile(path.join(LANG, f), 'utf8')))))
/** What the list has for an English sentence, with these in its places. So no test holds a word of a translation. */
export const pt = (en, ...x) => { assert.ok(WORDS[en], en); return WORDS[en].replace(/\{[\d!]?\}/g, () => x.shift()) }
/** What may stand there in any language: names, addresses, code, numbers. */
const ANY = /^(send\.|sgit\.ai|\/open\/ ou send\.|https?:\/\/\S+|[\w.-]+\.(sgit|sgraph)\.ai|send\.sgit\.ai\/open\/|send\.sgit\.ai\/|open\/|sha256:[0-9a-f]{16}|[\w.-]+@dinis|Lamp|Crumb|Knot|Margaret|Tom|Amara|Rui|Owen|CC BY 4\.0|RiskMandate|llms\.txt|SGit|Send|beta|English|Português|EN|PT|Skills|Site|Menu|;|\/api\/\S+|E[A-Z]{3,}|sgit clone.*|sgit\.send\.ui\.theme|#\S+|v[\d.]+|[\d.,:%·\s()/=+-]*|\?|…|☰|▾|‹|›|[\d.]+ (B|KB|MB)|\d+(\.\d)?p)$/
const forms = Object.values(WORDS).filter(w => /\{[\d!]?\}/.test(w)).map(w => Object.assign(new RegExp('^' + w.split(/\{[\d!]?\}/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), { theirs: [...w.matchAll(/\{([\d!]?)\}/g)].map(m => m[1] === '!') })), known = new Set([...Object.values(WORDS), JSON.parse(await readFile(path.join(LANG, 'settings.json'), 'utf8')).english_only]), ENGLISH = /\b(the|this|you|your|is|are|it|and|with|not|we|that|of|to|choose|save|file|files|picture|your)\b/i
/** The texts that one can see now and that are not in the list of Portuguese. theirs: what the sender wrote. */
export async function english(page, ...theirs) {
    await page.waitForFunction(() => document.documentElement.lang === 'pt-PT', null, { timeout: WAIT }); await page.waitForTimeout(150)
    const seen = await page.evaluate(() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const t = n.data.replace(/\s+/g, ' ').trim(), e = n.parentElement; if (t && !/^(SCRIPT|STYLE|NOSCRIPT|CODE)$/.test(e.tagName) && e.checkVisibility() && !e.closest('.t-made[translate=no], .mono[translate=no], svg g[translate=no], .si[translate=no]')) out.push(t) } for (const s of document.querySelectorAll('select')) if (s.checkVisibility() && !s.closest('[translate=no]')) for (const o of s.options) if (o.textContent.trim()) out.push(o.textContent.replace(/\s+/g, ' ').trim()); for (const e of document.querySelectorAll('[aria-label], [placeholder], [alt], [title]')) if (e.checkVisibility() && !e.closest('[translate=no]')) for (const a of ['aria-label', 'placeholder', 'alt', 'title']) if (e.hasAttribute(a)) out.push(e.getAttribute(a)); return [document.title, ...out] })
    return [...new Set(seen)].filter(t => /\p{L}/u.test(t) && !known.has(t) && !ANY.test(t) && !theirs.includes(t) && !forms.some(f => { const m = f.exec(t); return m && m.slice(1).every((x, i) => f.theirs[i] || theirs.includes(x) || known.has(x) || !ENGLISH.test(x)) }))          // '{}, {}.' says nothing about two sentences in English: that hid the line in the foot
}

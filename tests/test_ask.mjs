/* test_ask.mjs: Ask Send, step 1 (Issues__Send #933, #951): the ready answers against our own pages, the list of tools, and the search. No browser and no model.
 *
 *   node --test tests/test_ask.mjs */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import { ANSWERS, offered, said } from '../website/assets/ask/answers.mjs'
import { PAGES, PLACES, DID, TOOLS, may, listed, typed, address } from '../website/assets/ask/tools.mjs'
import { find, clear } from '../website/assets/ask/find.mjs'
import { KINDS, CLOSED } from './page-kinds.mjs'

const WWW = path.resolve(import.meta.dirname, '../www'), LANGS = ['en', 'pt'], file = (p, lang) => path.join(WWW, address(p, lang), 'index.html'), ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const raw = f => readFileSync(f, 'utf8'), PT = path.resolve(import.meta.dirname, '../website/lang/pt'), spoken = Object.values(Object.assign({}, ...readdirSync(PT).map(f => JSON.parse(raw(path.join(PT, f)))))).join('\n')          // a page with one address speaks Portuguese by itself, with these sentences
/** What a person reads of a page. The two columns of a table and two paragraphs are apart; a link inside a sentence is not. */
const read = f => raw(f).replace(/<(script|style|svg|template)\b[^]*?<\/\1>/g, ' ').replace(/<\/?(p|li|h\d|tr|div|section|details|summary|dt|dd|td|th|br|ol|ul|table)\b[^>]*>/g, ' ').replace(/<[^>]+>/g, '').replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? m).replace(/\s+/g, ' ')

describe('Ask Send: the lists', () => {
    test('every sentence of a ready answer stands on its page, word for word, in English and in Portuguese', () => {
        const gone = []; for (const a of ANSWERS) for (const lang of LANGS) { const text = lang === 'pt' && PAGES[a.page].one ? spoken : read(file(a.page, lang)); assert.ok(a.says[lang].length, a.id); for (const s of a.says[lang]) if (!text.includes(s)) gone.push(`${a.id} (${lang}) on ${address(a.page, lang)}: ${s}`) }
        assert.deepEqual(gone, [], 'the page has changed: read it, and change the answer to what it says now')
    })
    test('each answer has a name of its own, both languages, a page of the list, and pages that offer it', () => {
        assert.equal(new Set(ANSWERS.map(a => a.id)).size, ANSWERS.length)
        for (const a of ANSWERS) { assert.ok(PAGES[a.page], a.id); assert.ok(a.on.length && a.on.every(p => PAGES[p] && !PAGES[p].closed), `${a.id} is offered where there is a panel`); for (const l of LANGS) { assert.match(a.q[l], /\?$/, a.id); assert.ok(a.more[l], a.id); assert.match(said(a, l)[0], /^[A-ZÀ-Ý£]/u) } }
    })
    test('every page of the list is there in both languages, and is closed exactly when the site says so', () => {
        for (const [p, x] of Object.entries(PAGES)) { for (const l of LANGS) assert.ok(x[l] && existsSync(file(p, l)), `${p} ${l}`); assert.equal(!!x.closed, CLOSED.includes(p.slice(1, -1)) || CLOSED.some(c => c && p.startsWith(`/${c}/`) && !KINDS[p.slice(1, -1)]), p) }
    })
    test('every place that can be shown is on its page', () => { for (const [p, all] of Object.entries(PLACES)) for (const [k, x] of Object.entries(all)) for (const l of LANGS) { assert.ok(x[l], k); assert.ok(raw(file(p, l)).includes(`id="${x.at.slice(1)}"`), `${x.at} on ${address(p, l)}`) } })
    test('three questions for each page, its own first', () => { for (const p of Object.keys(PAGES).filter(p => !PAGES[p].closed)) assert.equal(offered(p).length, 3, p); assert.ok(offered('/sent/').every((a, i) => i > 2 || a.on.includes('/sent/') || a.on.includes('/'))); assert.notDeepEqual(offered('/sent/').map(a => a.id), offered('/send/').map(a => a.id)) })
})
describe('Ask Send: who may do what', () => {
    const at = '/send/', ok = (call, more) => may(call, { page: at, ...more }).no
    test('each tool says its kind, what leaves and its words in both languages; in step 1 nothing leaves', () => { for (const t of TOOLS) { assert.ok(['read', 'undo', 'press'].includes(t.kind), t.name); for (const l of LANGS) assert.ok(t.says[l] && t.leaves[l]); assert.equal(t.leaves.en, 'nothing') } })
    test('a tool that is off is refused when it is called by its name, and is not in the list', () => { assert.equal(ok({ name: 'page.look', input: {} }), undefined); assert.equal(ok({ name: 'page.look', input: {} }, { off: ['page.look'] }), 'off'); assert.ok(!listed(at, ['page.look']).some(t => t.name === 'page.look')) })
    test('a tool of another page, and every tool on a closed or unknown page, is refused', () => {
        assert.equal(may({ name: 'page.show', input: { place: 'choose-a-file' } }, { page: '/learn/' }).no, 'page'); for (const page of ['/secret/share/', '/contacts/', '/nowhere/', '__proto__', undefined]) { assert.equal(may({ name: 'page.look', input: {} }, { page }).no, 'page', String(page)); assert.deepEqual(listed(page), []) }
    })
    test('an input that is not on the list is refused: another address, another place, too much, a wrong kind', () => {
        for (const page of ['https://example.com/', '//example.com/', '/nowhere/', '/send', 'constructor', '', null, ['/send/']]) assert.equal(ok({ name: 'page.go', input: { page } }, { pressed: true }), 'input', String(page))
        for (const input of [{ place: 'toString' }, { place: '#drop' }, { place: 'two-ways' }, {}, [], { place: 'choose-a-file', and: 'more' }]) assert.equal(ok({ name: 'page.show', input }), 'input', JSON.stringify(input))
        for (const words of ['', '  ', 'x'.repeat(301), 5]) assert.equal(ok({ name: 'docs.search', input: { words } }), 'input'); assert.equal(ok({ name: 'files.read', input: {} }), 'unknown'); assert.equal(ok(null), 'unknown')
    })
    test('another page of the list may open by itself, and a tool of the kind press waits for a person', () => { assert.equal(ok({ name: 'page.go', input: { page: '/sent/' } }), undefined); const t = TOOLS.find(t => t.name === 'page.go'), was = t.kind; try { t.kind = 'press'; assert.equal(ok({ name: 'page.go', input: { page: '/sent/' } }), 'press'); assert.equal(ok({ name: 'page.go', input: { page: '/sent/' } }, { pressed: true }), undefined) } finally { t.kind = was } })
    test('a typed tool is a call, and a question is not', () => { assert.deepEqual(typed('/docs.search my photo'), { name: 'docs.search', input: { words: 'my photo' } }); assert.deepEqual(typed('/page.look'), { name: 'page.look', input: {} }); assert.equal(ok(typed('/page.look now')), 'input'); assert.equal(typed('Where is /sent/ ?'), null); assert.equal(typed('/sent/'), null) })
    test('what was done here is said with words of ours alone', () => { for (const x of Object.values(DID)) for (const l of LANGS) assert.ok(x[l]) })
})
describe('Ask Send: the search', () => {
    test('a ready question finds its own answer first, in both languages', () => { for (const a of ANSWERS) for (const l of LANGS) assert.equal(find(a.q[l], l)[0]?.answer, a.id, `${a.id} ${l}`) })
    test('words that our pages do not use find the page all the same', () => { for (const [q, l, id] of [['how much money is it', 'en', 'price'], ['remove the gps location', 'en', 'photo-place'], ['quanto dinheiro', 'pt', 'price'], ['localizacao da fotografia', 'pt', 'photo-place']]) assert.ok(find(q, l).some(h => h.answer === id), q) })
    test('a clear question has one answer, and what is not clear has none', () => {
        for (const a of ANSWERS) for (const l of LANGS) assert.equal(clear(a.q[l], l), a.id, `${a.id} ${l}`); for (const [q, id] of [['how do i send a password', 'password'], ['how large can it be', 'how-large']]) assert.equal(clear(q, 'en'), id, q)
        for (const q of ['What is a persona, and do I need one?', 'Why do I have to send it as a file and not as a photo?', 'They ask for the picture of my key. Is it safe to send it?', 'Who can open the picture that I just made?', 'giraffe', '']) assert.equal(clear(q, 'en'), null, q)
    })
    test('one small word in common is not an answer', () => { for (const [q, l] of [['It says "Not signed". What does that mean, and should I worry?', 'en'], ['How long does it work? Can they still open it next month?', 'en'], ['My card says "You". How do I put my own name on it?', 'en']]) assert.deepEqual(find(q, l), [], q); assert.equal(find('I want to give somebody a password. What is the best way?', 'en')[0].answer, 'password') })
    test('what no page says finds nothing, and at most three things are found', () => { for (const q of ['giraffe', 'x', '???', 'the of and']) assert.deepEqual(find(q, 'en'), [], q); for (const a of ANSWERS) assert.ok(find(a.q.en, 'en').length <= 3) })
})

/* test_ask.mjs: Ask Send, step 1 (Issues__Send #933, #951): the ready answers against our own pages, the list of tools, and the search. No browser and no model.
 *
 *   node --test tests/test_ask.mjs */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import { KINDS, CLOSED } from './page-kinds.mjs'

const WWW = path.resolve(import.meta.dirname, '../www'), PANEL = readFileSync(path.join(WWW, 'ask/panel.htm'), 'utf8'), AT = path.join(WWW, /src="(\/r\/[0-9a-f]+\/assets\/ask\/)panel\.mjs"/.exec(PANEL)[1])          // as built: the build puts the other languages in (tools/lang.py)
const { ANSWERS, offered, said } = await import(AT + 'answers.mjs'), { PAGES, PLACES, DID, TOOLS, REACHES, MODEL, mayAsk, modelMay, forModel, may, listed, typed, address, pageOf } = await import(AT + 'tools.mjs'), { find, clear, part } = await import(AT + 'find.mjs')
const LANGS = ['en', 'pt'], file = (p, lang) => path.join(WWW, address(p, lang), 'index.html'), ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const raw = f => readFileSync(f, 'utf8'), PT = path.resolve(import.meta.dirname, '../website/lang/pt'), spoken = Object.values(Object.assign({}, ...readdirSync(PT).map(f => JSON.parse(raw(path.join(PT, f)))))).join('\n')          // a page with one address speaks Portuguese by itself, with these sentences
/** What a person reads of a page. The two columns of a table and two paragraphs are apart; a link inside a sentence is not. */
const read = f => raw(f).replace(/<(script|style|svg|template)\b[^]*?<\/\1>/g, ' ').replace(/<\/?(p|li|h\d|tr|div|section|details|summary|dt|dd|td|th|br|ol|ul|table)\b[^>]*>/g, ' ').replace(/<[^>]+>/g, '').replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? m).replace(/\s+/g, ' ')

describe('Ask Send: the lists', () => {
    test('every sentence of a ready answer stands on its page, word for word, in English and in Portuguese', () => {
        const gone = []; for (const a of ANSWERS) for (const lang of LANGS) { const text = lang === 'pt' && PAGES[a.page].one ? spoken : read(file(a.page, lang)); assert.ok(a.says.length, a.id); for (const { [lang]: s } of a.says) if (!text.includes(s)) gone.push(`${a.id} (${lang}) on ${address(a.page, lang)}: ${s}`) }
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
    test('the 19 reading pages offer their own three questions in order, without a Home fallback (#983)', () => {
        const choices = {
            '/learn/start/': ['you-read', 'as-file', 'persona'],
            '/learn/vaults-and-keys/': ['where-file', 'cleared', 'key-safe'],
            '/learn/letters/': ['safe-to-open', 'not-signed', 'as-file'],
            '/learn/what-a-letter-proves/': ['numbers-differ', 'not-signed', 'key-safe'],
            '/learn/qr-codes/': ['safe-to-open', 'does-not-open', 'as-file'],
            '/answers/can-google-read-my-drive/': ['where-file', 'how-large', 'why-google'],
            '/answers/password-on-whatsapp/': ['you-read', 'take-back', 'as-file'],
            '/answers/photo-location/': ['you-read', 'photo-place', 'as-file'],
            '/answers/photos-without-losing-quality/': ['how-large', 'photo-place', 'as-file'],
            '/answers/send-an-api-key/': ['take-back', 'opened-yet', 'my-agent'],
            '/use/': ['where-file', 'price', 'my-agent'],
            '/use/agents/': ['safe-to-open', 'key-safe', 'my-agent'],
            '/use/phone/': ['does-not-open', 'other-device', 'as-file'],
            '/use/chat-licence/': ['safe-to-open', 'price', 'my-agent'],
            '/use-cases/': ['price', 'how-large', 'password'],
            '/for/': ['you-read', 'where-file', 'price'],
            '/for/ai-agents/': ['opened-yet', 'key-safe', 'my-agent'],
            '/for/handing-over-logins/': ['take-back', 'password', 'opened-yet'],
            '/for/msps/': ['take-back', 'where-file', 'opened-yet'],
        }
        for (const [page, ids] of Object.entries(choices)) {
            assert.deepEqual(offered(page).map(a => a.id), ids, page)
            assert.deepEqual(ANSWERS.filter(a => a.on.includes(page)).map(a => a.id), ids, page)
        }
    })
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
    test('a typed tool is a call, and a question is not', () => { assert.deepEqual(typed('/docs.search my photo'), { name: 'docs.search', input: { words: 'my photo' } }); assert.deepEqual(typed('/page.look'), { name: 'page.look', input: {} }); assert.equal(ok(typed('/page.look now')), 'input'); assert.equal(typed('Where is /sent/ ?'), null); assert.equal(typed('/sent/'), null); for (const t of TOOLS) assert.equal(typed(`/${t.cmd}`).name, t.name); assert.equal(new Set(TOOLS.map(t => t.cmd)).size, TOOLS.length) })
    test('what was done here is said with words of ours alone', () => { for (const x of Object.values(DID)) for (const l of LANGS) assert.ok(x[l]) })

    // cl-1.security.semgrep's condition for step 1 (30 December 2026): before anything can leave the browser, the panel goes from every page with a field for a key, a passphrase or the words of a backup.
    const own = path.resolve(import.meta.dirname, '../website/assets'), FIELD = /type: 'password'|id: '(?:key|[a-z-]*(?:phrase|words|token))'/
    /** Can a key, a passphrase or backup words be typed on this page? In its HTML, or in any code that it can load, now or after a press. */
    const asksForOne = p => {
        const html = raw(file(p, 'en')); if (/<(?:input|textarea)\b[^>]*(?:type="password"|id="[^"]*(?:phrase|token|key)[^"]*")/.test(html)) return true
        const seen = new Set(), todo = [...html.matchAll(/<script\b[^>]* src="\/r\/[0-9a-f]+\/assets\/([^"]+)"/g)].map(m => m[1])
        while (todo.length) { const f = todo.pop(), at = path.join(own, f); if (seen.has(f) || !/js$/.test(f) || !existsSync(at)) continue; seen.add(f); const code = raw(at); if (FIELD.test(code)) return true; for (const [, to] of code.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) if (/^[./]/.test(to)) todo.push(to.startsWith('/assets/') ? to.slice(8) : path.join(path.dirname(f), to)) }
        return false
    }
    /** Everything through which the panel could reach something, from what is built, and not from what somebody says. */
    const reaches = ({ panel, page, tools }) => {
        const rules = Object.fromEntries((/http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(panel)?.[1] ?? '').split(';').map(r => r.trim().split(/\s+/)).map(([k, ...v]) => [k, v.join(' ')])), least = { 'default-src': "'none'", 'script-src': "'self'", 'worker-src': "'none'", 'style-src': "'self'", 'base-uri': "'none'", 'form-action': "'none'", 'require-trusted-types-for': "'script'", 'trusted-types': "'none'" }
        return Object.keys({ ...rules, ...least }).some(k => rules[k] !== least[k]) || !page.includes("const FRAME = '/ask/panel.htm'") || !page.includes("setAttribute('sandbox', 'allow-scripts')") || (page.match(/make\('iframe'/g) ?? []).length !== 1 || /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/.test(page) || tools.some(t => t.leaves.en !== 'nothing')
    }
    const built = { panel: PANEL, page: raw(path.join(own, 'ask/page.mjs')), tools: TOOLS }, HOLDS = Object.keys(PAGES).filter(p => PAGES[p].holds)
    test('the pages where a key, a passphrase or backup words can be typed are marked, and no others', () => { assert.deepEqual(HOLDS, Object.keys(PAGES).filter(p => !PAGES[p].closed && asksForOne(p))); for (const p of ['/keys/', '/settings/']) assert.ok(HOLDS.includes(p), p) })
    test('Ask Send with a model may stand on the pages that security has read for it, one by one, and only there may a page frame it', () => {
        const may = Object.keys(PAGES).filter(mayAsk); assert.deepEqual(may, ['/', '/send/', '/sent/', '/open/', '/vaults/', '/learn/', '/learn/security/', '/learn/problems/', '/learn/google-drive/', '/use/pricing/', '/use/credit/', '/use/with-your-agent/', '/answers/', '/about/privacy/', '/learn/start/', '/learn/ask-send/', '/learn/what-a-letter-proves/', '/learn/qr-codes/', '/learn/vaults-and-keys/', '/use-cases/', '/use/', '/use/agents/', '/use/phone/', '/use/chat-licence/', '/for/', '/for/handing-over-logins/', '/for/ai-agents/', '/answers/password-on-whatsapp/', '/answers/photos-without-losing-quality/', '/answers/can-google-read-my-drive/', '/answers/send-an-api-key/', '/answers/photo-location/'], 'a page that is new here first goes to cl-1.security.semgrep: never: true until then'); assert.ok(!mayAsk('/nowhere/') && !mayAsk('constructor') && !mayAsk('/contacts/'))
        const holds = readdirSync(WWW, { recursive: true }).filter(f => f.endsWith('.html') && raw(path.join(WWW, f)).includes('https://ask.send.sgit.ai')).map(f => `/${f.replace(/index\.html$/, '')}`).sort(); const drawer = [...new Set(Object.keys(PAGES).flatMap(p => LANGS.map(l => address(p, l))))].filter(p => raw(path.join(WWW, p, 'index.html')).includes('/ask/panel.htm')); assert.ok(holds.length >= 9); assert.deepEqual(holds, drawer.filter(p => may.some(m => LANGS.some(l => address(m, l) === p))).sort())
    })
    test('what changed: since a version, since a day, about a word, and the newest when nothing fits; all of it public, and never long', async () => {
        const { news, MOST } = await import(AT + 'news.mjs'), v = (version, date, title) => ({ version, date, title, notes: '' }), all = [v('v0.2.10', '2026-12-31', 'Cards'), v('v0.2.9', '2026-12-30', 'Vaults and cards'), v('v0.2.8', '2026-12-30', 'Films'), v('v0.1.20', '2026-12-01', 'Old')], got = q => news(all, q, '2026-12-31').versions.map(x => x.version)
        assert.deepEqual(got('v0.2.8'), ['v0.2.10', 'v0.2.9']); assert.deepEqual(got('0.2'), ['v0.2.10', 'v0.2.9', 'v0.2.8']); assert.deepEqual(got('0.2.10'), []); assert.deepEqual(got('2026-12-30'), ['v0.2.10', 'v0.2.9', 'v0.2.8']); assert.deepEqual(got('cards vaults'), ['v0.2.9']); assert.deepEqual(got('yesterday'), got('2026-12-30')); assert.deepEqual(got('hoje'), ['v0.2.10']); const none = news(all, 'giraffe', '2026-12-31'); assert.deepEqual([none.versions.length, none.fits], [3, false]); assert.match(none.ask, /a word to look for/)
        const real = (await import(path.join(WWW, 'ask/text/versions.mjs'))).default, shown = JSON.parse(readFileSync(new URL('../website/data/versions.json', import.meta.url), 'utf8')).versions; assert.equal(real.length, 30); assert.deepEqual(real.map(x => x.version), shown.slice(0, 30).map(x => x.version)); assert.deepEqual([...new Set(real.flatMap(Object.keys))], ['version', 'date', 'title', 'notes']); const most = JSON.stringify(news(real, '0.2.1', '2026-12-31')); assert.ok(most.length < 15000, `${most.length}`); assert.equal(news(real, '0.2.1', '2026-12-31').versions.length, MOST)
    })
    test('a model may ask for five things that read, and two that show or open, which can be undone; and for nothing else', () => { assert.deepEqual(MODEL.map(t => [t.name, t.kind]), [['docs.search', 'read'], ['docs.page', 'read'], ['page.look', 'read'], ['page.show', 'undo'], ['page.go', 'undo'], ['help.choices', 'read'], ['versions.read', 'read']]); const at = { page: '/send/' }, may_ = c => modelMay(c, at); for (const page of ['https://example.com/', '//example.com/', '/secret/', '/admin/', 'constructor']) assert.equal(may_({ name: 'page.go', input: { page } }).no, 'input', page); for (const page of ['/secret/share/', '/contacts/', '/keys/', '/settings/', '/for/msps/']) assert.equal(may_({ name: 'page.go', input: { page } }).no, 'press', page); assert.ok(may_({ name: 'page.go', input: { page: '/sent/' } }).tool); assert.ok(may_({ name: 'page.show', input: { place: 'choose-a-file' } }).tool); assert.equal(modelMay({ name: 'page.show', input: { place: 'choose-a-file' } }, { page: '/learn/' }).no, 'page'); assert.equal(modelMay({ name: 'page.go', input: { page: '/sent/' } }, { page: '/send/', off: ['page.go'] }).no, 'off'); const told = forModel('/learn/', [], 'en'); assert.deepEqual(told.map(t => t.name), ['docs.search', 'docs.page', 'page.look', 'page.go', 'help.choices', 'versions.read']); const go = told.find(t => t.name === 'page.go').input.page; assert.ok(go.every(mayAsk) && !go.includes('/keys/')); assert.deepEqual(forModel('/send/', ['page.go'], 'en').find(t => t.name === 'page.show').input, { place: ['choose-a-file', 'type-a-secret'] }); for (const [name, input] of [['page.show', { place: '#file' }], ['debug.read', {}], ['docs.page', { page: 'https://example.com/', about: 'x' }], ['docs.page', { page: '/secret/', about: 'x' }], ['docs.page', { page: '//example.com/', about: 'x' }], ['docs.page', { page: '/learn/' }], ['docs.page', { page: '/learn/', about: 'x'.repeat(301) }]]) assert.ok(may_({ name, input }).no, name); assert.ok(may_({ name: 'docs.page', input: { page: '/learn/', about: 'x' } }).tool); assert.equal(may({ name: 'docs.page', input: { page: '/learn/', about: 'x' } }, { page: '/send/' }).no, 'unknown', 'the panel without a model does not have it') })
    test('a panel that can reach anything says so, and then stands on none of those pages', () => {
        assert.ok(REACHES || !reaches(built), 'something can leave the browser now: set REACHES in tools.mjs, and read what cl-1.security.semgrep asked for')
        for (const [name, how] of Object.entries({ 'a policy with an address': { panel: PANEL.replace("style-src 'self'", "style-src 'self'; connect-src https://openrouter.ai") }, 'no policy': { panel: '' }, 'a frame from elsewhere': { page: built.page.replace("'/ask/panel.htm'", "'https://ask.send.sgit.ai/'") }, 'a wider sandbox': { page: built.page.replace("'allow-scripts'", "'allow-scripts allow-same-origin'") }, 'a second frame': { page: built.page + "make('iframe')" }, 'the page asks for it': { page: built.page + "fetch('/x')" }, 'a tool that sends': { tools: [{ leaves: { en: 'your question' } }] } })) assert.ok(reaches({ ...built, ...how }), name)
        for (const p of HOLDS) { for (const l of LANGS) assert.equal(pageOf(address(p, l), true), null, p); assert.equal(may({ name: 'page.look', input: {} }, { page: p, reaches: true }).no, 'page'); assert.deepEqual(listed(p, [], true), []); assert.equal(pageOf(p, false), p) } assert.equal(pageOf('/learn/', true), '/learn/')
    })
})
describe('Ask Send: the search', () => {
    test('reading pages offer Ask Send and can be found in both languages (#983)', () => {
        const own = JSON.parse(readFileSync(new URL('../website/lang/pt/ask.json', import.meta.url), 'utf8')), questions = [          // a name of a page is read from the translation: no test holds one
            ['/learn/start/', 'My first five minutes?', 'Os meus primeiros cinco minutos?'],
            ['/learn/ask-send/', 'How Ask Send works?', own['How Ask Send works'] + '?'],
            ['/learn/what-a-letter-proves/', 'What does a letter prove?', 'O que prova uma carta?'],
            ['/learn/letters/', 'Can I put a message in a card?', 'Posso pôr uma mensagem num cartão?'],
            ['/learn/qr-codes/', 'How do QR codes work?', 'Os códigos QR, são seguros?'],
            ['/learn/vaults-and-keys/', 'How do vaults and keys work?', 'Os cofres e as chaves, o que são?'],
            ['/use-cases/', 'Where are the use cases?', own['Use cases'] + '?'],
            ['/use/', 'Where are the code examples?', 'Onde há exemplos de código?'],
            ['/use/agents/', 'How do agents hand over results?', 'Como entregam os agentes os resultados?'],
            ['/use/phone/', 'Can I add a phone icon?', 'Posso ter um ícone no telemóvel?'],
            ['/use/chat-licence/', 'How do I give a chat a licence?', 'Como dou uma licença ao chat?'],
            ['/for/', 'Which groups use Send?', 'Que grupos usam o Send?'],
            ['/for/handing-over-logins/', 'How do I hand over logins?', 'Como entregar dados de acesso?'],
            ['/for/ai-agents/', 'Who works with AI agents?', own['People who work with AI agents'] + '?'],
            ['/answers/password-on-whatsapp/', 'Is a password safe on WhatsApp?', 'É seguro enviar uma palavra-passe no WhatsApp?'],
            ['/answers/photos-without-losing-quality/', 'How do I keep photo quality?', 'Como manter a qualidade das fotografias?'],
            ['/answers/can-google-read-my-drive/', 'Can Google read my files?', 'Pode a Google ler os meus ficheiros?'],
            ['/answers/send-an-api-key/', 'Can I share an API key?', 'Como envio uma chave de API?'],
            ['/answers/photo-location/', 'How do I remove a location from a photo?', 'Como tirar a localização das fotografias?'],
            ['/for/msps/', 'What about MSPs?', 'E as empresas de informática?'],
        ]
        for (const [p, en, pt] of questions) {
            assert.deepEqual(listed(p), listed('/learn/'), p)
            for (const [lang, q] of [['en', en], ['pt', pt]]) {
                assert.equal(pageOf(address(p, lang)), p)
                assert.equal(find(q, lang)[0]?.page, p, q)
                assert.equal(clear(q, lang), null, q)
            }
        }
        for (const p of ['/keys/access-card/', '/login/drive/', '/about/', '/policy/', '/take/', '/use-cases/send-a-quote/']) {
            assert.equal(pageOf(p), null)
            assert.equal(pageOf('/pt' + p), null)
        }
    })
    test('a ready question finds its own answer first, in both languages', () => { for (const a of ANSWERS) for (const l of LANGS) assert.equal(find(a.q[l], l)[0]?.answer, a.id, `${a.id} ${l}`) })
    test('words that our pages do not use find the page all the same', () => { for (const [q, l, id] of [['how much money is it', 'en', 'price'], ['remove the gps location', 'en', 'photo-place'], ['quanto dinheiro', 'pt', 'price'], ['localizacao da fotografia', 'pt', 'photo-place']]) assert.ok(find(q, l).some(h => h.answer === id), q) })
    test('Send alone or with a word from the empty page notice does not choose an answer (#983)', () => {
        // The Portuguese notice contains the word for "made" from the reported question.
        for (const lang of LANGS) {
            assert.ok(find('Send', lang).length, lang)
            assert.equal(clear('Send', lang), null, lang)
            for (const word of DID.nothing[lang].split(/\s+/)) {
                const q = word + ' Send'
                assert.equal(clear(q, lang), null, q)
            }
        }
    })
    test('a clear question has one answer, and what is not clear has none', () => {
        for (const a of ANSWERS) for (const l of LANGS) assert.equal(clear(a.q[l], l), a.id, `${a.id} ${l}`); for (const [q, id] of [['how do i send a password', 'password'], ['how large can it be', 'how-large']]) assert.equal(clear(q, 'en'), id, q)
        for (const q of ['How do I know that it is really from the person who says so?', 'Can I send ten photos at once, and to three people?', 'Who can open the picture that I just made?', 'giraffe', '']) assert.equal(clear(q, 'en'), null, q)
    })
    test('one small word in common is not an answer', () => { for (const [q, l] of [['How long does it work? Can they still open it next month?', 'en'], ['Can WhatsApp, or the company behind my chat, open it?', 'en'], ['Is it raining there today?', 'en']]) assert.deepEqual(find(q, l), [], q); assert.equal(find('I want to give somebody a password. What is the best way?', 'en')[0].answer, 'password') })
    test('of a long page a model gets the parts that the question is about, as they stand, and the names of the others; a short page comes whole', () => {
        const long = p => raw(path.join(WWW, p, 'index.md')); for (const [p, asked, lang, words] of [['/learn/problems/', 'It says "Not signed". What does that mean?', 'en', 'A signature would say which key made it'], ['/learn/problems/', 'I cleared my browser', 'en', 'Without a backup the key is gone'], ['/learn/problems/', 'did they open it', 'en', 'Send gets no confirmation when the file is opened'], ['/learn/security/', 'the numbers are not the same', 'en', 'if it differs, stop']]) {
            const all = long(p), t = part(all, asked, lang); assert.ok(t.includes(words), `${asked}: ${words}`); assert.ok(t.length < Math.min(all.length, 13500), String(t.length)); assert.ok(t.startsWith(all.slice(0, 200))); const more = t.slice(t.lastIndexOf('[This page has more parts')); assert.match(more, /other words to read them: .+\]$/s); for (const piece of t.slice(0, t.lastIndexOf('[This page')).split(/^(?=#{2,4} )/m).slice(1)) assert.ok(all.includes(piece.trimEnd()), 'as it stands') }
        for (const p of ['/sent/', '/learn/']) assert.equal(part(long(p), 'list', 'en'), long(p)); assert.ok(part(long('/learn/problems/'), 'giraffe', 'en').length < 6000, 'nothing fits: the beginning and the names'); for (const p of Object.keys(PAGES)) for (const l of LANGS) { const f = path.join(WWW, address(p, l), 'index.md'); if (existsSync(f)) for (const q of ['open the picture', 'abrir a imagem', 'key']) assert.ok(part(raw(f), q, l).length <= Math.max(raw(f).length, 10000), `${p} ${l}: never longer than the page`) }
    })
    test('what no page says finds nothing, and at most three things are found', () => { for (const q of ['giraffe', 'x', '???', 'the of and']) assert.deepEqual(find(q, 'en'), [], q); for (const a of ANSWERS) assert.ok(find(a.q.en, 'en').length <= 3) })
})

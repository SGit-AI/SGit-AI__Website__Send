/* model.mjs: the page's side of Ask Send with a model (Issues__Send #933): the frame of https://ask.send.sgit.ai, and what this page tells it. Opened with /model in the box of Ask Send, for the first trials.
 *
 * That address is not ours to read, nor this page its: they speak through one channel. This page hands it over once, to exactly that address, when the frame has loaded.
 * What a model asks for goes through may(), with the short list MODEL (modelMay). The answer is made of our lists, and of the text of one of our own pages, in the version that the person sees (cl-1.security.semgrep, 30 December 2026).
 * Nothing of the fields of this page goes there, not even that something is in them: "unsent" is a word of the list. */
import { ANSWERS, offered } from './answers.mjs'
import { news } from './news.mjs'
import { mayAsk, may, modelMay, forModel, PAGES } from './tools.mjs'
import { find, part } from './find.mjs'
const AT = 'https://ask.send.sgit.ai', LONG = 200000
const SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'          // another address, so it reads nothing here; the window is for the sign-in

/** The text of one of our pages, in the language of this one. '' when it is not there. It comes as a script of our own (ask_texts in tools/sitekit.py): the policy of /send/ and the other app pages refuses a fetch, also from our own site, and that stays so. */
async function words(page, lang) { try { const t = (await import(`/ask/text/${lang}/${page.replace(/^\/|\/$/g, '').replaceAll('/', '-') || 'home'}.mjs`)).default; return typeof t !== 'string' || t.length > LONG ? '' : t } catch { return '' } }
const found = (text, lang) => { const all = find(text, lang).map(h => h.answer ? ANSWERS.find(a => a.id === h.answer) : h.page), name = p => PAGES[p][lang]; return { answers: all.filter(a => a.id).map(a => ({ question: a.q[lang], answer: a.says.map(s => s[lang]).join(' '), page: a.page, name: name(a.page) })), pages: all.filter(p => !p.id).map(p => ({ page: p, name: name(p) })) } }

/** Opens it in the drawer, or answers null on a page where nothing may leave. off(): the tools that are switched off. run: a tool that acts on this page (page.mjs). here(): it answered, and can be shown. back(late): to the ready answers; late: that address did not answer. */
export function openModel({ pane, page, lang, theme, title, off, run, here: shown, back, close }) {
    if (!mayAsk(page)) return null
    const frame = Object.assign(document.createElement('iframe'), { title, className: 'fb-waits ask-frame ask-model', referrerPolicy: 'no-referrer' }); frame.setAttribute('sandbox', SANDBOX); frame.allow = 'language-model'          // that address may use the model that is in the browser itself, which sends nothing out; no other right is given on
    let port, here = false; const say = m => port?.postMessage(m), end = () => { clearTimeout(slow); port?.close(); port = null; frame.remove() }, late = () => { if (!here) { end(); back(true) } }; let slow = setTimeout(late, 10000)
    async function told({ data: m }) {
        if (m === 'ask-here') { here = true; clearTimeout(slow); frame.classList.remove('fb-waits'); shown(); return say({ hello: 1, page, lang, theme: theme(), tools: forModel(page, off(), lang) }) }
        if (!here || !m || typeof m !== 'object') return
        if (m.close) return close(); if (m.back) { end(); return back() } if (!m.call || !Number.isInteger(m.id)) return
        const go = m.call.name === 'page.go' && m.pressed === true, { no } = go ? may(m.call, { page }) : modelMay(m.call, { page, off: off() }); if (no) return say({ id: m.id, no })
        if (m.call.name === 'docs.page') { const p = m.call.input.page, text = await words(p, lang); return say({ kind: 'page-text', path: p, text: part(text, m.call.input.about, lang) }) }          // of a long page only the parts that the question is about: it costs less, and less goes out (cl-2.send.conductor, #951, part 9)
        if (m.call.name === 'docs.search') return say({ id: m.id, came: found(m.call.input.words, lang) })
        if (m.call.name === 'help.choices') return say({ id: m.id, came: { questions: offered(page).map(a => ({ question: a.q[lang], page: a.page, name: PAGES[a.page][lang] })) } })
        if (m.call.name === 'versions.read') { let all = []; try { all = (await import('/ask/text/versions.mjs')).default } catch { /* below */ } return say(all.length ? { id: m.id, came: news(all, m.call.input.since, new Date().toISOString().slice(0, 10)) } : { id: m.id, no: 'late' }) }
        say({ id: m.id, ...run({ name: m.call.name, input: m.call.input, pressed: go, leave: go && m.leave === true }) })
    }
    frame.addEventListener('load', () => { if (port) { end(); return back() } const c = new MessageChannel(); port = c.port1; port.onmessage = told; frame.contentWindow.postMessage('ask-port', AT, [c.port2]); clearTimeout(slow); slow = setTimeout(late, 3000) }); frame.src = `${AT}/`; pane.append(frame)          // a second load means that it went somewhere: it is taken away. An address that is not there loads too, as a page of the browser: so after that it has three seconds, and not ten
    return { frame, say, end }
}

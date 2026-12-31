/* ask/model.mjs, with its comments: website/assets/ask/model.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { ANSWERS, offered } from './answers.mjs'
import { news } from './news.mjs'
import { mayAsk, may, modelMay, forModel, PAGES } from './tools.mjs'
import { find, part } from './find.mjs'
const AT = 'https://ask.send.sgit.ai', LONG = 200000
const SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'

async function words(page, lang) { try { const t = (await import(`/ask/text/${lang}/${page.replace(/^\/|\/$/g, '').replaceAll('/', '-') || 'home'}.mjs`)).default; return typeof t !== 'string' || t.length > LONG ? '' : t } catch { return '' } }
const found = (text, lang) => { const all = find(text, lang).map(h => h.answer ? ANSWERS.find(a => a.id === h.answer) : h.page), name = p => PAGES[p][lang]; return { answers: all.filter(a => a.id).map(a => ({ question: a.q[lang], answer: a.says.map(s => s[lang]).join(' '), page: a.page, name: name(a.page) })), pages: all.filter(p => !p.id).map(p => ({ page: p, name: name(p) })) } }

export function openModel({ pane, page, lang, theme, title, off, run, here: shown, back, close }) {
    if (!mayAsk(page)) return null
    const frame = Object.assign(document.createElement('iframe'), { title, className: 'fb-waits ask-frame ask-model', referrerPolicy: 'no-referrer' }); frame.setAttribute('sandbox', SANDBOX); frame.allow = 'language-model'
    let port, here = false; const say = m => port?.postMessage(m), end = () => { clearTimeout(slow); port?.close(); port = null; frame.remove() }, late = () => { if (!here) { end(); back(true) } }; let slow = setTimeout(late, 10000)
    async function told({ data: m }) {
        if (m === 'ask-here') { here = true; clearTimeout(slow); frame.classList.remove('fb-waits'); shown(); return say({ hello: 1, page, lang, theme: theme(), tools: forModel(page, off(), lang) }) }
        if (!here || !m || typeof m !== 'object') return
        if (m.close) return close(); if (m.back) { end(); return back() } if (!m.call || !Number.isInteger(m.id)) return
        const go = m.call.name === 'page.go' && m.pressed === true, { no } = go ? may(m.call, { page }) : modelMay(m.call, { page, off: off() }); if (no) return say({ id: m.id, no })
        if (m.call.name === 'docs.page') { const p = m.call.input.page, text = await words(p, lang); return say({ kind: 'page-text', path: p, text: part(text, m.call.input.about, lang) }) }
        if (m.call.name === 'docs.search') return say({ id: m.id, came: found(m.call.input.words, lang) })
        if (m.call.name === 'help.choices') return say({ id: m.id, came: { questions: offered(page).map(a => ({ question: a.q[lang], page: a.page, name: PAGES[a.page][lang] })) } })
        if (m.call.name === 'versions.read') { let all = []; try { all = (await import('/ask/text/versions.mjs')).default } catch { /* below */ } return say(all.length ? { id: m.id, came: news(all, m.call.input.since, new Date().toISOString().slice(0, 10)) } : { id: m.id, no: 'late' }) }
        say({ id: m.id, ...run({ name: m.call.name, input: m.call.input, pressed: go, leave: go && m.leave === true }) })
    }
    frame.addEventListener('load', () => { if (port) { end(); return back() } const c = new MessageChannel(); port = c.port1; port.onmessage = told; frame.contentWindow.postMessage('ask-port', AT, [c.port2]); clearTimeout(slow); slow = setTimeout(late, 3000) }); frame.src = `${AT}/`; pane.append(frame)
    return { frame, say, end }
}

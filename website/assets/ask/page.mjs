/* page.mjs: the side of the page for Ask Send (Issues__Send #933, #951, step 1): the second tab of the drawer (feedback/button.mjs), its frame, and the tools that act on this page.
 *
 * The frame, /ask/panel.htm, is in a sandbox without allow-same-origin: it cannot read this page or its storage, open a window, send a form or lead this page away. It and the page
 * speak through one channel, that is opened so (cl-1.security.semgrep, 30 December 2026): the frame has loaded, it says "ask-ready", and that is believed only from its own window with
 * the origin 'null'; then it gets one end of a new channel, and nothing else ever goes by window. A frame that loads a second time went somewhere: the channel ends, and the frame is taken away.
 * What the page answers is made of the lists of tools.mjs and of numbers: never what stands on it, a file, a name or what somebody typed. */
import { ANSWERS } from './answers.mjs'
import { w } from './words.mjs'
import { openModel } from './model.mjs'
import { PAGES, PLACES, TOOLS, may, mayAsk, pageOf, address } from './tools.mjs'
const FRAME = '/ask/panel.htm', OFF = 'send.sgit.ai.ask-off', LAST = 'send.sgit.ai.ask-last', MODELLED = 'send.sgit.ai.ask-model', root = document.documentElement
const make = (tag, more, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e }
const names = TOOLS.map(t => t.name), kept = (store, key) => { try { return JSON.parse(store().getItem(key)) } catch { return null } }, keep = (store, key, v) => { try { store().setItem(key, JSON.stringify(v)) } catch { /* it is as at first */ } }
const local = () => localStorage, tab = () => sessionStorage

const off = () => { const v = kept(local, OFF); return Array.isArray(v) ? names.filter(n => v.includes(n)) : [] }
const unsent = () => { try { return !!globalThis.sendHalf?.() } catch { return true } }          // its words stay here: only that there is something goes to the frame
let ringed, was
const unring = () => { ringed?.classList.remove('ask-ring'); ringed = null }
/** Numbers of what the recorder wrote down for this page, if it is switched on. No address, no word. */
function wrote() {
    try {
        if (!localStorage.getItem('send.sgit.ai.recorder')) return { on: false }
        const key = Object.keys(localStorage).filter(k => k.startsWith('send.sgit.ai.rec.')).sort().at(-1), { list = [] } = kept(local, key) ?? {}, n = f => list.filter(f).length
        return { on: true, requests: n(x => x.k === 'file' || x.k === 'load'), failed: n(x => x.k === 'call' && (x.failed || x.status >= 400)), faults: n(x => x.k === 'fault'), longest: Math.round(Math.max(0, ...list.filter(x => x.k === 'file' || x.k === 'load').map(x => Number(x.ms) || 0))) }
    } catch { return { on: false } }
}
/** One call of a tool from the frame. It answers with { came } or { no }. */
function run(call, page, lang) {
    const { tool, no } = may(call, { page, off: off(), pressed: call?.pressed === true }); if (no) return { no }
    if (tool.name === 'page.look') return { came: { page, places: Object.keys(PLACES[page] ?? {}), did: unsent() ? 'unsent' : 'nothing' } }
    if (tool.name === 'page.show') {
        const e = document.querySelector(PLACES[page][call.input.place].at); if (!e || !e.getClientRects().length) return { no: 'hidden' }
        unring(); was = scrollY; ringed = e; e.classList.add('ask-ring'); e.scrollIntoView({ block: 'center' }); return { came: { place: call.input.place } }
    }
    if (tool.name === 'page.go') { if (unsent() && call.leave !== true) return { no: 'unsent' }; setTimeout(() => location.assign(address(call.input.page, lang)), 200); return { came: { page: call.input.page } } }
    if (tool.name === 'debug.read') return { came: wrote() }
    return { came: {} }          // docs.search and docs.read run in the frame, which has the answers: here they are only allowed
}

/** The two tabs. messages: what belongs to Messages and is hidden beside Ask Send. close(): closes the drawer. keep(tab): remembers which one was open. */
export function beside({ pane, messages, close, tab: first, keep: remember }) {
    const page = pageOf(location.pathname); if (!page) return null
    const lang = /^pt/i.test(root.lang) ? 'pt' : 'en', W = Object.fromEntries(Object.entries({ ask: w('Ask Send'), messages: w('Messages'), whole: w('Whole screen'), half: w('Smaller, to see the page') }).map(([k, x]) => [k, x[lang]]))
    let frame, port, size = 'half'
    const wait = pane.querySelector('.fb-pane__wait'), bar = pane.querySelector('.fb-pane__bar'), tabs = [W.messages, W.ask].map((t, i) => { const b = make('button', { type: 'button', textContent: t, id: i ? 'ask-tab' : 'fb-tab', className: 'ask-tab' }); b.setAttribute('role', 'tab'); return b })
    const list = make('div', { className: 'ask-tabs' }, ...tabs); list.setAttribute('role', 'tablist'); list.setAttribute('aria-label', W.messages); const tall = make('button', { type: 'button', className: 'ask-tall', onclick: () => { heights(size === 'whole' ? 'half' : 'whole'); sized() } }); bar.querySelector('strong').replaceWith(list, tall)
    document.head.append(make('link', { rel: 'stylesheet', href: '/assets/ask/beside.css' }))
    const heights = s => { size = s; tall.hidden = on !== 1; tall.textContent = s === 'whole' ? '\u2304' : '\u2303'; tall.setAttribute('aria-label', s === 'whole' ? W.half : W.whole); for (const x of ['half', 'whole', 'line']) root.classList.toggle(`ask-${x}`, on === 1 && !pane.hidden && s === x) }, say = m => port?.postMessage(m), small = matchMedia('(max-width: 899px)'), sized = () => say({ size: small.matches ? size : 'beside' })
    const drop = () => { port?.close(); port = null }, gone = () => { drop(); removeEventListener('message', hear); frame?.remove(); frame = null }
    let loaded = false, asks = null          // asks: Ask Send with a model, when it is open (model.mjs)
    const theme = () => root.dataset.theme === 'night' ? 'night' : 'day'
    const hear = e => {
        if (!frame || !loaded || port || e.source !== frame.contentWindow || e.origin !== 'null' || e.data !== 'ask-ready') return
        const c = new MessageChannel(); port = c.port1; port.onmessage = told; frame.contentWindow.postMessage('ask-port', '*', [c.port2]); const last = kept(tab, LAST); try { sessionStorage.removeItem(LAST) } catch { /* nothing kept */ }
        say({ hello: 1, page, lang, theme: theme(), off: off(), last: ANSWERS.some(a => a.id === last) ? last : null }); frame.classList.remove('fb-waits'); sized(); if (kept(tab, MODELLED) === true && mayAsk(page)) say({ again: 1 })          // Ask Send with a model was open on the page before, in this tab: it opens again, and has its chat itself
    }
    const told = ({ data: m }) => {
        if (!m || typeof m !== 'object') return
        if (m.call) { const r = run(m.call, page, lang); say({ id: Number(m.id), ...r }); if (r.came && m.call.name === 'page.go') keep(tab, LAST, ANSWERS.some(a => a.id === m.from) ? m.from : null); if (r.came && (m.call.name === 'page.show' || m.call.name === 'page.go')) { heights('line'); sized() } }
        else if (m.undo) { unring(); if (was !== undefined) scrollTo({ top: was }); was = undefined; heights('half'); sized() }
        else if (m.size === 'half') { heights('half'); sized() }
        else if (names.includes(m.tool) && typeof m.on === 'boolean') { keep(local, OFF, names.filter(n => n === m.tool ? !m.on : off().includes(n))); say({ off: off() }) }
        else if (m.close) close()
        else if (m.model && !asks) { asks = openModel({ pane, page, lang, theme, title: W.ask, off, run: call => run(call, page, lang), close, here: () => { keep(tab, MODELLED, true); say({ model: 1 }); frame.hidden = true }, back: late => { asks = null; keep(tab, MODELLED, false); if (frame) frame.hidden = on !== 1; heights('half'); sized(); if (late) say({ nomodel: 1 }) } }); if (!asks) say({ nomodel: 1 }) }
        else if (m.nomodel && asks && !frame.hidden) { asks.end(); asks = null }          // Stop, while it was still opening
    }
    const open = () => {
        if (frame) return
        loaded = false; frame = make('iframe', { title: W.ask, className: 'fb-waits ask-frame', referrerPolicy: 'no-referrer' }); frame.setAttribute('sandbox', 'allow-scripts')
        frame.addEventListener('load', () => { if (loaded) return gone(); loaded = true }); addEventListener('message', hear); frame.src = FRAME; pane.append(frame)
    }
    let on = 0
    const pick = (i, quiet) => {
        on = i; tabs.forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1 }); for (const x of messages) x.hidden = i === 1; wait.hidden = i === 1; pane.setAttribute('aria-label', i ? W.ask : W.messages)
        if (i) open(); if (frame) frame.hidden = !i || !!asks && !asks.frame.classList.contains('fb-waits'); if (asks) asks.frame.hidden = !i; if (!i) unring(); heights('half'); sized(); remember(i ? 'ask' : 'messages'); if (!quiet) tabs[i].focus()
    }
    tabs.forEach((b, i) => { b.onclick = () => pick(i); b.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); pick(1 - i) } } })
    pick(first === 'ask' ? 1 : 0, true)
    small.addEventListener('change', sized)
    new MutationObserver(() => heights(size)).observe(pane, { attributes: true, attributeFilter: ['hidden'] })
    new MutationObserver(() => { say({ theme: theme() }); asks?.say({ theme: theme() }) }).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return { messages: () => pick(0, true), closed: () => { unring(); heights('half') } }
}

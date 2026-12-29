/* record.mjs: writes down what happens on a page, in this browser and nowhere else, for whoever has switched it on on /admin/timeline/ (Dinis, 29 December 2026; Issues__Send #655, #102).
 * nav.js loads it, and only then. /admin/timeline/ shows it. It sends nothing.
 *
 * NEVER in it: what somebody types, a text, a name of a person or a file, a key, what comes after # or ? in an address, or what a request carries. A press is written as the button's own
 * id and class; an address without its long random parts; an error of ours as its name and its place in the code. People share pictures of such a page (security, #102 and #655).
 *
 * Never on a closed page (page-kinds.json: /secret/, /contacts/, /tools/ and more): there nothing watches, also not for the person alone (cl-1.security.semgrep, 29 December 2026).
 *
 * One entry in localStorage for each page that was opened, 'send.sgit.ai.rec.<when>': { page, list }. All of them together hold at most ROOM letters, and none is older than DAYS; the oldest go first. */
export const ON = 'send.sgit.ai.recorder', KEPT = 'send.sgit.ai.rec.', ROOM = 1500000, MOST = 3000, DAYS = 7, HERE = '/admin/timeline/'
/** What is older than a week goes, also when nobody records any more. */
export const tidy = (local = localStorage, now = Date.now()) => { for (const k of Object.keys(local)) if (k.startsWith(KEPT) && !(Number(k.slice(KEPT.length).split('.')[0]) > now - DAYS * 86400000)) local.removeItem(k) }

/** A long random part of an address, as the id of a file, is only begun. The hash of a release stays: it says which code ran. */
const part = s => /^[\w-]{8,}$/.test(s) && /\d/.test(s) && !/^v?\d[\d.-]*$/.test(s) ? `${s.slice(0, 4)}…` : s
/** An address as it may be written down: { where: '' for our own site, path, asked: the names of what stands after ?, never the values }. */
export function clean(url, base = globalThis.location?.href ?? 'https://send.sgit.ai/') {
    let u; try { u = new URL(url, base) } catch { return { where: '', path: '(no address)' } }
    if (!/^https?:$/.test(u.protocol)) return { where: '', path: u.protocol }
    const own = u.origin === new URL(base).origin, path = own && /^\/(?:r|assets|api)\//.test(u.pathname) ? u.pathname : u.pathname.split('/').map(x => part(decode(x))).join('/'), asked = [...new Set(u.searchParams.keys())].filter(k => /^[A-Za-z_]{1,24}$/.test(k))
    return { where: own ? '' : u.host, path: path.slice(0, 200), ...asked.length && { asked } }
}
const decode = s => { try { return decodeURIComponent(s) } catch { return s } }
/** What was pressed: its tag, its own id and its classes. Never its words, because a button can have the name of a contact. */
export function named(el) {
    const e = el?.closest?.('a, button, input, select, textarea, summary, label, [role=button], dialog, details') ?? el; if (!e?.tagName) return 'the page'
    const id = typeof e.id === 'string' && e.id ? `#${part(e.id)}` : '', cls = [...e.classList ?? []].slice(0, 2).map(c => `.${c}`).join(''), type = e.tagName === 'INPUT' ? `[${e.type}]` : ''
    return `${e.tagName.toLowerCase()}${type}${id}${id ? '' : cls}`
}
const BUILT_IN = /^(?:Type|Reference|Syntax|Range)Error$/
/** An error: its name, its place, and its words only when the browser wrote them, without what stands in quotes. */
export function fault(e, place = '') {
    const at = place || /((?:https?:)[^\s)]+):(\d+):\d+/.exec(e?.stack ?? '')?.slice(1, 3).join(':') || '', m = /^(.*?):(\d+)$/.exec(at), name = String(e?.name ?? 'Error').slice(0, 40)
    return { name, ...typeof e?.code === 'string' && /^[A-Z]{2,20}$/.test(e.code) && { code: e.code }, ...m && { at: `${clean(m[1]).path}:${m[2]}` }, ...BUILT_IN.test(name) && { says: String(e.message).replace(/https?:\S+/g, '(address)').replace(/"[^"]*"|'[^']*'|“[^”]*”/g, '"…"').split(' ').map(part).join(' ').slice(0, 160) } }
}

export function begin(win = globalThis) {
    const { document, performance, localStorage } = win; if (win.location.pathname.endsWith(HERE) || document.querySelector('script[data-count]') || document.getElementById('send-recorder')) return; try { if (!localStorage.getItem(ON)) return; tidy(localStorage) } catch { return }
    const r = n => Math.round(n * 10) / 10, now = () => performance.now(), list = [], key = `${KEPT}${Math.round(performance.timeOrigin)}.${Math.random().toString(36).slice(2, 6)}`
    const page = { at: Math.round(performance.timeOrigin), path: clean(win.location.href).path, version: /v[\d.]+/.exec(document.querySelector('.ver')?.textContent ?? '')?.[0] ?? '', wide: win.innerWidth, agent: win.navigator.userAgent.slice(0, 200) }
    let dirty = true, full = false, off = false
    const say = x => { if (full || off) return; if (list.length >= MOST) { full = true; x = { k: 'note', t: now(), what: `more than ${MOST} lines: the rest of this page is not written down` } } list.push({ ...x, t: r(x.t) }); dirty = true }
    /** The other pages that are kept, the oldest first. */
    const others = () => Object.keys(localStorage).filter(k => k.startsWith(KEPT) && k !== key).sort()
    function keep() {
        if (!dirty || !localStorage.getItem(ON)) return; dirty = false; const text = JSON.stringify({ page, list }), old = others(); let room = ROOM - text.length - old.reduce((n, k) => n + localStorage.getItem(k).length, 0)
        while (room < 0 && old.length) { const k = old.shift(); room += localStorage.getItem(k).length; localStorage.removeItem(k) }
        for (;;) try { localStorage.setItem(key, text); return } catch { const k = old.shift(); if (!k) { full = true; return } localStorage.removeItem(k) }          // never in the way of what the site itself keeps
    }

    /* requests: what the code asked with fetch and XMLHttpRequest, from here on, with the method and what went up. And the browser's own times of every request, from the first one on */
    const size = b => !b ? 0 : typeof b === 'string' ? b.length : b.size ?? b.byteLength, call = x => { const { url, ...rest } = x; say({ ...rest, ...clean(url), ms: r(now() - x.t) }) }, was = win.fetch, xhr = win.XMLHttpRequest.prototype, { open, send } = xhr
    win.fetch = function (a, set) { const x = { k: 'call', t: now(), how: String(set?.method ?? a?.method ?? 'GET').toUpperCase(), url: String(a?.url ?? a), up: size(set?.body) }, p = Reflect.apply(was, this, arguments); p.then(a => call({ ...x, status: a.status }), e => call({ ...x, failed: String(e?.name ?? 'Error') })); return p }
    const asked = new WeakMap(); xhr.open = function (how, url) { asked.set(this, { k: 'call', how: String(how).toUpperCase(), url: String(url) }); return Reflect.apply(open, this, arguments) }
    xhr.send = function (body) { const x = asked.get(this); if (x) { x.t = now(); x.up = size(body); this.addEventListener('loadend', () => call({ ...x, ...this.status ? { status: this.status } : { failed: 'no answer' } }), { once: true }) } return Reflect.apply(send, this, arguments) }
    /** The connection of a request. held: how long the browser kept it back before it asked. reused: an old connection. idle: how long ago the last answer of that host came. An old connection that died in the meantime, as after a hotspot
     *  slept, shows as reused, with a long idle and a long wait. Another host has to allow these times, or they are hidden. */
    const last = new Map(), line = e => {
        const host = (() => { try { return new URL(e.name).host } catch { return '' } })(), before = last.get(host), asks = e.requestStart > 0, made = e.connectEnd > e.connectStart; last.set(host, Math.max(before ?? 0, e.responseEnd)); if (!asks) return e.transferSize ? {} : e.decodedBodySize ? {} : { hidden: true }
        return { proto: e.nextHopProtocol, held: r(Math.max(0, e.requestStart - e.startTime - (e.domainLookupEnd - e.domainLookupStart) - (e.connectEnd - e.connectStart))), ...!made && e.transferSize > 0 && { reused: true, ...before !== undefined && { idle: r(Math.max(0, e.startTime - before)) } } }
    }
    const watch = (type, each, more = {}) => { try { new win.PerformanceObserver(l => l.getEntries().forEach(each)).observe({ type, buffered: true, ...more }) } catch { /* this browser has no such times */ } }
    const step = (a, b) => b > 0 && a > 0 && b >= a ? r(b - a) : 0
    watch('resource', e => { say({ k: 'file', t: e.startTime, ms: r(e.duration), ...clean(e.name), by: e.initiatorType, dns: step(e.domainLookupStart, e.domainLookupEnd), join: step(e.connectStart, e.connectEnd), wait: step(e.requestStart, e.responseStart), load: step(e.responseStart, e.responseEnd), ...line(e), got: e.transferSize, size: e.encodedBodySize, ...e.responseStatus && { status: e.responseStatus }, ...e.transferSize === 0 && e.decodedBodySize > 0 && { kept: true } }) })
    // the page itself, once it is all there: not every browser tells an observer of it a second time
    const arrived = () => win.setTimeout(() => { const e = performance.getEntriesByType('navigation')[0]; if (!e) return; page.how = e.type; say({ k: 'load', t: 0, what: 'the page itself', ms: r(e.responseEnd), dns: step(e.domainLookupStart, e.domainLookupEnd), join: step(e.connectStart, e.connectEnd), wait: step(e.requestStart, e.responseStart), load: step(e.responseStart, e.responseEnd), ...line(e), got: e.transferSize, ...e.transferSize === 0 && { kept: true }, ...e.redirectCount && { sent_on: e.redirectCount }, ready: r(e.domContentLoadedEventEnd), done: r(e.loadEventEnd) }) }, 0); if (document.readyState === 'complete') arrived(); else win.addEventListener('load', arrived, { once: true })
    watch('paint', e => say({ k: 'see', t: e.startTime, what: e.name })); watch('largest-contentful-paint', e => say({ k: 'see', t: e.startTime, what: 'largest thing painted' }))
    watch('longtask', e => say({ k: 'busy', t: e.startTime, ms: r(e.duration), what: 'the page was busy, and answered to nothing' })); watch('layout-shift', e => { if (e.value > .01) say({ k: 'see', t: e.startTime, what: 'things moved', by: r(e.value * 100) / 100 }) })
    watch('event', e => { if (e.interactionId) say({ k: 'slow', t: e.startTime, ms: e.duration, what: e.name, delay: r(e.processingStart - e.startTime), run: r(e.processingEnd - e.processingStart) }) }, { durationThreshold: 104 })

    /* what somebody does, and how long until something on the page changes: that is what they wait for. A link to another page is over when this page is left */
    let waits = null; const over = (how, on) => { if (!waits) return; const w = waits; if (!on) waits = null; w.x.ms = r(now() - w.x.t); w.x.then = how; dirty = true }
    const did = (e, what, wait) => { if (e.target?.closest?.('#send-recorder')) return; const link = what === 'click' && e.target?.closest?.('a[href]'), x = { k: 'do', t: e.timeStamp || now(), what, on: named(e.target), ...link && { to: clean(link.href).path } }; if (!e.isTrusted) x.by = 'the page itself'; say(x); if (wait && !off) waits = { x: list.at(-1) } }
    const on = (type, f, where = document) => where.addEventListener(type, f, { capture: true, passive: true })
    on('click', e => did(e, 'click', true)); on('submit', e => did(e, 'submit', true)); on('drop', e => did(e, 'drop', true)); on('paste', e => did(e, 'paste', true)); on('copy', e => did(e, 'copy'))
    on('change', e => did(e, 'change', true)); on('keydown', e => { if (['Enter', 'Escape'].includes(e.key) && !e.repeat) did(e, e.key, true) })
    const seen = new win.MutationObserver(all => {
        for (const m of all) { const el = m.target; if (m.type === 'attributes' && m.attributeName === 'open' && /^(?:DIALOG|DETAILS)$/.test(el.tagName)) say({ k: 'see', t: now(), what: el.open ? 'opens' : 'closes', on: named(el) }) }
        if (waits && all.some(m => document.body?.contains(m.target) && !m.target.closest?.('#send-recorder'))) { const w = waits; win.requestAnimationFrame(() => { if (waits === w && !w.x.then) over('something changed', w.x.to) }) }
    }); seen.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['open', 'hidden', 'class', 'disabled', 'aria-expanded'] })

    /* what goes wrong, and what the browser does with the page */
    win.addEventListener('error', e => say(e.target === win || !e.target?.tagName ? { k: 'fault', t: now(), what: 'an error', ...fault(e.error ?? { name: 'Error' }, e.filename && `${e.filename}:${e.lineno}`) } : { k: 'fault', t: now(), what: 'did not load', on: e.target.tagName.toLowerCase(), ...clean(e.target.src || e.target.href || '') }), true)
    win.addEventListener('unhandledrejection', e => say({ k: 'fault', t: now(), what: 'a promise that nobody waited for', ...fault(e.reason) })); document.addEventListener('securitypolicyviolation', e => say({ k: 'fault', t: now(), what: `the policy refused: ${e.effectiveDirective}`, ...clean(e.blockedURI) }))
    for (const t of ['online', 'offline']) win.addEventListener(t, () => say({ k: 'note', t: now(), what: t })); document.addEventListener('visibilitychange', () => { say({ k: 'note', t: now(), what: `the tab is ${document.visibilityState}` }); if (document.visibilityState === 'hidden') keep() })
    win.addEventListener('pagehide', () => { over('the page was left'); say({ k: 'note', t: now(), what: 'the page was left' }); keep() }); win.setInterval(keep, 1000); keep()

    /* a sign, so that nobody forgets that it is on */
    const sign = Object.assign(document.createElement('a'), { id: 'send-recorder', href: HERE, target: '_blank', rel: 'noopener', textContent: '● Recording' }); sign.setAttribute('aria-label', 'This browser writes down what happens on these pages. Open the timeline')
    Object.assign(sign.style, { position: 'fixed', left: '12px', bottom: '12px', zIndex: '2147483000', padding: '10px 14px', borderRadius: '999px', background: '#8a1c1c', color: '#fff', font: '600 14px/1.4 system-ui, sans-serif', textDecoration: 'none' }); document.body.append(sign)
    // switched off in another tab: this page stops at once, and goes on when it is switched on again. A null key is "Remove everything"
    win.addEventListener('storage', e => { if (e.key !== ON && e.key !== null) return; const was = off; off = !localStorage.getItem(ON); if (off && !was) { waits = null; sign.remove() } else if (was && !off) { dirty = true; document.body.append(sign); say({ k: 'note', t: now(), what: 'recording goes on' }) } })
}
if (globalThis.document) begin()

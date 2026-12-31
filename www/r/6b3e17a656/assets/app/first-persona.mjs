/* app/first-persona.mjs, with its comments: website/assets/app/first-persona.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { madeUpName } from './made-up-name.mjs'

export const NAME_FOR_THE_TAB = false
export const DECLINED = 'send.sgit.ai.first.no', TEST = 'send.sgit.ai.first.test', TAB_NAME = 'send.sgit.ai.first.name', CLOSED = 'send.sgit.ai.first.closed', LOCK = 'send.sgit.ai.first-persona'
const ACCOUNTS = 'send.sgit.ai.accts', HERE = 'send.sgit.ai.acct.here', TAB = 'send.sgit.ai.acct.tab', RING = 'send.sgit.ai.keyring.v1'
const NOT_HERE = /^\/(?:[a-z]{2}\/)?(?:login|open|secret)\//          // /login/ makes its own at once; /open/ and /secret/ read keys first (security)

export function mayOffer(win = globalThis, { here = false } = {}) {          // here: /login/ asks for itself, where opening the page is the first act
    try {
        const { localStorage: L, sessionStorage: S, navigator: n, location: at, document: d } = win
        if (win.top !== win.self || (!here && NOT_HERE.test(at.pathname))) return false
        if ((n.webdriver || /HeadlessChrome|PhantomJS|Lighthouse|bot|crawl|spider|slurp/i.test(n.userAgent)) && !L.getItem(TEST)) return false          // robots and our own checks leave nothing; a test says so itself
        if (/[?&]via=synthetic-checks\b/.test(at.search) || at.hash) return false          // a key in the address is never beside a key being made
        if (d.querySelector('script[data-count]') || (!here && d.querySelector('meta[name="robots"][content*="noindex"]'))) return false          // closed pages; and the pages of errors, admin and designs (/login/ too, which asks for itself)
        if (!n.locks || !win.indexedDB) return false
        return !(L.getItem(DECLINED) || L.getItem(ACCOUNTS) || L.getItem(HERE) || S.getItem(TAB) || L.getItem(RING))
    } catch { return false }
}

const OLD = 'send.sgit.ai.keys', oldIsFull = async () => (await import('./identity-store.mjs')).oldIsFull()
export async function nothingBefore(win = globalThis) {
    try { const all = await win.indexedDB.databases(); const has = all.map(d => String(d.name)).filter(n => n.startsWith(OLD)); return !has.some(n => n !== OLD) && !(has.length && await oldIsFull()) } catch { return false }
}

export async function oldHere(win = globalThis) {
    try {
        const { localStorage: L, sessionStorage: S } = win
        if (JSON.parse(L.getItem(ACCOUNTS) || '[]').length || L.getItem(HERE) || S.getItem(TAB)) return false
        let ring = []; try { ring = JSON.parse(L.getItem(RING))?.entries ?? [] } catch { /* none */ }
        return ring.some(e => e.kind !== 'send-transfer') || (await win.indexedDB.databases()).some(d => d.name === OLD) && await oldIsFull()          // a list of what was sent, alone, is not it
    } catch { return false }
}
function loginBar() { const bar = document.querySelector('a.nl.sign'); if (bar && !bar.hasAttribute('data-identity')) bar.textContent = SAYS.en.login }

let made = null, kept = false, line = null
let brought = []
const bringKept = async () => { try { brought = await (await import('./identity-store.mjs')).moveContactsIn() } catch { /* the old copy stays, and the persona keeps its own at the press */ } }
export const broughtIn = () => brought
const pt = () => /^pt/.test(document.documentElement.lang)          // the address of the page of the persona; the words are translated as on every page (lang/)
const SAYS = {
    en: { mark: 'You', line: 'Your own key is ready, with no account. Kept here once you use it.', kept: 'This is you, in this browser. Your key is kept here, and nowhere else.', named: n => `You are ${n} here. Your key is kept in this browser when you first use it.`, change: 'Choose a name', close: 'Close', login: 'Log in' },
}

export async function offer({ loadApi } = {}) {
    if (made) return made.name
    if (!mayOffer() || !await nothingBefore()) { if (await oldHere()) loginBar(); return null }
    let name = madeUpName()
    if (NAME_FOR_THE_TAB) { try { name = sessionStorage.getItem(TAB_NAME) || name; sessionStorage.setItem(TAB_NAME, name) } catch { /* then only in memory */ } }
    const [{ makeInMemory }, api] = await Promise.all([import('./persona-keys.mjs'), loadApi ? { loadApi } : import('./api.js')])
    made = await makeInMemory(await api.loadApi(), { name })
    if (!mayOffer()) { made = null; return null }          // another tab kept one while the keys were made
    await dressed(); if (!mayOffer()) { made = null; return null }
    show()
    globalThis.sendFirst = { pending: true, keep, name: () => made?.name }
    addEventListener('storage', e => { if (!kept && (e.key === ACCOUNTS || e.key === HERE)) { made = null; hide(); if (globalThis.sendFirst) globalThis.sendFirst.pending = false } })          // kept in another tab: that one is ours now
    return made.name
}

<<<<<<<< HEAD:www/r/6b3e17a656/assets/app/first-persona.mjs
const dressed = () => new Promise(ok => { document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/6b3e17a656/assets/first-line.css', onload: ok, onerror: ok })) })
========
const dressed = () => new Promise(ok => { document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/1ac65c6b9e/assets/first-line.css', onload: ok, onerror: ok })) })
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/app/first-persona.mjs

function show() {
    const w = SAYS.en, bar = document.querySelector('a.nl.sign')
    if (bar && !bar.hasAttribute('data-identity')) bar.textContent = NAME_FOR_THE_TAB ? made.name : w.mark
    if (line || !document.querySelector('nav.site')) return
    if (/^(\/pt)?\/keys\/$/.test(location.pathname)) return          // that page says that no key is kept yet, and has the button: "ready" beside it reads as if there were one already (#210, 30 December 2026)
    try { if (sessionStorage.getItem(CLOSED)) return } catch { /* then it shows */ }
    const p = document.createElement('p'), words = document.createElement('span'), change = document.createElement('a'), x = document.createElement('button')
    p.id = 'first-line'; p.className = 'first-line'; p.setAttribute('role', 'status')
    words.textContent = NAME_FOR_THE_TAB ? w.named(made.name) : w.line
    change.href = (pt() ? '/pt' : '') + '/login/'; change.id = 'first-change'; change.textContent = w.change          // the page of the persona: it shows who one would be, and keeps it at a press there
    x.type = 'button'; x.id = 'first-close'; x.className = 'link'; x.textContent = '✕'; x.setAttribute('aria-label', w.close); x.addEventListener('click', () => { hide(); try { sessionStorage.setItem(CLOSED, '1') } catch { /* then for this page */ } })          // closed in this tab: it does not come back on the next page. A 1, and nothing of the persona
    p.append(words, ' ', change, ' ', x); document.body.append(p); line = p          // at the lower edge of the window: below the bar it lay over the first words of the page
}
function hide() { line?.remove(); line = null }

const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }

export async function begin(name = '') {
    if (!await fresh()) return null          // things of Send from before (an access key, vaults, a list, keys, contacts): the persona would hide them, so the key is made as before and Welcome back offers to bring all in
    if (globalThis.sendFirst?.pending) { const a = await keep(), said = name || (NAME_FOR_THE_TAB ? '' : 'You'); if (a && said && a.name !== said) { (await import('./accounts.mjs')).rename(a.id, said); await (await import('./api.js')).rebind(); globalThis.sendBar?.(said) } await bringKept(); return a }          // the made-up name was in this page's memory only and nobody saw it: "You", as without it (#210)
    return navigator.locks.request(LOCK, async () => {
        const A = await import('./accounts.mjs'); if (A.current()) return A.current()
        const a = A.start('never', { name: name || made?.name || 'You' })          // one name for the persona and its card: the one typed, or the one the page showed, else "You", never a random name nobody saw (cl-2, 30 Dec; security)
        const api = await import('./api.js'); await api.rebind(); (await import('./keystore.js')).reopen()
        kept = true; made = null; hide(); if (globalThis.sendFirst) globalThis.sendFirst.pending = false
        globalThis.sendBar?.(a.name); await bringKept(); return A.current()
    })
}

async function fresh(win = globalThis) {
    try {
        const { localStorage: L, sessionStorage: S } = win; if (JSON.parse(L.getItem(ACCOUNTS) || '[]').length || L.getItem(HERE) || S.getItem(TAB)) return false
        let ring = []; try { ring = JSON.parse(L.getItem(RING))?.entries ?? [] } catch { /* none */ }; if (ring.length) return false
        L.setItem('send.sgit.ai.first.probe', '1'); L.removeItem('send.sgit.ai.first.probe')
        const I = await import('./identity-store.mjs'); return !await I.keysCount('send.sgit.ai.keys') && !(await I.contactsIn('send.sgit.ai.keys')).some(c => !I.early(c))          // a page may have opened the old store empty: what counts is what is in it
    } catch { return false }
}

export async function keep() {
    if (kept || !made) return (await import('./accounts.mjs')).current()
    return navigator.locks.request(LOCK, async () => {
        const A = await import('./accounts.mjs')
        if (A.current() || kept) { kept = true; made = null; hide(); return A.current() }
        const now = made, a = A.start('never', { name: now.name, unnamed: !NAME_FOR_THE_TAB })
        try {
            const api = await import('./api.js'); await api.rebind(); const send = await api.loadApi(), K = await import('./keystore.js'); K.reopen()
            const out = K.leaves(), key = await send.keys.importPrivateKey(await send.keys.privateKeyPem(now.pair.privateKey), { extractable: out })
            const signingKey = await crypto.subtle.importKey('pkcs8', await crypto.subtle.exportKey('pkcs8', now.signing.privateKey), P256, out, ['sign'])
            await K.myKeys.put({ fingerprint: key.fingerprint, privateKey: key.privateKey, publicText: now.publicText, created: new Date().toISOString(), backup: false, signingKey, signingPublic: now.signing.publicKey, name: now.name, card: b64(now.card) })
        } catch (e) { A.end(a.id); throw e }          // no persona without its key
        kept = true; made = null; try { sessionStorage.removeItem(TAB_NAME) } catch { /* none */ }
        if (line) { const w = SAYS.en; line.querySelector('span').textContent = w.kept; line.querySelector('#first-change')?.remove() }          // now true: it is kept (cl-1.send.design's words)
        if (globalThis.sendFirst) globalThis.sendFirst.pending = false
        globalThis.sendBar?.(a.name)
        return A.current()
    })
}

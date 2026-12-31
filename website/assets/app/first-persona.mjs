/* first-persona.mjs (Issues__Send #843): a persona with a key of its own from the first visit, kept only when the person first acts.
 *
 * Dinis, 29 Dec 2026: everybody has a persona with a key from the first visit, sees that it is there, and then chooses. cl-1.send.conductor's rule until
 * Dinis says otherwise: nothing is stored before the person acts. The first acts: changing the name, sending something, copying or sharing the key,
 * "Keep it" on the page of the persona (which shows it first, and keeps nothing for a look). Looking around stores nothing. nav.js loads this once the page is quiet, when this browser has no persona; with keys from before, the bar says "Log in" (oldHere).
 *
 * Until the first act the persona is in this page's memory only: the keys (persona-keys.mjs), a made-up name and nothing else. The bar shows a neutral
 * "Your persona" (form b), because a name kept nowhere would change from page to page. NAME_FOR_THE_TAB is form a, behind one switch that is off: then the
 * made-up name, never a key, is kept in this tab's sessionStorage until the first act, and shown. Dinis decides between a and b.
 *
 * Nothing here is sent anywhere, and nothing is counted (#868: a persona that is only shown is not made). keep() writes the persona as /login/ does. */
import { madeUpName } from './made-up-name.mjs'

export const NAME_FOR_THE_TAB = false
export const DECLINED = 'send.sgit.ai.first.no', TEST = 'send.sgit.ai.first.test', TAB_NAME = 'send.sgit.ai.first.name', CLOSED = 'send.sgit.ai.first.closed', LOCK = 'send.sgit.ai.first-persona'
const ACCOUNTS = 'send.sgit.ai.accts', HERE = 'send.sgit.ai.acct.here', TAB = 'send.sgit.ai.acct.tab', RING = 'send.sgit.ai.keyring.v1'
const NOT_HERE = /^\/(?:[a-z]{2}\/)?(?:login|open|secret)\//          // /login/ makes its own at once; /open/ and /secret/ read keys first (security)

/** Whether this page may offer a persona, from names alone: nothing is read but whether a few entries exist. The same test stands in nav.js. */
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

/** No keys and no contacts from before: those are a question only the person can answer ("Welcome back"). An empty store is nothing: /keys/ makes one by a look, and whoever had been there once was told "Log in" and offered
 *  no persona (30 December 2026). It is asked for a count, and only where it is there. Any other store of keys is one of a persona. Without databases(), no. */
const OLD = 'send.sgit.ai.keys', oldIsFull = async () => (await import('./identity-store.mjs')).oldIsFull()
export async function nothingBefore(win = globalThis) {
    try { const all = await win.indexedDB.databases(); const has = all.map(d => String(d.name)).filter(n => n.startsWith(OLD)); return !has.some(n => n !== OLD) && !(has.length && await oldIsFull()) } catch { return false }
}

/** #843 "Welcome back": no persona, and keys, contacts or keys of vaults from before (cl-1.send.conductor). The bar then says "Log in", and /login/ the rest. */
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
/** The contacts that this browser kept before it had a persona (a friend's card, on this page or on an earlier visit: early, keystore.js) do not count as from before: they go in with the first key. */
let brought = []
const bringKept = async () => { try { brought = await (await import('./identity-store.mjs')).moveContactsIn() } catch { /* the old copy stays, and the persona keeps its own at the press */ } }
/** The names of the contacts that came into the persona with its first key, for the page that made it (security, #843). */
export const broughtIn = () => brought
const pt = () => /^pt/.test(document.documentElement.lang)          // the address of the page of the persona; the words are translated as on every page (lang/)
const SAYS = {
    en: { mark: 'You', line: 'Your own key is ready, with no account. Kept here once you use it.', kept: 'This is you, in this browser. Your key is kept here, and nowhere else.', named: n => `You are ${n} here. Your key is kept in this browser when you first use it.`, change: 'Choose a name', close: 'Close', login: 'Log in' },
}

/** Makes the persona in memory and shows it. Gives the made persona's name, or null when this page offers none. */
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
    globalThis.sendFirst = { pending: true, keep, name: () => made?.name, card: () => made?.card, rename: another, decline }; document.dispatchEvent(new Event('send-first'))          // for a page that shows the key itself (your-key.mjs, #1063)
    addEventListener('storage', e => { if (!kept && (e.key === ACCOUNTS || e.key === HERE)) { made = null; hide(); if (globalThis.sendFirst) globalThis.sendFirst.pending = false } })          // kept in another tab: that one is ours now
    return made.name
}

/** Another name, chosen on the page before anything is kept: on the card in memory too, so that the picture that is given is the card that is kept (#1063). */
let chosen = false
async function another(name) {
    const m = made, { fits } = await import('../secret/name-rule.mjs'), n = fits(name); if (!m || !n || n === m.name) return
    const { makeCard } = await import('../secret/key-card.mjs'), card = await makeCard({ encryptKey: m.pair.publicKey, signing: m.signing, name: n }); if (made !== m) return
    made = { ...m, name: n, card }; chosen = true
}
/** "I do not want it": the key in memory is dropped, and that no is all that this browser keeps, until the person asks for a key. */
export function decline() { made = null; hide(); if (globalThis.sendFirst) globalThis.sendFirst.pending = false; try { localStorage.setItem(DECLINED, '1') } catch { /* then for this page */ } }

/** Its look comes with it, and nobody else waits for that (cl-1.send.design). */
const dressed = () => new Promise(ok => { document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/assets/first-line.css', onload: ok, onerror: ok })) })

function show() {
    const w = SAYS.en, bar = document.querySelector('a.nl.sign')
    if (bar && !bar.hasAttribute('data-identity')) bar.textContent = NAME_FOR_THE_TAB ? made.name : w.mark
    if (line || !document.querySelector('nav.site') || document.getElementById('your-key')) return          // the home page shows the key itself
    if (/^(\/pt)?\/keys\/$/.test(location.pathname)) return          // that page says that no key is kept yet, and has the button: "ready" beside it reads as if there were one already (#210, 30 December 2026)
    try { if (sessionStorage.getItem(CLOSED)) return } catch { /* then it shows */ }
    if (document.getElementById('used-first')) return addEventListener('send-used-first', () => { if (made) show() }, { once: true })          // one line at a time: first what things cost (usage/first.mjs)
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

/**
 * #843 (c), cl-1.security.semgrep 30 Dec 2026: a first key made on any page (Keys, Ask for a secret, Write to each other, Open) starts the persona at that
 * press, with the name typed there, and the key is then made in it. Nothing is stored before the press, and nothing is left to finish on another page. The
 * persona that this page shows from memory is the one, when there is one: then it is kept with its key, and the page makes no second one.
 */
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

/** Nothing of Send in this browser yet, and storage that works: only then does a first key start a persona by itself. */
async function fresh(win = globalThis) {
    try {
        const { localStorage: L, sessionStorage: S } = win; if (JSON.parse(L.getItem(ACCOUNTS) || '[]').length || L.getItem(HERE) || S.getItem(TAB)) return false
        let ring = []; try { ring = JSON.parse(L.getItem(RING))?.entries ?? [] } catch { /* none */ }; if (ring.length) return false
        L.setItem('send.sgit.ai.first.probe', '1'); L.removeItem('send.sgit.ai.first.probe')
        const I = await import('./identity-store.mjs'); return !await I.keysCount('send.sgit.ai.keys') && !(await I.contactsIn('send.sgit.ai.keys')).some(c => !I.early(c))          // a page may have opened the old store empty: what counts is what is in it
    } catch { return false }
}

/**
 * The first act: the persona in memory is kept, as "Start" on /login/ keeps one: a persona until removed, with its key and its card. One tab at a time
 * (a Web Lock); a persona that another tab kept meanwhile is the one, and this one is dropped. Gives the persona (accounts.mjs current()).
 */
export async function keep() {
    if (kept || !made) return (await import('./accounts.mjs')).current()
    return navigator.locks.request(LOCK, async () => {
        const A = await import('./accounts.mjs')
        if (A.current() || kept) { kept = true; made = null; hide(); return A.current() }
        const now = made, a = A.start('never', { name: now.name, unnamed: !NAME_FOR_THE_TAB && !chosen })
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

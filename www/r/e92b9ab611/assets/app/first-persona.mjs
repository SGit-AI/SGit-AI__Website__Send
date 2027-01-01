/* app/first-persona.mjs, with its comments: website/assets/app/first-persona.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { madeUpName } from './made-up-name.mjs'

export const NAME_FOR_THE_TAB = false
export const DECLINED = 'send.sgit.ai.first.no', TEST = 'send.sgit.ai.first.test', TAB_NAME = 'send.sgit.ai.first.name', CLOSED = 'send.sgit.ai.first.closed', LOCK = 'send.sgit.ai.first-persona', NEW = 'send.sgit.ai.first.new'
const ACCOUNTS = 'send.sgit.ai.accts', HERE = 'send.sgit.ai.acct.here', TAB = 'send.sgit.ai.acct.tab', RING = 'send.sgit.ai.keyring.v1'
const NOT_HERE = /^\/(?:[a-z]{2}\/)?(?:login|open|secret)\//

export function mayOffer(win = globalThis, { here = false } = {}) {
    try {
        const { localStorage: L, sessionStorage: S, navigator: n, location: at, document: d } = win
        if (win.top !== win.self || (!here && NOT_HERE.test(at.pathname))) return false
        if ((n.webdriver || /HeadlessChrome|PhantomJS|Lighthouse|bot|crawl|spider|slurp/i.test(n.userAgent)) && !L.getItem(TEST)) return false
        if (/[?&]via=synthetic-checks\b/.test(at.search) || at.hash) return false
        if (d.querySelector('script[data-count]') || (!here && d.querySelector('meta[name="robots"][content*="noindex"]'))) return false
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
        return ring.some(e => e.kind !== 'send-transfer') || (await win.indexedDB.databases()).some(d => d.name === OLD) && await oldIsFull()
    } catch { return false }
}
function loginBar() { const bar = document.querySelector('a.nl.sign'); if (bar && !bar.hasAttribute('data-identity')) bar.textContent = SAYS.en.login }

let made = null, kept = false, line = null, wasBar = null
let brought = []
const bringKept = async () => { try { brought = await (await import('./identity-store.mjs')).moveContactsIn() } catch { /* the old copy stays, and the persona keeps its own at the press */ } }
export const broughtIn = () => brought
const pt = () => /^pt/.test(document.documentElement.lang)
const SAYS = {
    en: { mark: 'You', asks: 'You have a key of your own. Keep it in this browser?', keep: 'Keep my key', no: 'Not here', kept: n => `You are ${n} here. Your key is kept in this browser.`, change: 'Change the name', gone: 'Deleted. No key is kept here.', make: 'Make a new one', close: 'Close', login: 'Log in' },
}

export async function offer({ loadApi } = {}) {
    if (made) return made.name
    if (!mayOffer() || !await nothingBefore()) { if (await oldHere()) loginBar(); return null }
    let name = madeUpName()
    if (NAME_FOR_THE_TAB) { try { name = sessionStorage.getItem(TAB_NAME) || name; sessionStorage.setItem(TAB_NAME, name) } catch { /* then only in memory */ } }
    const [{ makeInMemory }, api] = await Promise.all([import('./persona-keys.mjs'), loadApi ? { loadApi } : import('./api.js')])
    made = await makeInMemory(await api.loadApi(), { name })
    if (!mayOffer()) { made = null; return null }
    await dressed(); if (!mayOffer()) { made = null; return null }
    show()
    globalThis.sendFirst = { pending: true, keep, name: () => made?.name, card: () => made?.card, rename: another }; document.dispatchEvent(new Event('send-first'))
    addEventListener('storage', e => { if (!kept && (e.key === ACCOUNTS || e.key === HERE)) { made = null; hide(); if (globalThis.sendFirst) globalThis.sendFirst.pending = false } })
    return made.name
}

let chosen = false
async function another(name) {
    const m = made, { fits } = await import('../secret/name-rule.mjs'), n = fits(name); if (!m || !n || n === m.name) return
    const { makeCard } = await import('../secret/key-card.mjs'), card = await makeCard({ encryptKey: m.pair.publicKey, signing: m.signing, name: n }); if (made !== m) return
    made = { ...m, name: n, card }; chosen = true
}
export async function leave() {
    const A = await import('./accounts.mjs'), a = A.current()
    if (a) {
        const S = await import('./identity-store.mjs'), more = a.drive || a.ends === 'tab' || A.names(localStorage, a.id).some(k => !k.endsWith('/' + A.LOOK)) || (await S.contactsIn(a.keys)).length || (await S.keysIn(a.keys)).length > 1 || await S.hasFiles(a.id)
        if (more) { location.assign((pt() ? '/pt' : '') + '/login/'); return false }
        if (!untouched(a.id) && !(await import('./ui.js')).sure('Delete this key from this browser? If you gave it to somebody, what they send you with it opens nowhere any more.')) return false
        A.end(a.id); globalThis.sendBar?.(null)
    }
    made = null; kept = false; used(); if (globalThis.sendFirst) globalThis.sendFirst.pending = false; try { localStorage.setItem(DECLINED, '1') } catch { /* then for this page */ } unmark(); return true
}
const untouched = id => { try { return localStorage.getItem(NEW) === id } catch { return false } }
export function used() { try { localStorage.removeItem(NEW) } catch { /* no storage */ } }
export function anew() { try { localStorage.removeItem(DECLINED); if (localStorage.getItem(ACCOUNTS) === '[]') localStorage.removeItem(ACCOUNTS) } catch { /* no storage */ } }

const dressed = () => new Promise(ok => { document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/e92b9ab611/assets/first-line.css', onload: ok, onerror: ok })) })

function show() {
    const w = SAYS.en, bar = document.querySelector('a.nl.sign')
    if (bar && !bar.hasAttribute('data-identity')) { wasBar ??= bar.textContent; bar.textContent = NAME_FOR_THE_TAB ? made.name : w.mark }
    if (line || !document.querySelector('nav.site') || document.getElementById('your-key')) return
    if (/^(\/pt)?\/keys\/$/.test(location.pathname)) return
    try { if (sessionStorage.getItem(CLOSED)) return } catch { /* then it shows */ }
    if (document.getElementById('used-first')) return addEventListener('send-used-first', () => { if (made) show() }, { once: true })
    line = document.createElement('p'); line.id = 'first-line'; line.className = 'first-line'; line.setAttribute('role', 'status'); document.body.append(line); say('asks')
}

function say(what, name = '') {
    if (!line) return
    const w = SAYS.en, had = line.contains(document.activeElement), two = document.createElement('span'), words = document.createElement('span'), x = press('first-close', '✕', () => { hide(); try { sessionStorage.setItem(CLOSED, '1') } catch { /* then for this page */ } })
    const change = Object.assign(document.createElement('a'), { id: 'first-change', href: (pt() ? '/pt' : '') + '/login/', textContent: w.change }), no = () => press('first-no', w.no, async () => { if (await leave()) say('gone') })
    x.className = 'link'; x.setAttribute('aria-label', w.close); two.className = 'first-acts'; words.textContent = what === 'kept' ? w.kept(name) : w[what]
    two.append(...what === 'asks' ? [press('first-keep', w.keep, keep), no()] : what === 'kept' ? [change, no()] : [press('first-new', w.make, async () => { anew(); if (!await offer()) return location.reload(); await keep() })])
    line.dataset.says = what; line.replaceChildren(words, ' ', two, ' ', x); if (had) two.firstChild.focus()
}
let busy = false
function press(id, text, act) {
    const b = Object.assign(document.createElement('button'), { type: 'button', id, textContent: text, className: 'do' })
    b.addEventListener('click', async () => { if (busy) return; busy = true; try { await act() } catch (e) { const s = line?.querySelector('span'); if (s) s.textContent = e.message } finally { busy = false } }); return b
}
function hide() { line?.remove(); line = null }
function unmark() { const bar = document.querySelector('a.nl.sign'); if (wasBar !== null && bar && !bar.hasAttribute('data-identity')) bar.textContent = wasBar }

const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }

export async function begin(name = '') {
    if (!await fresh()) return null
    if (globalThis.sendFirst?.pending) { const a = await keep(), said = name || (NAME_FOR_THE_TAB ? '' : 'You'); if (a && said && a.name !== said) { (await import('./accounts.mjs')).rename(a.id, said); await (await import('./api.js')).rebind(); globalThis.sendBar?.(said) } await bringKept(); return a }
    return navigator.locks.request(LOCK, async () => {
        const A = await import('./accounts.mjs'); if (A.current()) return A.current()
        const a = A.start('never', { name: name || made?.name || 'You' })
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
        const I = await import('./identity-store.mjs'); return !await I.keysCount('send.sgit.ai.keys') && !(await I.contactsIn('send.sgit.ai.keys')).some(c => !I.early(c))
    } catch { return false }
}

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
        } catch (e) { await (await import('./identity-store.mjs')).endEmpty(a.id); throw e }
        kept = true; made = null; try { localStorage.setItem(NEW, a.id) } catch { /* then it asks */ } try { sessionStorage.removeItem(TAB_NAME) } catch { /* none */ }
        if (globalThis.sendFirst) globalThis.sendFirst.pending = false
        globalThis.sendBar?.(a.name); say('kept', a.name)
        return A.current()
    })
}

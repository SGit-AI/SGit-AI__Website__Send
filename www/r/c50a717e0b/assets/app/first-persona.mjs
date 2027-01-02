/* app/first-persona.mjs, with its comments: website/assets/app/first-persona.mjs of github.com/SGit-AI/SGit-AI__Website__Send */

export const KEEP_AT_FIRST_VISIT = true
export const HERE_NOW = 'send.sgit.ai.first.here'
const asksLittle = (win = globalThis) => win.navigator.doNotTrack === '1' || win.doNotTrack === '1' || win.navigator.globalPrivacyControl === true
const KEYS = /^(\/pt)?\/keys\/$/
const byItself = () => KEEP_AT_FIRST_VISIT && !asksLittle() && !KEYS.test(location.pathname) && !navigator.userActivation?.hasBeenActive && mayOffer()
export const DECLINED = 'send.sgit.ai.first.no', TEST = 'send.sgit.ai.first.test', CLOSED = 'send.sgit.ai.first.closed', LOCK = 'send.sgit.ai.first-persona', NEW = 'send.sgit.ai.first.new'
const ACCOUNTS = 'send.sgit.ai.accts', HERE = 'send.sgit.ai.acct.here', TAB = 'send.sgit.ai.acct.tab', RING = 'send.sgit.ai.keyring.v1'
const NOT_HERE = /^\/(?:[a-z]{2}\/)?(?:login|open|secret)\//

export function mayOffer(win = globalThis, { here = false } = {}) {
    try {
        const { localStorage: L, sessionStorage: S, navigator: n, location: at, document: d } = win
        if (win.top !== win.self || (!here && NOT_HERE.test(at.pathname))) return false
        if ((win.sendNobody || /Lighthouse|bot|crawl|spider|slurp/i.test(n.userAgent)) && !L.getItem(TEST)) return false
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
function dot() { const bar = document.querySelector('a.nl.sign'); if (bar && !bar.hasAttribute('data-identity')) bar.setAttribute('data-back', '') }

let made = null, kept = false, auto = false, line = null
let brought = []
const bringKept = async () => { try { brought = await (await import('./identity-store.mjs')).moveContactsIn() } catch { /* the old copy stays, and the persona keeps its own at the press */ } }
export const broughtIn = () => brought
const pt = () => /^pt/.test(document.documentElement.lang)
const SAYS = {
    en: { asks: 'You have a key of your own. Keep it in this browser?', keep: 'Keep my key', no: 'Not here', kept: n => `You are ${n}. A key was made for you. It stays only in this browser, and can be lost.`, change: 'Choose a name', copy: 'Keep a copy', gone: 'Deleted. No key is kept here.', make: 'Make a new one', close: 'Close' },
}

export async function offer({ loadApi } = {}) {
    if (made) return made.name
    if (!mayOffer() || !await nothingBefore()) {
        if (!NOT_HERE.test(location.pathname) && document.querySelector('a.nl.sign:not([data-identity])')) { const name = await takeUp(); if (name !== null) return name }
        if (!await still() && await oldHere()) dot(); return null
    }
    const [{ makeInMemory }, api] = await Promise.all([import('./persona-keys.mjs'), loadApi ? { loadApi } : import('./api.js')])
    made = await makeInMemory(await api.loadApi())
    if (!mayOffer()) return takeUp()
    await dressed(); if (!mayOffer()) return takeUp()
    const { name } = made; globalThis.sendFirst = { pending: true, keep, name: () => made?.name, card: () => made?.card, rename: another }
    if (byItself()) try {
        const a = await keep({ quiet: true }); auto = true; globalThis.sendFirst.pending = true
        if (a?.unnamed) try { localStorage.setItem(HERE_NOW, a.id) } catch { /* then on this page only */ }
    } catch { /* no room: in memory, and the line asks */ }
    show(auto ? 'kept' : 'asks', auto ? (await import('./accounts.mjs')).current()?.name : name); document.dispatchEvent(new Event('send-first'))
    addEventListener('storage', e => { if (!kept && (e.key === ACCOUNTS || e.key === HERE)) takeUp() })
    return made?.name ?? name
}
async function takeUp() {
    made = null; hide(); const a = await (async () => (await import('./accounts.mjs')).current())().catch(() => null); if (!a) { if (globalThis.sendFirst) globalThis.sendFirst.pending = false; return null }
    kept = auto = true; await (await import('./api.js')).rebind(); (await import('./keystore.js')).reopen()
    globalThis.sendFirst = { pending: true, keep, name: () => null, card: () => null, rename: another }; globalThis.sendBar?.(a.name); await still(); document.dispatchEvent(new Event('send-first')); return a.name
}
async function still() {
    try { if (!localStorage.getItem(HERE_NOW)) return false } catch { return false }
    const a = (await import('./accounts.mjs')).current(); if (!a?.unnamed || a.id !== localStorage.getItem(HERE_NOW)) return false
    if (a.drive || a.storage.getItem((await import('./accounts.mjs')).SAVED_AT)) { localStorage.removeItem(HERE_NOW); return false }
    if (!NOT_HERE.test(location.pathname)) { await dressed(); show('kept', a.name) }
    return true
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
    made = null; kept = auto = false; forget(); if (globalThis.sendFirst) globalThis.sendFirst.pending = false; try { localStorage.setItem(DECLINED, '1') } catch { /* then for this page */ } say('gone'); return true
}
export function named() { try { localStorage.removeItem(HERE_NOW) } catch { /* no storage */ } hide() }
const untouched = id => { try { return localStorage.getItem(NEW) === id } catch { return false } }
export function used() { forget(); import('./keystore.js').then(K => K.holdOn(), () => {}) }
export function seen() { try { const id = localStorage.getItem(NEW); if (id && !id.endsWith(' read')) localStorage.setItem(NEW, `${id} read`) } catch { forget() } import('./keystore.js').then(K => K.touched(), () => {}) }
const forget = () => { try { localStorage.removeItem(NEW) } catch { /* no storage */ } }
export function anew() { try { localStorage.removeItem(DECLINED); if (localStorage.getItem(ACCOUNTS) === '[]') localStorage.removeItem(ACCOUNTS) } catch { /* no storage */ } }

const dressed = () => new Promise(ok => { document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/c50a717e0b/assets/first-line.css', onload: ok, onerror: ok })) })

function show(what, name = '') {
    if (line || !document.querySelector('nav.site') || what === 'asks' && document.getElementById('k-give')) return
    if (KEYS.test(location.pathname)) return
    try { if (what === 'asks' && sessionStorage.getItem(CLOSED)) return } catch { /* then it shows */ }
    if (what === 'asks' && document.getElementById('used-first')) return addEventListener('send-used-first', () => { if (made) show('asks') }, { once: true })
    line = document.createElement('p'); line.id = 'first-line'; line.className = 'first-line'; line.setAttribute('role', 'status'); const used = document.getElementById('used-first'); if (used) used.before(line); else document.body.append(line)
    say(what, name)
}

function say(what, name = '') {
    if (!line) return
    const w = SAYS.en, had = line.contains(document.activeElement), two = document.createElement('span'), words = document.createElement('span'), x = press('first-close', '✕', () => { const both = matchMedia('(max-width: 760px)').matches ? document.querySelector('#first-line + #used-first .link') : null; hide(); both?.click(); try { if (what === 'kept') localStorage.removeItem(HERE_NOW); sessionStorage.setItem(CLOSED, '1') } catch { /* then for this page */ } })
    const change = Object.assign(document.createElement('a'), { id: 'first-change', href: (pt() ? '/pt' : '') + '/login/?name', textContent: w.change }), copy = Object.assign(document.createElement('a'), { id: 'first-copy', href: (pt() ? '/pt' : '') + '/login/?copy', textContent: w.copy }), no = () => press('first-no', w.no, leave)
    x.className = 'link'; x.setAttribute('aria-label', w.close); two.className = 'first-acts'; words.textContent = what === 'kept' ? w.kept(name) : w[what]
    two.append(...what === 'asks' ? [press('first-keep', w.keep, keep), no()] : what === 'kept' ? [change, no()] : [press('first-new', w.make, async () => { anew(); if (!await offer()) return location.reload(); await keep() })])
    line.dataset.says = what; line.replaceChildren(words, ' ', ...what === 'kept' ? [copy, ' '] : [], two, ' ', x); high(); if (had) two.firstChild.focus()
}
let busy = false
function press(id, text, act) {
    const b = Object.assign(document.createElement('button'), { type: 'button', id, textContent: text, className: 'do' })
    b.addEventListener('click', async () => { if (busy) return; busy = true; try { await act() } catch (e) { const s = line?.querySelector('span'); if (s) s.textContent = e.message } finally { busy = false } }); return b
}
function hide() { line?.remove(); line = null; high() }
const high = () => document.body.style.setProperty('--first-high', `${line?.offsetHeight ?? 0}px`)
addEventListener('resize', high)

const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }

export async function begin(name = '') {
    if (!(auto && globalThis.sendFirst?.pending) && !await fresh()) return null
    if (globalThis.sendFirst?.pending) { const a = await keep(), said = name || (auto ? '' : 'You'); if (a && said && a.name !== said) { (await import('./accounts.mjs')).rename(a.id, said); await (await import('./api.js')).rebind(); globalThis.sendBar?.(said) } await bringKept(); return a }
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

export async function keep({ quiet = false } = {}) {
    if (kept || !made) { if (globalThis.sendFirst) globalThis.sendFirst.pending = false; if (!quiet && kept) (await import('./keystore.js')).holdOn(); return (await import('./accounts.mjs')).current() }
    const OVER = {}, a = await navigator.locks.request(LOCK, async () => {
        const A = await import('./accounts.mjs')
        if (A.current() || kept) {
            kept = true; made = null; hide(); const a = A.current(); if (a) { await (await import('./api.js')).rebind(); (await import('./keystore.js')).reopen(); globalThis.sendBar?.(a.name) } return a
        }
        const now = made, [api, K, { inOneTab, endEmpty }] = await Promise.all([import('./api.js'), import('./keystore.js'), import('./identity-store.mjs')]), send = await api.loadApi(); let a = null
        try { if (!await inOneTab(async () => {
            a = A.start('never', { name: now.name, unnamed: !chosen }); try { localStorage.setItem(NEW, a.id) } catch { /* then it asks */ }
            await api.rebind(); K.reopen()
            const out = K.leaves(), key = await send.keys.importPrivateKey(await send.keys.privateKeyPem(now.pair.privateKey), { extractable: out })
            const signingKey = await crypto.subtle.importKey('pkcs8', await crypto.subtle.exportKey('pkcs8', now.signing.privateKey), P256, out, ['sign'])
            return Promise.race([K.over, K.myKeys.put({ fingerprint: key.fingerprint, privateKey: key.privateKey, publicText: now.publicText, created: new Date().toISOString(), backup: false, signingKey, signingPublic: now.signing.publicKey, name: now.name, card: b64(now.card) }, { quiet })])
        })) return OVER } catch (e) { if (a) await endEmpty(a.id); throw e }
        kept = true; made = null
        if (globalThis.sendFirst) Object.assign(globalThis.sendFirst, { pending: false, made: a.id })
        globalThis.sendBar?.(a.name); say('kept', a.name)
        return A.current()
    })
    return a === OVER ? (await import('./keystore.js')).never : a
}

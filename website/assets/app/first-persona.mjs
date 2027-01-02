/* first-persona.mjs (Issues__Send #843, #1064): a persona with a key of its own from the first page on.
 *
 * Dinis, 1 Jan 2027: always somebody. The persona is made and kept on the first page that is loaded and quiet, and is called "Persona FB27" until the person gives it a name (persona-keys.mjs). A line at the lower edge says so on each page,
 * until it is closed, and "Not here" deletes the persona. A browser that sends Do Not Track or Global Privacy Control is asked first, and then nothing is stored before the person acts: that is one of the two answers, changing the name,
 * sending something, copying or sharing the key, or "Keep it" on the page of the persona. With keys from before, the corner says so (oldHere). nav.js loads this.
 *
 * Nothing here is sent anywhere, and nothing is counted (#868). Nothing is deleted by itself: a page cannot know whether the key was given. keep() writes the persona as /login/ does. */

/** false: the line asks everybody first, and nothing is stored before the person acts. */
export const KEEP_AT_FIRST_VISIT = true
export const HERE_NOW = 'send.sgit.ai.first.here'          // the id of the persona that was kept by itself: the line goes on saying so, until it is closed
const asksLittle = (win = globalThis) => win.navigator.doNotTrack === '1' || win.doNotTrack === '1' || win.navigator.globalPrivacyControl === true
/** Not on Keys, whose page is drawn by then and says that there is no key yet; and not once the person has pressed something, which may be on its way without a persona. There, and where nothing can be kept, it stays in memory until the first act. */
const KEYS = /^(\/pt)?\/keys\/$/
const byItself = () => KEEP_AT_FIRST_VISIT && !asksLittle() && !KEYS.test(location.pathname) && !navigator.userActivation?.hasBeenActive && mayOffer()
export const DECLINED = 'send.sgit.ai.first.no', TEST = 'send.sgit.ai.first.test', CLOSED = 'send.sgit.ai.first.closed', LOCK = 'send.sgit.ai.first-persona', NEW = 'send.sgit.ai.first.new'          // NEW: the id of a persona whose key no page has read since it was kept, so nobody can have it (keystore.js writes " read" behind it, and takes it away)
const ACCOUNTS = 'send.sgit.ai.accts', HERE = 'send.sgit.ai.acct.here', TAB = 'send.sgit.ai.acct.tab', RING = 'send.sgit.ai.keyring.v1'
const NOT_HERE = /^\/(?:[a-z]{2}\/)?(?:login|open|secret)\//          // /login/ makes its own at once; /open/ and /secret/ read keys first (security)

/** Whether this page may offer a persona, from names alone: nothing is read but whether a few entries exist. The same test stands in nav.js. */
export function mayOffer(win = globalThis, { here = false } = {}) {          // here: /login/ asks for itself, where opening the page is the first act
    try {
        const { localStorage: L, sessionStorage: S, navigator: n, location: at, document: d } = win
        if (win.top !== win.self || (!here && NOT_HERE.test(at.pathname))) return false
        if ((win.sendNobody || /Lighthouse|bot|crawl|spider|slurp/i.test(n.userAgent)) && !L.getItem(TEST)) return false          // robots that read pages leave nothing, and our own checks say that they want nobody. An agent that drives a browser is somebody too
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

/** #843 "Welcome back": no persona, and keys, contacts or keys of vaults from before (cl-1.send.conductor). The corner then has a dot, its menu says so, and /login/ the rest (#1331). */
export async function oldHere(win = globalThis) {
    try {
        const { localStorage: L, sessionStorage: S } = win
        if (JSON.parse(L.getItem(ACCOUNTS) || '[]').length || L.getItem(HERE) || S.getItem(TAB)) return false
        let ring = []; try { ring = JSON.parse(L.getItem(RING))?.entries ?? [] } catch { /* none */ }
        return ring.some(e => e.kind !== 'send-transfer') || (await win.indexedDB.databases()).some(d => d.name === OLD) && await oldIsFull()          // a list of what was sent, alone, is not it
    } catch { return false }
}
function dot() { const bar = document.querySelector('a.nl.sign'); if (bar && !bar.hasAttribute('data-identity')) bar.setAttribute('data-back', '') }

let made = null, kept = false, auto = false, line = null          // auto: kept by itself, on this page or in another tab
/** The contacts that this browser kept before it had a persona (a friend's card, on this page or on an earlier visit: early, keystore.js) do not count as from before: they go in with the first key. */
let brought = []
const bringKept = async () => { try { brought = await (await import('./identity-store.mjs')).moveContactsIn() } catch { /* the old copy stays, and the persona keeps its own at the press */ } }
/** The names of the contacts that came into the persona with its first key, for the page that made it (security, #843). */
export const broughtIn = () => brought
const pt = () => /^pt/.test(document.documentElement.lang)          // the address of the page of the persona; the words are translated as on every page (lang/)
const SAYS = {
    en: { asks: 'You have a key of your own. Keep it in this browser?', keep: 'Keep my key', no: 'Not here', kept: n => `You are ${n}. A key was made for you. It stays only in this browser, and can be lost.`, change: 'Choose a name', copy: 'Keep a copy', gone: 'Deleted. No key is kept here.', make: 'Make a new one', close: 'Close' },
}

/** Makes the persona in memory and shows it. Gives the made persona's name, or null when this page offers none. */
export async function offer({ loadApi } = {}) {
    if (made) return made.name
    if (!mayOffer() || !await nothingBefore()) {
        if (!NOT_HERE.test(location.pathname) && document.querySelector('a.nl.sign:not([data-identity])')) { const name = await takeUp(); if (name !== null) return name }          // another tab kept one after this page was drawn
        if (!await still() && await oldHere()) dot(); return null
    }
    const [{ makeInMemory }, api] = await Promise.all([import('./persona-keys.mjs'), loadApi ? { loadApi } : import('./api.js')])
    made = await makeInMemory(await api.loadApi())
    if (!mayOffer()) return takeUp()          // another tab kept one while the keys were made
    await dressed(); if (!mayOffer()) return takeUp()
    const { name } = made; globalThis.sendFirst = { pending: true, keep, name: () => made?.name, card: () => made?.card, rename: another }
    if (byItself()) try {
        const a = await keep({ quiet: true }); auto = true; globalThis.sendFirst.pending = true          // pending: this page was drawn without a persona, so its first act still calls keep() and takes up the persona's place
        if (a?.unnamed) try { localStorage.setItem(HERE_NOW, a.id) } catch { /* then on this page only */ }
    } catch { /* no room: in memory, and the line asks */ }
    show(auto ? 'kept' : 'asks', auto ? (await import('./accounts.mjs')).current()?.name : name); document.dispatchEvent(new Event('send-first'))          // for a page that shows the key itself (your-key.mjs, #1063)
    addEventListener('storage', e => { if (!kept && (e.key === ACCOUNTS || e.key === HERE)) takeUp() })          // kept in another tab: that one is ours now
    return made?.name ?? name
}
/** Another tab kept its persona first: that one is ours too, and this page takes it up now, or at its first act (pending), so that nothing is sent beside it. Gives its name, or null. */
async function takeUp() {
    made = null; hide(); const a = await (async () => (await import('./accounts.mjs')).current())().catch(() => null); if (!a) { if (globalThis.sendFirst) globalThis.sendFirst.pending = false; return null }
    kept = auto = true; await (await import('./api.js')).rebind(); (await import('./keystore.js')).reopen()
    globalThis.sendFirst = { pending: true, keep, name: () => null, card: () => null, rename: another }; globalThis.sendBar?.(a.name); await still(); document.dispatchEvent(new Event('send-first')); return a.name
}
/** Kept by itself on an earlier page, or in another tab, and nobody has given it a name or closed the line: the line says so here too. */
async function still() {
    try { if (!localStorage.getItem(HERE_NOW)) return false } catch { return false }
    const a = (await import('./accounts.mjs')).current(); if (!a?.unnamed || a.id !== localStorage.getItem(HERE_NOW)) return false
    if (a.drive || a.storage.getItem((await import('./accounts.mjs')).SAVED_AT)) { localStorage.removeItem(HERE_NOW); return false }          // it is in Google Drive or in a file too, so the line would say something that is not true
    if (!NOT_HERE.test(location.pathname)) { await dressed(); show('kept', a.name) }
    return true
}

/** Another name, chosen on the page before anything is kept: on the card in memory too, so that the picture that is given is the card that is kept (#1063). */
let chosen = false
async function another(name) {
    const m = made, { fits } = await import('../secret/name-rule.mjs'), n = fits(name); if (!m || !n || n === m.name) return
    const { makeCard } = await import('../secret/key-card.mjs'), card = await makeCard({ encryptKey: m.pair.publicKey, signing: m.signing, name: n }); if (made !== m) return
    made = { ...m, name: n, card }; chosen = true
}
/** "Not here": the persona of this page goes, and that no is all that this browser keeps, until the person asks for a key. In memory it is dropped. Kept, with nothing in it but its key, it is deleted; with a question first when somebody may
 *  have the key: a page read it since it was kept, in any tab. With anything else in it, or a second key, the user area says what goes, and deletes it there. Gives true when nothing is left here. */
export async function leave() {
    const A = await import('./accounts.mjs'), a = A.current()
    if (a) {
        const S = await import('./identity-store.mjs'), more = a.drive || a.ends === 'tab' || A.names(localStorage, a.id).some(k => !k.endsWith('/' + A.LOOK)) || (await S.contactsIn(a.keys)).length || (await S.keysIn(a.keys)).length > 1 || await S.hasFiles(a.id)
        if (more) { location.assign((pt() ? '/pt' : '') + '/login/'); return false }
        if (!untouched(a.id) && !(await import('./ui.js')).sure('Delete this key from this browser? If you gave it to somebody, what they send you with it opens nowhere any more.')) return false
        A.end(a.id); globalThis.sendBar?.(null)
    }
    made = null; kept = auto = false; forget(); if (globalThis.sendFirst) globalThis.sendFirst.pending = false; try { localStorage.setItem(DECLINED, '1') } catch { /* then for this page */ } say('gone'); return true          // also when it was pressed elsewhere on the page
}
/** The person gave a name on this page: the line has nothing more to say. */
export function named() { try { localStorage.removeItem(HERE_NOW) } catch { /* no storage */ } hide() }
const untouched = id => { try { return localStorage.getItem(NEW) === id } catch { return false } }
/** The key is given to somebody, or read to be: from here on "Not here" asks first. */
export function used() { forget(); import('./keystore.js').then(K => K.holdOn(), () => {}) }          // and the browser is asked to hold on to it
/** The person took hold of the picture of the key: the browser's own menu can copy, save or share it, and tells no page. It counts as a page that read the key. */
export function seen() { try { const id = localStorage.getItem(NEW); if (id && !id.endsWith(' read')) localStorage.setItem(NEW, `${id} read`) } catch { forget() } import('./keystore.js').then(K => K.touched(), () => {}) }
const forget = () => { try { localStorage.removeItem(NEW) } catch { /* no storage */ } }
/** After a no, the person asks for a key: the no goes, and the empty list that the last persona left, which says that somebody was here. */
export function anew() { try { localStorage.removeItem(DECLINED); if (localStorage.getItem(ACCOUNTS) === '[]') localStorage.removeItem(ACCOUNTS) } catch { /* no storage */ } }

/** Its look comes with it, and nobody else waits for that (cl-1.send.design). */
const dressed = () => new Promise(ok => { document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/assets/first-line.css', onload: ok, onerror: ok })) })

function show(what, name = '') {
    if (line || !document.querySelector('nav.site') || what === 'asks' && document.getElementById('k-give')) return          // the home page shows the key itself, and asks there. Once a key is kept, this line says so there too: the key stands further down
    if (KEYS.test(location.pathname)) return          // that page says that no key is kept yet, and has the button: "ready" beside it reads as if there were one already (#210, 30 December 2026)
    try { if (what === 'asks' && sessionStorage.getItem(CLOSED)) return } catch { /* then it shows */ }
    if (what === 'asks' && document.getElementById('used-first')) return addEventListener('send-used-first', () => { if (made) show('asks') }, { once: true })          // one question at a time: first what things cost (usage/first.mjs). What is kept already is said at once, under that line (first-line.css)
    line = document.createElement('p'); line.id = 'first-line'; line.className = 'first-line'; line.setAttribute('role', 'status'); const used = document.getElementById('used-first'); if (used) used.before(line); else document.body.append(line)          // on a phone the two are one box under the bar, with one cross (first-line.css, usage/first.mjs)
    say(what, name)          // alone, at the lower edge of the window: below the bar it lay over the first words of the page
}

/** The line (words and look: cl-1.send.design, #1064). It asks, with two answers that look the same; then it says what is true: kept, with the name, or deleted, with the way back. The cross only takes the line away, in this tab. */
function say(what, name = '') {
    if (!line) return
    const w = SAYS.en, had = line.contains(document.activeElement), two = document.createElement('span'), words = document.createElement('span'), x = press('first-close', '✕', () => { const both = matchMedia('(max-width: 760px)').matches ? document.querySelector('#first-line + #used-first .link') : null; hide(); both?.click(); try { if (what === 'kept') localStorage.removeItem(HERE_NOW); sessionStorage.setItem(CLOSED, '1') } catch { /* then for this page */ } })          // a 1, and nothing of the persona
    const change = Object.assign(document.createElement('a'), { id: 'first-change', href: (pt() ? '/pt' : '') + '/login/?name', textContent: w.change }), copy = Object.assign(document.createElement('a'), { id: 'first-copy', href: (pt() ? '/pt' : '') + '/login/?copy', textContent: w.copy }), no = () => press('first-no', w.no, leave)
    x.className = 'link'; x.setAttribute('aria-label', w.close); two.className = 'first-acts'; words.textContent = what === 'kept' ? w.kept(name) : w[what]
    two.append(...what === 'asks' ? [press('first-keep', w.keep, keep), no()] : what === 'kept' ? [change, no()] : [press('first-new', w.make, async () => { anew(); if (!await offer()) return location.reload(); await keep() })])
    line.dataset.says = what; line.replaceChildren(words, ' ', ...what === 'kept' ? [copy, ' '] : [], two, ' ', x); high(); if (had) two.firstChild.focus()          // whoever pressed with the keyboard stays in the line
}
let busy = false          // one at a time; not `disabled`, which would take the keyboard out of the line
function press(id, text, act) {
    const b = Object.assign(document.createElement('button'), { type: 'button', id, textContent: text, className: 'do' })
    b.addEventListener('click', async () => { if (busy) return; busy = true; try { await act() } catch (e) { const s = line?.querySelector('span'); if (s) s.textContent = e.message } finally { busy = false } }); return b
}
function hide() { line?.remove(); line = null; high() }
/** How high the line stands now, for the one that lies above it (first-line.css). */
const high = () => document.body.style.setProperty('--first-high', `${line?.offsetHeight ?? 0}px`)
addEventListener('resize', high)

const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const P256 = { name: 'ECDSA', namedCurve: 'P-256' }

/**
 * #843 (c), cl-1.security.semgrep 30 Dec 2026: a first key made on any page (Keys, Ask for a secret, Write to each other, Open) starts the persona at that
 * press, with the name typed there, and the key is then made in it. Nothing is stored before the press, and nothing is left to finish on another page. The
 * persona that this page shows from memory is the one, when there is one: then it is kept with its key, and the page makes no second one.
 */
export async function begin(name = '') {
    if (!(auto && globalThis.sendFirst?.pending) && !await fresh()) return null          // things of Send from before (an access key, vaults, a list, keys, contacts): the persona would hide them, so the key is made as before and Welcome back offers to bring all in
    if (globalThis.sendFirst?.pending) { const a = await keep(), said = name || (auto ? '' : 'You'); if (a && said && a.name !== said) { (await import('./accounts.mjs')).rename(a.id, said); await (await import('./api.js')).rebind(); globalThis.sendBar?.(said) } await bringKept(); return a }          // the made-up name was in this page's memory only and nobody saw it: "You", as without it (#210)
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
export async function keep({ quiet = false } = {}) {          // quiet: at the first visit, where the browser is not asked to keep its storage for good: Firefox can put that question to the person
    if (kept || !made) { if (globalThis.sendFirst) globalThis.sendFirst.pending = false; if (!quiet && kept) (await import('./keystore.js')).holdOn(); return (await import('./accounts.mjs')).current() }          // kept without a press, and this is the first act
    const OVER = {}, a = await navigator.locks.request(LOCK, async () => {
        const A = await import('./accounts.mjs')
        if (A.current() || kept) {          // another tab was first: this page is in that persona from now on, and shows it
            kept = true; made = null; hide(); const a = A.current(); if (a) { await (await import('./api.js')).rebind(); (await import('./keystore.js')).reopen(); globalThis.sendBar?.(a.name) } return a
        }
        const now = made, [api, K, { inOneTab, endEmpty }] = await Promise.all([import('./api.js'), import('./keystore.js'), import('./identity-store.mjs')]), send = await api.loadApi(); let a = null
        try { if (!await inOneTab(async () => {          // all code is here before the persona is: no other tab sees it without its key and makes it another one (mykey.js firstKey)
            a = A.start('never', { name: now.name, unnamed: !chosen }); try { localStorage.setItem(NEW, a.id) } catch { /* then it asks */ }          // before the key is there: whoever reads it takes the note away (cl-2.security.semgrep)
            await api.rebind(); K.reopen()
            const out = K.leaves(), key = await send.keys.importPrivateKey(await send.keys.privateKeyPem(now.pair.privateKey), { extractable: out })
            const signingKey = await crypto.subtle.importKey('pkcs8', await crypto.subtle.exportKey('pkcs8', now.signing.privateKey), P256, out, ['sign'])
            return Promise.race([K.over, K.myKeys.put({ fingerprint: key.fingerprint, privateKey: key.privateKey, publicText: now.publicText, created: new Date().toISOString(), backup: false, signingKey, signingPublic: now.signing.publicKey, name: now.name, card: b64(now.card) }, { quiet })])
        })) return OVER } catch (e) { if (a) await endEmpty(a.id); throw e }          // no persona without its key, and none goes that holds one
        kept = true; made = null
        if (globalThis.sendFirst) Object.assign(globalThis.sendFirst, { pending: false, made: a.id })          // made: by this page, for google.js
        globalThis.sendBar?.(a.name); say('kept', a.name)          // now true
        return A.current()
    })
    return a === OVER ? (await import('./keystore.js')).never : a          // everything was removed here meanwhile: no answer, and no lock is held for it
}

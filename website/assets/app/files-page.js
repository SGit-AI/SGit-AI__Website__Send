/* files-page.js: /files/, "Your files" (Issues__Send #1119, step 1 of the plan of cl-2.send.design). One list of what was sent through a server and of what Send keeps in one's own Google Drive.
 * It reads and changes nothing: what one does with a file is on /sent/ and /drive/, and each line leads there. Our server is asked nothing. Google is asked only after a press, and the files that are
 * here already do not wait for it. When its answer comes while somebody reads further down, nothing moves: the new files come in with a press (cg-2.send.conductor, #1227).
 * Names are put in as text and never as markup. */
import { loadApi, settings } from './api.js'
import { $, h, button, status } from './ui.js'
import { icon } from './icons.mjs'
import { forKey, AT } from './sent-list.mjs'
import { lines, short, matching } from './files-list.mjs'

const MOST = 50, send = await loadApi(), cfg = settings(send), entries = () => cfg.ring.list({ kind: send.KEYRING_KINDS.TRANSFER })
const el = Object.fromEntries(['find', 'google', 'door', 'panel', 'words', 'places', 'says', 'count', 'list', 'end'].map(id => [id, $('#fs-' + id)]))
let drive = null, waiting = null, names = new Map(), open = null, place = 'all', most = MOST, turn = 0, G = null          // waiting: the files that Google gave, and that stand in no line yet

const ours = e => { try { return /(^|\.)sgit\.ai$/.test(new URL(e.endpoint).hostname) } catch { return false } }
const people = e => { const k = forKey(e); return k ? [names.get(k) ?? '', k].filter(Boolean) : [] }, all = (files = drive) => lines(entries(), { drive: files, people })
const day = t => new Date(t).toLocaleDateString('en-GB', { dateStyle: 'long' }), nameOf = l => l.name ?? `A file from ${day(l.when)}`
const where = l => l.place === 'drive' ? 'Google Drive' : ours(l.entry) ? 'Our server' : h('span', { translate: 'no' }, new URL(l.entry.endpoint).host)

function draw() {
    const every = all(), found = matching(every, { text: el.words.value, place }), n = every.length, in_ = p => every.filter(l => l.place === p).length
    el.find.hidden = n < 2; el.panel.classList.toggle('fs-none', n < 2)
    el.places.replaceChildren(...[['all', 'Everywhere', n], ['server', every.every(l => l.place === 'drive' || ours(l.entry)) ? 'Our server' : 'On a server', in_('server')], ['drive', drive ? 'Google Drive' : 'Google Drive, so far', in_('drive')]].map(([k, words, many]) =>
        h('button', { type: 'button', 'data-place': k, 'aria-pressed': String(k === place), onclick: () => { place = k; most = MOST; draw(); el.places.querySelector(`[data-place=${k}]`).focus() } }, h('span', {}, words), ' ', h('small', {}, String(many)))))
    el.count.textContent = !n ? '' : found.length < n ? `${found.length} of ${n} files` : n === 1 ? 'One file' : `${n} files, the newest first`
    el.list.replaceChildren(...found.slice(0, most).map(one)); el.end.replaceChildren(...!n ? nothing() : !found.length ? none() : found.length > most ? [button('Show 50 more', () => { const at = most; most += MOST; draw(); el.list.querySelectorAll('.fs-row')[at]?.focus() }, 'secondary', { id: 'fs-more' })] : [])
}
const nothing = () => [h('div', { class: 'fs-empty' }, h('h2', {}, 'Nothing here yet'), h('p', {}, 'What you send through our server or your Google Drive stands here afterwards.'), h('p', {}, h('a', { class: 'btn', href: '/' }, 'Make something')))]
const none = () => [h('div', { class: 'fs-empty' }, h('p', {}, h('b', {}, 'No file matches'), h('br'), 'A file that you sent inside a picture is on no list.'), h('p', {}, button('Show all files', () => { el.words.value = ''; place = 'all'; draw(); el.count.tabIndex = -1; el.count.focus() }, 'secondary', { id: 'fs-all' })))]
function one(l) {
    const on = open === l.id, who = l.people.find(p => !p.startsWith('sha256:'))
    return h('li', { 'data-id': l.id, 'data-state': l.state }, h('button', { type: 'button', class: 'fs-row', 'aria-expanded': String(on), onclick: () => { open = on ? null : l.id; draw(); el.list.querySelector(`[data-id="${CSS.escape(l.id)}"] .fs-row`)?.focus({ preventScroll: true }) } },
        icon(l.place === 'drive' ? 'drive' : 'file'), h('span', { class: 'fs-name' }, h('b', { translate: l.name === null ? null : 'no' }, nameOf(l)), h('small', {}, l.name === null ? '' : h('span', { translate: 'no' }, new Date(l.when).toLocaleDateString(document.documentElement.lang.startsWith('pt') ? 'pt-PT' : 'en-GB', { dateStyle: 'long' })), who ? [l.name === null ? '' : ' · ', h('span', {}, `For ${who}`)] : '')), h('span', { class: 'fs-state' }, h('span', {}, short(l)), h('small', {}, where(l)))),
        on && h('div', { class: 'fs-more' }, h('p', {}, l.says), l.at && h('p', { class: 'muted' }, `Sent on ${l.at}`), !who && l.people[0] ? h('p', { class: 'muted' }, `For ${l.people[0]}`) : '',
            h('p', {}, l.entry ? h('a', { href: '/sent/', onclick: () => { try { sessionStorage.setItem(AT, l.id) } catch { /* then the list begins at its top */ } } }, 'Share it again, check it or stop it') : h('a', { href: '/drive/' }, 'See it in What is in your Google Drive'))))
}

// --- Google, after a press ---------------------------------------------------------------------------------------
/** Somebody reads or has a line open: then nothing may move under the finger. */
const reading = () => open !== null || el.list.contains(document.activeElement) || el.list.childElementCount > 0 && el.list.getBoundingClientRect().top < 0
const more = files => all(files).length - all().length
function take() { drive = waiting; waiting = null; draw() }
async function look() {
    const mine = ++turn; el.google.hidden = true; el.door.hidden = true; status(el.says, 'Asking Google… The files below are here already.')
    try {
        const files = await (await import('./google-identity.mjs')).listAll(); if (mine !== turn) return; if (!G.isSignedIn()) return out()
        waiting = files; const n = more(files), said = n === 0 ? 'Your Google Drive has no other file of Send.' : n === 1 ? 'Your Google Drive has one file more.' : `Your Google Drive has ${n} files more.`
        if (n && reading()) { status(el.says, said, 'ok'); el.says.append(' ', button('Show them in the list', () => { const at = open; take(); status(el.says, said, 'ok'); (at && el.list.querySelector(`[data-id="${CSS.escape(at)}"] .fs-row`) || el.list.querySelector('.fs-row'))?.focus() }, 'secondary', { id: 'fs-take' })) } else { take(); status(el.says, said, 'ok') }
    } catch (e) { if (mine !== turn) return; if (!G.isSignedIn()) door(); status(el.says, e.message, 'error'); el.says.append(' ', h('span', {}, 'The files below are here all the same.'), ' ', button('Try again', ask, 'secondary', { id: 'fs-again' })) }
}
function door() { el.door.hidden = false; el.google.hidden = true }
async function ask() {
    el.google.disabled = true
    try {
        if (!G) { const [google, { googleButton }] = await Promise.all([import('./google.js'), import('./google-button.js')]); G = google; G.onChange(() => { if (!G.isSignedIn()) out() })
            el.door.append(h('p', {}, googleButton('Continue with Google', async () => { try { status(el.says, 'Signing in with Google…'); await G.signIn({ onClosed: () => status(el.says, 'The Google window looks closed. If you closed it, press the button again.') }); look() } catch (e) { if (e.why !== 'again') status(el.says, e.message, 'error') } }, { id: 'fs-sign-in' }))) }
        await G.ready; if (G.isSignedIn()) return look(); status(el.says, ''); door(); $('#fs-sign-in').focus()
    } finally { el.google.disabled = false }
}
/** Signed out, here or in another tab: what came from that Drive goes out of the page. */
function out() { turn++; drive = waiting = null; if (open?.startsWith('g.')) open = null; status(el.says, ''); el.door.hidden = true; el.google.hidden = false; draw() }

el.find.addEventListener('click', () => { const on = el.panel.hidden; el.panel.hidden = !on; el.find.setAttribute('aria-expanded', String(on)); el.find.textContent = on ? 'Close the search' : 'Find'; if (on) el.words.focus(); else { el.words.value = ''; place = 'all'; draw() } })
el.words.addEventListener('input', () => { most = MOST; draw() }); el.google.addEventListener('click', ask); el.google.hidden = false
addEventListener('storage', x => { if (!x.key || x.key === 'send.sgit.ai.keyring.v1') draw() })          // sent, stopped or forgotten in another tab
draw()
// The names of contacts, as on /sent/: only read when a file was locked for one of them.
if (entries().some(forKey)) import('./keystore.js').then(m => m.contacts.list()).then(list => { names = new Map(list.map(c => [c.fingerprint, c.name])); draw() }, () => {})

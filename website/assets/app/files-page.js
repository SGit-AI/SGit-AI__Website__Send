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

const at = e => { try { return new URL(e.endpoint) } catch { return null } }, ours = e => /(^|\.)sgit\.ai$/.test(at(e)?.hostname ?? '')          // an entry with no address that can be read takes no other file away (cl-2.send.qa, #1252)
const people = e => { const k = forKey(e); return k ? [names.get(k) ?? '', k].filter(Boolean) : [] }, all = (files = drive) => lines(entries(), { drive: files, people })
const day = t => new Date(t).toLocaleDateString('en-GB', { dateStyle: 'long' }), nameOf = l => l.name ?? `A file from ${day(l.when)}`
const where = l => l.place === 'drive' ? 'Google Drive' : ours(l.entry) ? 'Our server' : at(l.entry) ? h('span', { translate: 'no' }, at(l.entry).host) : 'On a server'

function draw(keep = null) {
    const every = all(), found = matching(every, { text: el.words.value, place }), n = every.length, in_ = p => every.filter(l => l.place === p).length
    // A late reply can push the expanded file past the last row of this batch.
    if (keep !== null) most = Math.max(most, found.findIndex(l => l.id === keep) + 1)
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
/** Changes the page, and what somebody reads stays where it is on the screen: the line with the keyboard, or the one that is open, or the first one in sight. The browser would do it too, but not every one does (files.css). */
function still(change) {
    if (!reading()) return change()
    const inside = el.list.contains(document.activeElement) && document.activeElement, sees = li => li && li.getBoundingClientRect().bottom > under() && li.getBoundingClientRect().top < innerHeight, rows = [...el.list.children]
    const li = [inside && inside.closest('li'), rows.find(r => r.dataset.id === open)].find(sees) ?? rows.find(sees); if (!li) return change()
    const { id } = li.dataset, y = li.getBoundingClientRect().top, link = inside && inside.matches('a'), was = inside && inside.closest('li').dataset.id, find = x => el.list.querySelector(`[data-id="${CSS.escape(x)}"]`)
    change(id); if (was) (find(was)?.querySelector(link ? '.fs-more a' : '.fs-row') ?? find(was)?.querySelector('.fs-row'))?.focus({ preventScroll: true }); const hold = () => { const now = find(id); if (now) scrollBy({ top: now.getBoundingClientRect().top - y, behavior: 'instant' }) }; hold(); queueMicrotask(hold); return id          // and again when the words are in the language of the page, which can take a line more
}
/** Where the page begins to be in sight: below the head of the site, and below the line that waits with a button. */
const under = () => Math.max(document.querySelector('.sg-header')?.getBoundingClientRect().bottom ?? 0, el.says.classList.contains('fs-waits') ? el.says.getBoundingClientRect().bottom : 0)
const more = files => all(files).length - all().length
const line = id => id && el.list.querySelector(`[data-id="${CSS.escape(id)}"] .fs-row`)
/** The new files come in. The line that is open stays on the list, also when they push it past the last one of the 50 (cg-2.send.conductor, #1259). */
function take(id = null) { el.says.classList.remove('fs-waits'); const keep = line(open) ? open : id; drive = waiting; waiting = null; draw(keep) }
async function look() {
    const mine = ++turn; still(() => { el.google.hidden = true; el.door.hidden = true; status(el.says, 'Asking Google… The files below are here already.') })
    try {
        const files = await (await import('./google-identity.mjs')).listAll(); if (mine !== turn) return; if (!G.isSignedIn()) return out()
        waiting = files; const n = more(files), said = n === 0 ? 'Your Google Drive has no other file of Send.' : n === 1 ? 'Your Google Drive has one file more.' : `Your Google Drive has ${n} files more.`
        if (n && reading()) still(() => { status(el.says, said, 'ok'); el.says.classList.add('fs-waits'); el.says.append(' ', button('Show them in the list', () => { const at = still(id => { take(id); status(el.says, said, 'ok') }), to = line(open); if (to) to.focus(); else (line(at) ?? el.list.querySelector('.fs-row'))?.focus({ preventScroll: !!at }) }, 'secondary', { id: 'fs-take' })) }); else { take(); status(el.says, said, 'ok') }
    } catch (e) { if (mine !== turn) return; if (!G.isSignedIn()) door(); still(() => { status(el.says, e.message, 'error'); el.says.append(' ', h('span', {}, 'The files below are here all the same.'), ' ', button('Try again', ask, 'secondary', { id: 'fs-again' })) }) }
}
function door() { el.door.hidden = false; el.google.hidden = true }
/** A word above the list, and the list stays where it is. */
const say = (...a) => still(() => status(el.says, ...a))
async function ask() {
    el.google.disabled = true
    try {
        if (!G) { const [google, { googleButton }] = await Promise.all([import('./google.js'), import('./google-button.js')]); G = google; G.onChange(() => { if (!G.isSignedIn()) out() })
            el.door.append(h('p', {}, googleButton('Continue with Google', async () => { try { say('Signing in with Google…'); await G.signIn({ onClosed: () => say('The Google window looks closed. If you closed it, press the button again.') }); look() } catch (e) { if (e.why !== 'again') say(e.message, 'error') } }, { id: 'fs-sign-in' }))) }
        await G.ready; if (G.isSignedIn()) return look(); say(''); door(); $('#fs-sign-in').focus()
    } finally { el.google.disabled = false }
}
/** Signed out, here or in another tab: what came from that Drive goes out of the page. */
function out() { turn++; el.says.classList.remove('fs-waits'); drive = waiting = null; if (open?.startsWith('g.')) open = null; status(el.says, ''); el.door.hidden = true; el.google.hidden = false; draw() }

el.find.addEventListener('click', () => { const on = el.panel.hidden; el.panel.hidden = !on; el.find.setAttribute('aria-expanded', String(on)); el.find.textContent = on ? 'Close the search' : 'Find'; if (on) el.words.focus(); else { el.words.value = ''; place = 'all'; draw() } })
el.words.addEventListener('input', () => { most = MOST; draw() }); el.google.addEventListener('click', ask); el.google.hidden = false
addEventListener('storage', x => { if (!x.key || x.key.endsWith('send.sgit.ai.keyring.v1')) still((id = null) => draw(id)) })          // sent, stopped or forgotten in another tab. A persona has its own name before this one
el.list.addEventListener('focusin', ({ target }) => { const over = target.matches(':focus-visible') ? under() + 6 - target.getBoundingClientRect().top : 0; if (over > 0) scrollBy({ top: -over, behavior: 'instant' }) })          // by keyboard, no line stands under the head (cg-2.send.conductor, #1257)
draw()
// The names of contacts, as on /sent/: only read when a file was locked for one of them.
if (entries().some(forKey)) import('./keystore.js').then(m => m.contacts.list()).then(list => { names = new Map(list.map(c => [c.fingerprint, c.name])); draw() }, () => {})

/* login.js: /login/, the first screen of Your Send (Issues__Send #507, part of #485). Two ways in, side by side: just this browser (one
 * press, nothing asked for) and with Google (not ready yet). Somebody who is in already sees their own area. The look is the plainest
 * one, for #491 to dress later; the words and their order come from the drawing of /me/.
 *
 * Nothing leaves the browser on this page. The list of what was sent is read from this browser's keyring as it is. Send keeps no list
 * of accounts. */
import './account-end.js'          // first: an account of this browser whose day is over ends before anything is read (#507)
import { h, button, status, saveAs } from './ui.js'
import { browserPlace } from './places.mjs'
import { make, load, keep, endedBefore } from './account.mjs'
import { rows } from './sent-list.mjs'

document.head.append(h('link', { rel: 'stylesheet', href: '/assets/login.css' }))
const box = document.getElementById('login'), prog = document.getElementById('progress')
const place = browserPlace()
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const time = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const ENDS = { tab: 'When I close this tab', day: 'After one day', never: 'When I remove it' }

/** The files that this browser sent, as /sent/ shows them. Read straight from the keyring of this browser: no API, no server. */
function sent() {
    try { return rows((JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')) ?? { entries: [] }).entries.filter(e => e.kind === 'send-transfer')) } catch { return [] }
}

const ENDS_NOW = { day: ENDS.day, never: ENDS.never }          // "When I close this tab" waits until closing it really takes everything away (step 2)

function ways(said = '') {
    const choice = h('fieldset', {}, h('legend', {}, 'It ends'), Object.entries(ENDS_NOW).map(([value, words]) =>
        h('label', {}, h('input', { type: 'radio', name: 'ends', value, checked: value === 'day' }), words)))
    box.replaceChildren(
        said && h('p', { class: 'sg-warn', id: 'ended' }, said) || '',
        h('div', { class: 'login-ways' },
            h('section', { 'aria-labelledby': 'way-browser' }, h('h2', { id: 'way-browser' }, 'Just this browser'),
                h('p', {}, 'Nothing to sign in to. One press, and this browser keeps your account. It is not on your other devices.'),
                h('p', { class: 'muted' }, 'Good for a try, or for one task.'), choice,
                button('Start in this browser', start, '', { id: 'start' })),
            h('section', { 'aria-labelledby': 'way-google' }, h('h2', { id: 'way-google' }, 'With your Google account'),
                h('p', {}, 'Your Send is kept, encrypted, in a hidden folder of your own Google Drive. Google keeps it, and cannot read it. It is on every device where you sign in.'),
                h('p', { class: 'muted' }, 'Good for every day.'),
                button('Not ready yet', () => {}, 'secondary', { id: 'google', disabled: true }),
                h('p', { class: 'muted', id: 'google-says' }, 'It comes next. When it is ready, one press moves an account of this browser there, and nothing is lost.'))),
        h('p', { class: 'muted', id: 'no-list' }, 'We keep no list of accounts. Nobody at Send can see that you have one, or bring it back.'))
}

const many = (n, one, more) => n === 1 ? one : `${n} ${more}`
/** What this browser keeps of Send already, in words: '' when nothing. */
async function before() {
    const files = sent().length, { contacts, keys } = await people()
    return [files && many(files, 'one file that you sent', 'files that you sent'), contacts && many(contacts, 'one contact', 'contacts'), keys && (keys === 1 ? 'your key' : `${keys} keys of yours`)].filter(Boolean).join(', ')
}

async function start() {
    const ends = box.querySelector('input[name=ends]:checked')?.value ?? 'day', there = await before()
    if (!there) return begin(ends)
    box.replaceChildren(h('div', { class: 'login-area' }, h('h2', { id: 'bring', tabindex: '-1' }, 'Bring in what this browser has?'),
        h('p', {}, `This browser keeps things of Send already: ${there}.`),
        h('p', {}, 'An account here takes them in: they become part of it, and they go when it ends.'),
        h('p', { class: 'row-actions' }, button('Bring them in, and start', () => begin(ends), '', { id: 'bring-in' }), button('Not now', () => ways(), 'secondary', { id: 'not-now' }))))
    box.querySelector('#bring').focus()
}

async function begin(ends) {
    const b = box.querySelector('#start, #bring-in'); if (b) b.disabled = true
    try { await keep(make({ ends }), { place }); await area({ fresh: true }) } catch (e) { if (b) b.disabled = false; status(prog, e.message, 'error') }
}

/** The contacts and own keys of this browser, counted. Read only when there is an account. */
async function people() {
    try { const { contacts, myKeys } = await import('./keystore.js'); return { contacts: (await contacts.list()).length, keys: (await myKeys.list()).length } } catch { return { contacts: 0, keys: 0 } }
}

/** The area: what one has first (files, secrets, people, keys), how long it stays in one line with more behind it, and ending it last. */
async function area({ fresh = false, said = '' } = {}) {
    const { account } = await load({ place })
    if (!account) return ways()
    const files = sent(), last = files.slice(0, 3), lasting = account.ends === 'tab' ? null : await place.lasting(), { contacts, keys } = await people()
    const until = account.ends === 'tab' ? 'until you close this tab' : account.ends === 'day' ? `until ${day(account.until)}, ${time(account.until)}` : 'until you remove it'
    const more = h('details', { id: 'stays' }, h('summary', {}, 'More about how long it stays'),
        account.ends === 'tab' ? h('p', {}, 'Only in this tab. Another tab does not see it.')
            : [h('p', { id: 'kept' }, lasting.persisted ? 'This browser has promised to keep it, unless you clear it yourself.' : 'This browser may clear it by itself when it runs short of space.'),
                !lasting.persisted && button('Ask this browser to keep it', async ev => { ev.target.disabled = true; const yes = await place.persist(); await area({ said: yes ? 'This browser said yes: it keeps your account until you clear it.' : 'This browser said no, or did not answer. It decides by itself, often by how much this site is used.' }); box.querySelector('#stays').open = true }, 'secondary', { id: 'persist' }) || '',
                h('p', {}, 'When you clear this browser’s history and site data, your account goes, and so does the list of what you sent.'),
                h('p', { id: 'safari' }, 'In Safari: if you use Safari for seven days without pressing anything on this site, Safari removes what it keeps here. Added to the Home Screen, it counts its own days.')])
    box.replaceChildren(h('div', { class: 'login-area' },
        h('h2', { id: 'mine', tabindex: '-1' }, fresh ? 'Your account is ready' : 'Your Send'),
        h('p', { id: 'line' }, `In this browser, ${until}. Made on ${day(account.made)}.`), more,
        fresh && h('section', { 'aria-labelledby': 'h-now', id: 'now' }, h('h3', { id: 'h-now' }, 'What you can do now'),
            h('p', {}, h('a', { class: 'btn', href: '/send/', id: 'send-first' }, 'Send a file')),
            h('ul', {}, h('li', {}, h('a', { href: '/secret/' }, 'Share a secret'), ': a password or a note, that only the person you give it to can read'),
                h('li', {}, h('a', { href: '/keys/' }, 'Your key'), ': so that somebody can send you something that only you can open'))) || '',
        h('section', { 'aria-labelledby': 'h-sent' }, h('h3', { id: 'h-sent' }, 'Files'),
            files.length ? [h('p', {}, files.length === 1 ? 'One file sent from this browser.' : `${files.length} files sent from this browser. The newest:`), h('ul', { id: 'last' }, last.map(r => h('li', {}, `${r.name}, ${r.word.toLowerCase()}`))), h('p', {}, h('a', { href: '/sent/' }, 'See them all, stop one, or send one again'))]
                : [h('p', {}, 'Nothing sent yet.'), !fresh && h('p', {}, h('a', { class: 'btn', href: '/send/' }, 'Send a file')) || '']),
        h('section', { 'aria-labelledby': 'h-secrets' }, h('h3', { id: 'h-secrets' }, 'Secrets'), h('p', {}, 'Keeping a secret here comes next. Today a secret that you share is kept nowhere.')),
        h('section', { 'aria-labelledby': 'h-people' }, h('h3', { id: 'h-people' }, 'People'), h('p', {}, contacts === 0 ? 'No contacts yet. ' : contacts === 1 ? 'One contact. ' : `${contacts} contacts. `, h('a', { href: '/contacts/' }, 'Contacts'))),
        h('section', { 'aria-labelledby': 'h-keys' }, h('h3', { id: 'h-keys' }, 'Keys'), h('p', {}, keys === 0 ? 'No key of yours in this browser yet. ' : keys === 1 ? 'Your key is in this browser. ' : `${keys} keys of yours are in this browser. `, h('a', { href: '/keys/' }, 'Keys'))),
        h('section', { 'aria-labelledby': 'h-more' }, h('h3', { id: 'h-more' }, 'On your other devices'),
            h('p', {}, 'Keep this account in your Google Drive, and it is on every device where you sign in. Not ready yet.'),
            button('Keep this account in my Google Drive', () => {}, 'secondary', { id: 'to-google', disabled: true })),
        h('section', { 'aria-labelledby': 'h-end' }, h('h3', { id: 'h-end' }, 'End it'),
            h('p', {}, 'Everything that Send keeps in this browser goes with it. You can take it with you first.'),
            button('End my account', ending, 'danger', { id: 'remove' })),
        h('p', { class: 'muted' }, 'We keep no list of accounts. Nobody at Send can see that you have one, or bring it back.')))
    if (fresh) { status(prog, 'Your account is ready, in this browser.', 'ok'); box.querySelector('#mine').focus() }
    else if (said) { status(prog, said, 'ok') }
}

/** Ending: what goes, what it cannot do, taking it with you first, and then everything of this address goes (device.js). */
function ending() {
    box.replaceChildren(h('div', { class: 'login-area' }, h('h2', { id: 'end', tabindex: '-1' }, 'End your account'),
        h('p', {}, 'Everything that Send keeps in this browser goes: the list of what you sent and the keys to open those files, your contacts, and your key.'),
        h('p', {}, 'What it cannot do: the files themselves still open for whoever has their picture, until they end. To stop one for everybody, do it first in What you sent.'),
        h('p', { class: 'row-actions' }, button('Take it with you', take, 'secondary', { id: 'take' }), button('End it now', endNow, 'danger', { id: 'end-now' }), button('Keep my account', () => area(), 'secondary', { id: 'keep' })),
        h('p', { class: 'muted', id: 'take-says' }, 'Take it with you saves one file: what you sent and its keys, and your contacts. Keep it to yourself: it opens what you sent. Your own key cannot be taken out of this browser: it goes with the account.')))
    box.querySelector('#end').focus()
}

async function take() {
    let ring = { entries: [] }; try { ring = JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')) ?? ring } catch { /* nothing */ }
    let contacts = []; try { contacts = JSON.parse(await (await import('./people.js')).exportContacts()).contacts } catch { /* none */ }
    const { account } = await load({ place }), file = { kind: 'send.sgit.ai/account', version: 1, note: 'Everything of an account of just this browser, taken with you. It opens what you sent: keep it to yourself.', made: account?.made ?? null, taken: new Date().toISOString(), entries: ring.entries ?? [], contacts }
    saveAs(new TextEncoder().encode(JSON.stringify(file, null, 2) + '\n'), `send.sgit.ai-account-${new Date().toISOString().slice(0, 10)}.json`, 'application/json')
    status(prog, 'Saved. Now you can end it.', 'ok')
}

async function endNow() {
    box.querySelector('#end-now').disabled = true
    const rest = await (await import('./device.js')).removeAll()
    ways(); box.querySelector('#start')?.focus()
    status(prog, rest.length ? `Ended, but this browser still keeps: ${rest.join(', ')}. Close the other tabs of Send, and try once more on Keys.` : 'Ended. Send keeps nothing in this browser now.', rest.length ? 'error' : 'ok')
}

const gone = endedBefore()
/** A visit makes no store: the place is only opened when it is there already, or when the browser cannot say (Firefox before 126). */
const there = sessionStorage.getItem('send.sgit.ai.account.tab') || await (indexedDB.databases?.().then(l => l.some(d => d.name === 'send.sgit.ai.places'), () => true) ?? true)
const { account, ended } = there ? await load({ place }).catch(e => { status(prog, e.message, 'error'); return {} }) : {}
if (ended) await (await import('./device.js')).removeAll()
const when = gone ?? ended?.until
if (account) await area()
else ways(when ? `Your account of this browser ended on ${day(when)}, as you chose. Everything of it is gone from this browser.` : '')

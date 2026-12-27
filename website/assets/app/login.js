/* login.js: /login/, the first screen of Your Send (Issues__Send #507, part of #485). Two ways in, side by side: just this browser (one
 * press, nothing asked for) and with Google (not ready yet). Somebody who is in already sees their own area. The look is the plainest
 * one, for #491 to dress later; the words and their order come from the drawing of /me/.
 *
 * Nothing leaves the browser on this page. An account keeps its things under its own names (accounts.mjs); what this browser kept before
 * accounts stays where it is until the person brings it in. Send keeps no list of accounts. */
import { h, button, status, saveAs, sure } from './ui.js'
import { browserPlace } from './places.mjs'
import { current, start as startAccount, end, endedBefore, sweptBefore, bringIn, RING, list, use, leave, rename, setDrive, REMOVED } from './accounts.mjs'
import { rows } from './sent-list.mjs'

document.head.append(h('link', { rel: 'stylesheet', href: '/assets/login.css' }))
const box = document.getElementById('login'), prog = document.getElementById('progress')
const place = browserPlace()
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const time = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/** The files that this browser sent, as /sent/ shows them. Read straight from the keyring of this browser: no API, no server. */
function sent(from = current()?.storage ?? localStorage) {
    try { return rows((JSON.parse(from.getItem(RING)) ?? { entries: [] }).entries.filter(e => e.kind === 'send-transfer')) } catch { return [] }
}

const ENDS = { never: 'When I remove it', day: 'After one day', tab: 'When I close this tab' }
function ways(said = '') {
    const choice = h('fieldset', {}, h('legend', {}, 'It ends'), Object.entries(ENDS).map(([value, words]) =>
        h('label', {}, h('input', { type: 'radio', name: 'ends', value, checked: value === 'never' }), words)))
    const kept = list().filter(a => a.ends !== 'tab')
    box.replaceChildren(
        said && h('p', { class: 'sg-warn', id: 'ended' }, said) || '',
        kept.length ? h('section', { id: 'identities', 'aria-labelledby': 'h-ids' }, h('h2', { id: 'h-ids' }, 'Identities in this browser'),
            h('ul', {}, kept.map(a => h('li', {}, h('strong', {}, a.name || 'Without a name'), ` made on ${day(a.made)} `, button('Use this one', () => { use(a.id); location.reload() }, 'secondary', { 'data-use': a.id })))), button('New identity', start, '', { id: 'new-identity' })) : '',
        h('div', { class: 'login-ways' },
            h('section', { 'aria-labelledby': 'way-browser' }, h('h2', { id: 'way-browser' }, 'Just this browser'),
                h('p', {}, 'Nothing to sign in to. One press, and this browser keeps your identity. It is not on your other devices.'),
                choice, h('p', { id: 'leaves-says' }, LEAVES), h('p', { class: 'muted', id: 'ends-says' }, 'After a day or with the tab, only what was made in the identity goes. What this browser kept before stays as it is. The key of a closed tab goes after 14 days: to delete it at once, sign out.'),
                button('Start in this browser', start, '', { id: 'start' }), wrong()),
            h('section', { 'aria-labelledby': 'way-google' }, h('h2', { id: 'way-google' }, 'With your Google account'),
                h('p', {}, 'An identity kept in your own Google Drive, on every device where you sign in.'),
                h('p', { class: 'muted' }, 'Good for every day.'),
                button('Not ready yet', () => {}, 'secondary', { id: 'google', disabled: true }),
                h('p', { class: 'muted', id: 'google-says' }, 'It comes next.'), h('ul', { id: 'drive-files' }))),
        h('section', { id: 'from-file', 'aria-labelledby': 'h-from-file' }, h('h2', { id: 'h-from-file' }, 'From a file'),
            h('p', {}, 'The file of an identity, saved with Take it with you, here or in another browser. It comes in as a new identity of this browser.'),
            h('p', {}, h('label', { for: 'from-file-input' }, 'Choose the file'), ' ', h('input', { type: 'file', id: 'from-file-input', accept: '.txt,.json,text/plain,application/json', onchange: e => fromFile(e.target) })),
            h('p', { class: 'progress', role: 'status', id: 'from-file-says' })),
        h('p', { class: 'muted', id: 'no-list' }, 'We keep no list of identities. Nobody at Send can see that you have one, or bring it back.'),
        h('p', { class: 'muted', id: 'key-line' }, h('a', { href: '/settings/' }, 'I have an access key'), ': it is for our server, and it stays in Settings.'))
    driveOn().then(on => { if (!on) return; const go = box.querySelector('#google'); if (!go) return
        go.replaceWith(button('Bring in my identity from Google Drive', fromDrive, 'secondary', { id: 'from-drive' })); const says = box.querySelector('#google-says'); says.className = 'progress'; says.setAttribute('role', 'status'); says.textContent = ''
        says.before(h('p', { class: 'muted', id: 'drive-risk' }, DRIVE_RISK)) }).catch(() => {})
}

/** What this browser kept before accounts, outside of any account: the list of what was sent, and the contacts (read without opening a store
 * that is not there). Its own key from before is not brought in: in an account a key is kept sealed, and that comes next (security). */
async function before() {
    let all = []; try { all = JSON.parse(localStorage.getItem(RING))?.entries ?? [] } catch { /* none */ }
    return { files: all.filter(e => e.kind === 'send-transfer').length, other: all.filter(e => e.kind !== 'send-transfer').length, contacts: (await contactsIn(OLD)).length }
}
/** Security's words where an identity is made and on Keys (#605): the same as LEAVES and CODE in mykey.js, which this page does not load. */
const LEAVES = 'Your key is kept in this browser in a form that can be copied out, so that your identity can move to another browser as a file. Whoever has such a file is you: they can read what was sent to you and sign as you.', CODE = 'Code that attacks this site, or a bad browser extension, could act as you, and copy your key.'
/** The risks, where an identity is made (PRINCIPLES.md 9, security's table): the first four and the copied key, short, behind one summary. */
const wrong = () => h('details', { id: 'what-can-go-wrong' }, h('summary', {}, 'What can go wrong'), h('ul', {},
    h('li', {}, CODE), h('li', {}, 'Signing out keeps your identity in this browser, so delete it if others use this browser.'), h('li', {}, 'Kept in your Google Drive, when that comes, Google can read it.'),
    h('li', {}, 'Clearing this browser loses it, for good.'), h('li', {}, 'If this key is ever copied, nothing can switch it off: tell your contacts, and make a new identity.')))
/** The stores of keystore.js, read here without it (it belongs to the pages that load the API), and never made by a look. */
const OLD = 'send.sgit.ai.keys', STORES = ['mine', 'contacts']
const ask = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })
async function db(name, make = false) {
    if (!make && !(await indexedDB.databases?.().then(l => l.some(d => d.name === name), () => true) ?? true)) return null
    return new Promise(ok => { const r = indexedDB.open(name, 2); r.onupgradeneeded = () => { if (!make) return r.transaction.abort(); for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'fingerprint' }) }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result) }; r.onerror = () => ok(null) })
}
async function keysIn(name) { const d = name && await db(name); if (!d) return []; try { return d.objectStoreNames.contains('mine') ? await ask(d.transaction('mine').objectStore('mine').getAll()) : [] } finally { d.close() } }
async function contactsIn(name) { const d = name && await db(name); if (!d) return []; try { return d.objectStoreNames.contains('contacts') ? await ask(d.transaction('contacts').objectStore('contacts').getAll()) : [] } finally { d.close() } }
/** Moves the contacts from before into the account: put there, read back, then removed from the old store. Marked, so that a move cut off
 * is finished the next time this page opens. */
const MOVING = 'send.sgit.ai.acct.moving-contacts'
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error) })
async function moveContacts() {
    const list = await contactsIn(OLD), to = current()?.keys
    if (list.length && to) { const d = await db(to, true); try { const t = d.transaction('contacts', 'readwrite'); for (const c of list) t.objectStore('contacts').put(c); await done(t) } finally { d.close() } }
    const have = new Set((await contactsIn(to)).map(c => c.fingerprint)); if (list.some(c => !have.has(c.fingerprint))) throw new Error('The contacts could not be read back.')
    const old = await db(OLD); if (old) try { const t = old.transaction('contacts', 'readwrite'); for (const c of list) t.objectStore('contacts').delete(c.fingerprint); await done(t) } finally { old.close() }
    localStorage.removeItem(MOVING)
}

async function start() { return begin(box.querySelector('input[name=ends]:checked')?.value ?? 'never') }

async function begin(ends) {
    const b = box.querySelector('#start'); if (b) b.disabled = true
    try {
        const old = ends === 'never' ? await before() : { files: 0, other: 0, contacts: 0 }
        const name = (await import('./swap.js')).madeUpName(); startAccount(ends, { name })
        { const [{ loadApi }, { firstKey }] = await Promise.all([import('./api.js'), import('./mykey.js')]); await firstKey(await loadApi()) }          // the first key at once, nothing to write down (#605); a tab's too, which lasts as long as the tab (security round 235)
        if (!old.files && !old.other && !old.contacts) return area({ fresh: true })
        const what = [old.files && (old.files === 1 ? 'one file that you sent' : `${old.files} files that you sent`), old.other && (old.other === 1 ? 'one key of a vault or a server' : `${old.other} keys of vaults or servers`), old.contacts && (old.contacts === 1 ? 'one contact' : `${old.contacts} contacts`)].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1')
        box.replaceChildren(h('div', { class: 'login-area' }, h('h2', { id: 'bring', tabindex: '-1' }, 'Bring in what this browser has?'),
            h('p', {}, `This browser keeps ${what} from before your identity.`),
            h('p', {}, 'Bring them in, and they move into your identity: they go when you remove it. Or leave them where they are, outside of it.'),
            h('p', { class: 'muted' }, 'Your key from before is not brought in yet.'),
            h('p', { class: 'row-actions' }, button('Bring them in', bring, '', { id: 'bring-in' }), button('Leave them where they are', () => area({ fresh: true }), 'secondary', { id: 'leave' }))))
        box.querySelector('#bring').focus()
    } catch (e) { if (b) b.disabled = false; status(prog, e.message, 'error') }
}

async function bring() {
    const a = current(); box.querySelector('#bring-in').disabled = true
    try { bringIn(a.id); localStorage.setItem(MOVING, a.id); await moveContacts(); await area({ fresh: true, said: 'Brought in: they are part of your identity now.' }) } catch (e) { status(prog, e.message, 'error') }
}

/** The contacts and own keys of this browser, counted. Read only when there is an account. */
async function people() { return { contacts: (await contactsIn(current()?.keys).catch(() => [])).length, keys: 0 } }          // a tab account keeps its contacts in each page's memory

/** The area: what one has first (files, secrets, people, keys), how long it stays in one line with more behind it, and ending it last. */
const bar = name => { const a = document.querySelector('a.nl.sign'), area = document.documentElement.lang === 'pt' ? 'Conta' : 'User area'; if (!a) return; a.replaceChildren(name ? h('span', {}, h('i', {}, area + ': '), name) : area); a.toggleAttribute('data-identity', !!name); if (name) a.setAttribute('aria-label', `${area}: ${name}`); else a.removeAttribute('aria-label') }          // the bar names the identity at once, as nav.js does on every page (#605)
async function area({ fresh = false, said = '' } = {}) {
    const account = current()
    if (!account) { bar(''); return ways() }
    bar(account.name)
    const files = sent(), last = files.slice(0, 3), lasting = account.ends === 'tab' ? null : await place.lasting(), { contacts, keys } = await people(), drive = await drivePart(account)
    const until = account.ends === 'tab' ? 'until you close this tab' : account.ends === 'day' ? `until ${day(account.until)}, ${time(account.until)}` : 'until you remove it'
    const more = h('details', { id: 'stays' }, h('summary', {}, 'More about how long it stays'),
        account.ends === 'tab' ? h('p', {}, 'Only in this tab, across its pages. Another tab does not see it. After you close the tab, it stays in this browser for 14 days, because a reopened tab can bring it back, and goes when this site is opened here after that. To delete it now, sign out. A copy of this tab is the same identity.')
            : [account.ends === 'day' && h('p', { id: 'day-end' }, 'After the day it is removed at your next visit to Send, before anything is shown. Until then it stays on this device, unseen.') || '',
                h('p', { id: 'kept' }, lasting.persisted ? 'This browser has promised to keep it, unless you clear it yourself.' : 'This browser may clear it by itself when it runs short of space.'),
                !lasting.persisted && button('Ask this browser to keep it', async ev => { ev.target.disabled = true; const yes = await place.persist(); await area({ said: yes ? 'This browser said yes: it keeps your account until you clear it.' : 'This browser said no, or did not answer. It decides by itself, often by how much this site is used.' }); box.querySelector('#stays').open = true }, 'secondary', { id: 'persist' }) || '',
                h('p', {}, 'When you clear this browser’s history and site data, your identity goes, and so does the list of what you sent.'),
                h('p', { id: 'safari' }, 'In Safari: if you use Safari for seven days without pressing anything on this site, Safari removes what it keeps here. Added to the Home Screen, it counts its own days.')])
    box.replaceChildren(h('div', { class: 'login-area' },
        h('h2', { id: 'mine', tabindex: '-1' }, account.name || 'Your identity'),
        h('p', { class: 'row-actions', id: 'who-actions' }, nameField(account), button('Sign out', () => { leave(account.id); location.reload() }, 'secondary', { id: 'sign-out' }), button('Delete this identity', ending, 'danger', { id: 'remove-top' })),
        h('p', { class: 'muted', id: 'sign-out-says' }, account.ends === 'tab' ? 'Signing out ends this tab\'s identity and its key, for good.' : 'Signing out keeps this identity in this browser: anyone who uses this browser can choose it again. To remove it, use Delete this identity.'),
        h('p', { id: 'line' }, `In this browser, ${until}. Made on ${day(account.made)}.`), more,
        fresh && h('section', { 'aria-labelledby': 'h-now', id: 'now' }, h('h3', { id: 'h-now' }, 'What you can do now'),
            h('p', {}, h('a', { class: 'btn', href: '/send/', id: 'send-first' }, 'Send a file')),
            h('ul', {}, h('li', {}, h('a', { href: '/secret/' }, 'Share a secret'), ': a password or a note, that only the person you give it to can read'))) || '',
        h('section', { 'aria-labelledby': 'h-sent' }, h('h3', { id: 'h-sent' }, 'Files'),
            files.length ? [h('p', {}, files.length === 1 ? 'One file sent from this browser.' : `${files.length} files sent from this browser. The newest:`), h('ul', { id: 'last' }, last.map(r => h('li', {}, `${r.name}, ${r.word.toLowerCase()}`))), h('p', {}, h('a', { href: '/sent/' }, 'See them all, stop one, or send one again'))]
                : [h('p', {}, 'Nothing sent yet.'), !fresh && h('p', {}, h('a', { class: 'btn', href: '/send/' }, 'Send a file')) || '']),
        h('section', { 'aria-labelledby': 'h-secrets' }, h('h3', { id: 'h-secrets' }, 'Secrets'), h('p', {}, 'Keeping a secret here comes next. Today a secret that you share is kept nowhere.')),
        h('section', { 'aria-labelledby': 'h-people' }, h('h3', { id: 'h-people' }, 'People'), h('p', {}, contacts === 0 ? 'No contacts yet. ' : contacts === 1 ? 'One contact. ' : `${contacts} contacts. `, h('a', { href: '/contacts/' }, 'Contacts'))),
        h('section', { 'aria-labelledby': 'h-keys' }, h('h3', { id: 'h-keys' }, 'Keys'), h('p', {}, LEAVES, ' ', CODE, ' Clearing this browser, or closing a private window, loses this key and everything that was encrypted for it, for good. Nobody can bring it back, not us either. ', h('a', { href: '/keys/' }, 'Keys')),
            [h('p', { class: 'row-actions' }, button('Take it with you', take, 'secondary', { id: 'take-file' })), h('p', { class: 'muted', id: 'take-file-says' }, 'This file is not encrypted. Whoever has it is you, with your contacts and any access keys kept here. Keep it like a house key, and delete it when the move is done.'), h('p', { class: 'progress', role: 'status', id: 'take-file-status' })]),
        drive || h('section', { 'aria-labelledby': 'h-more' }, h('h3', { id: 'h-more' }, 'On your other devices'),
            h('p', {}, 'Keep this identity in your Google Drive, on every device where you sign in. Not ready yet.'),
            button('Keep this identity in my Google Drive', () => {}, 'secondary', { id: 'to-google', disabled: true })),
        h('section', { 'aria-labelledby': 'h-end' }, h('h3', { id: 'h-end' }, 'End it'),
            h('p', {}, 'What is in your identity goes with it. What this browser kept before your identity, if you left it out, stays. You can take it with you first.'),
            button('Delete this identity', ending, 'danger', { id: 'remove' })),
        h('p', { class: 'muted' }, 'We keep no list of identities. Nobody at Send can see that you have one, or bring it back.')))
    if (fresh) { status(prog, said || 'Your identity is ready, in this browser.', 'ok'); box.querySelector('#mine').focus() }
    else if (said) { status(prog, said, 'ok') }
}

/** The name of the identity, changed in place (#605). */
function nameField(account) {
    const field = h('input', { type: 'text', id: 'identity-name', value: account.name || '', maxlength: '40', autocomplete: 'off', 'aria-label': 'The name of this identity' })
    const save = button('Save the name', () => { try { rename(account.id, field.value); area({ said: 'The name is changed. New cards say the new name; contacts keep the name that they gave you.' }) } catch (e) { status(prog, e.message, 'error') } }, 'secondary', { id: 'save-name' })
    return h('span', { class: 'identity-name' }, field, save)
}

/** Ending: what goes, what it cannot do, taking it with you first, and then everything of this address goes (device.js). */
function ending() {
    box.replaceChildren(h('div', { class: 'login-area' }, h('h2', { id: 'end', tabindex: '-1' }, 'Delete this identity'),
        h('p', {}, 'What is in your identity goes: the list of what you sent in it and the keys to open those files, and its contacts.'),
        h('p', {}, 'None of it can be brought back, but for what is in the file that you take with you.'),
        h('p', {}, 'What it cannot do: the files themselves still open for whoever has their picture, until they end. To stop one for everybody, do it first in What you sent.'),
        h('p', { class: 'row-actions' }, button('Take it with you', take, 'secondary', { id: 'take' }), button('End it now', endNow, 'danger', { id: 'end-now' }), button('Keep my account', () => area(), 'secondary', { id: 'keep' })),
        h('p', { class: 'sg-warn', id: 'take-says' }, h('strong', {}, 'Take it with you saves one file that is not encrypted.'), ' Whoever has it is you: it holds your keys, your contacts, any access keys and what you sent, so it can read what was sent to you, sign as you, and stop what you sent. Keep it to yourself.')))
    box.querySelector('#end').focus()
}

async function take() {          // the file of #605 piece F: the identity whole, with its keys (identity-file.mjs); read back by its own reader before it is saved
    const place = box.querySelector('#take-file-status') ?? prog
    try {
        const account = current(), [{ loadApi }, F] = await Promise.all([import('./api.js'), import('./identity-file.mjs')]), send = await loadApi()
        let ring = { entries: [] }; try { ring = JSON.parse(account.storage.getItem(RING)) ?? ring } catch { /* nothing */ }
        const file = await F.write({ send, account, keys: await keysIn(account.keys), contacts: await contactsIn(account.keys).catch(() => []), ring })
        let text = await F.asText(file)
        for (;;) {          // a file that its reader would refuse is never saved: say what is wrong, and leave an entry out only when the person says so
            try { await F.read({ send, text }); break } catch (e) {
                const one = e.at && e.at.list !== 'keys' ? file[e.at.list][e.at.index] : null, why = e.message.replace(/ Nothing was kept\.$/, '')
                const name = one && (one.label || one.name || one.id || `entry ${e.at.index + 1}`)
                if (!one || !sure(`${why} It is ${name}. Leave it out of the file, and save the rest?`)) return status(place, one ? `Not saved: ${name} cannot go into the file. ${why}` : `Not saved. ${why}`, 'error')
                file[e.at.list].splice(e.at.index, 1); text = await F.asText(file)
            }
        }
        saveAs(new TextEncoder().encode(text), `send-identity-${(account.name || 'identity').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'identity'}-${file.made.slice(0, 10)}.txt`, 'text/plain')          // no secret and no fingerprint in the name (security)
        status(place, 'Saved. Whoever has this file is you: keep it to yourself.', 'ok')
    } catch (e) { status(place, `It could not be saved: ${e.message}`, 'error') }
}

/** #605 piece F: an identity from its file. Always a new identity, never merged; all or nothing, read back before it is said to be done. */
async function fromFile(input) {
    const said = box.querySelector('#from-file-says'), file = input.files[0], tell = (t, kind = 'error') => status(said, t, kind); if (!file) return
    try {
        if (file.size > 5 * 1024 * 1024) return tell('This file is too large to be the file of an identity.')
        await bringText(await file.text(), tell)
    } catch (e) { tell(e.message) } finally { input.value = '' }
}
/** The text of an identity file, kept as a new identity: from a file (piece F) or from Google Drive (piece E: drive is { fileId, revision }). Always a new
 *  identity, never merged; all or nothing, read back before it is said to be done. */
async function bringText(text, tell, { drive = null } = {}) {
    const [{ loadApi }, F] = await Promise.all([import('./api.js'), import('./identity-file.mjs')])
    const got = await F.read({ send: await loadApi(), text }), twice = await alreadyHere(got.keys.map(k => k.fingerprint))
    if (twice && !sure(`A key in this file is already in this browser, in ${twice}. Keep a second copy of it, in a new identity?`)) return tell('Nothing was kept.', 'ok')
    const a = startAccount(got.identity.ends, { name: got.identity.name })
    try {
        const d = await db(current().keys, true)
        try {
            const t = d.transaction(STORES, 'readwrite'); for (const k of got.keys) t.objectStore('mine').put(k); for (const c of got.contacts) t.objectStore('contacts').put(c); await done(t)
            const [m, c] = await Promise.all(STORES.map(n => ask(d.transaction(n).objectStore(n).count())))
            if (m !== got.keys.length || c !== got.contacts.length) throw new Error('read back')
        } finally { d.close() }
        const entries = [...got.sent, ...got.other]; current().storage.setItem(RING, JSON.stringify({ version: 1, entries }))
        if (JSON.parse(current().storage.getItem(RING))?.entries?.length !== entries.length) throw new Error('read back')
        if (drive) { current().storage.setItem(REMOVED, JSON.stringify(got.removed)); setDrive(a.id, drive) }
    } catch { end(a.id); throw new Error('It could not be kept whole in this browser, so nothing was kept.') }
    const many = (n, one, more) => `${n} ${n === 1 ? one : more}`, what = `${many(got.keys.length, 'key', 'keys')}, ${many(got.contacts.length, 'contact', 'contacts')}, ${many(got.sent.length, 'file sent', 'files sent')}`
    await area({ said: drive ? `${got.identity.name} is here, from your Google Drive: ${what}. It stays in step with Drive when you press Bring it in step now.` : `${got.identity.name} is here, from its file: ${what}. Delete the file now that the move is done.` })
}

// --- an identity kept in Google Drive (#605 piece E): behind GOOGLE.identities, off until the trial on two devices ---------------------------------

const DRIVE_RISK = 'Kept in your Google Drive, Google can read it, and so can whoever gets into your Google account. The Drive app on a computer can copy it to its disk as a plain file, and a file in Drive can be shared by mistake.'
const driveOn = async () => { const { GOOGLE } = await import('./google-config.js'); return GOOGLE.identities === true && !!GOOGLE.clientId }
async function driveTools() {
    const [google, F, D, { loadApi }] = await Promise.all([import('./google.js'), import('./identity-file.mjs'), import('./drive-identity.mjs'), import('./api.js')])
    if (!google.isSignedIn()) await google.signIn({})
    return { google, F, D, send: await loadApi() }
}
/** This identity as a file, with the markers of what was removed in it. */
async function mineNow(t, account) {
    let ring = { entries: [] }, gone = []; try { ring = JSON.parse(account.storage.getItem(RING)) ?? ring; gone = JSON.parse(account.storage.getItem(REMOVED)) ?? [] } catch { /* nothing */ }
    return t.F.write({ send: t.send, account, keys: await keysIn(account.keys), contacts: await contactsIn(account.keys).catch(() => []), ring, removed: gone })
}
/** What a sync gives back, kept here: only what read() gives back of it (security round 250). The keys are this browser's, never Drive's. */
async function keepFromDrive(t, account, file) {
    const got = await t.F.read({ send: t.send, text: await t.F.asText(file) }), d = await db(account.keys, true)
    try { const tx = d.transaction('contacts', 'readwrite'), c = tx.objectStore('contacts'); c.clear(); for (const one of got.contacts) c.put(one); await done(tx) } finally { d.close() }
    account.storage.setItem(RING, JSON.stringify({ version: 1, entries: [...got.sent, ...got.other] })); account.storage.setItem(REMOVED, JSON.stringify(got.removed))
}
async function drivePart(account) {
    if (account.ends === 'tab' || !await driveOn()) return ''
    const says = h('p', { class: 'progress', role: 'status', id: 'drive-says' }), tell = (t, kind = 'error') => status(says, t, kind)
    const toDrive = async () => { try {
        tell('Putting it in your Google Drive…', 'ok'); const t = await driveTools(), mine = await mineNow(t, account)
        const name = `send-identity-${(account.name || 'identity').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'identity'}-${mine.made.slice(0, 10)}.txt`
        setDrive(account.id, await t.D.keepInDrive({ send: t.send, google: t.google, mine, name })); await area({ said: 'Kept in your Google Drive too. On another device, choose With your Google account on the first page of your identity.' })
    } catch (e) { tell(e.message) } }
    const inStep = async () => { try {
        tell('Bringing it in step with your Google Drive…', 'ok'); const t = await driveTools(), r = await t.D.sync({ send: t.send, google: t.google, mine: await mineNow(t, account), fileId: account.drive.fileId })
        await keepFromDrive(t, account, r.file); setDrive(account.id, { fileId: account.drive.fileId, revision: r.revision }); await area({ said: 'In step with your Google Drive.' })
    } catch (e) { tell(e.message) } }
    const offDrive = async () => { try {
        if (!sure('Delete this identity from your Google Drive? It stays in this browser. Other devices that use it from Drive keep their own copy, and are no longer in step. Copies already synced to a disk, or shared, stay.')) return
        const t = await driveTools(); await t.google.deleteIdentity(account.drive.fileId); setDrive(account.id, null); await area({ said: 'Deleted from your Google Drive. It is kept only in this browser now.' })
    } catch (e) { tell(e.message) } }
    return h('section', { id: 'drive', 'aria-labelledby': 'h-drive' }, h('h3', { id: 'h-drive' }, 'Google Drive'),
        account.drive ? h('p', { id: 'drive-kept' }, 'Kept in your Google Drive too.') : h('p', {}, 'Keep this identity in your own Google Drive too, to use it on your other devices.'),
        h('p', { class: 'muted', id: 'drive-risk' }, DRIVE_RISK),
        h('p', { class: 'row-actions' }, ...(account.drive ? [button('Bring it in step now', inStep, 'secondary', { id: 'drive-sync' }), button('Keep it only in this browser', offDrive, 'secondary', { id: 'off-drive' })] : [button('Keep it in my Google Drive', toDrive, 'secondary', { id: 'to-drive' })])), says)
}
/** The first page: an identity of this person from their Google Drive, as a new identity of this browser that stays in step with it. */
async function fromDrive() {
    const says = box.querySelector('#google-says'), tell = (t, kind = 'error') => status(says, t, kind), place = box.querySelector('#drive-files')
    try {
        tell('Looking in your Google Drive…', 'ok'); const t = await driveTools(), files = await t.google.identityFiles()
        if (!files.length) return tell('There is no identity of Send in this Google Drive yet. Start one in this browser, then keep it in your Google Drive.', 'ok')
        tell(files.length === 1 ? 'One identity in your Google Drive.' : `${files.length} identities in your Google Drive.`, 'ok')
        place.replaceChildren(...files.map(f => h('li', {}, f.name, ' ', button('Use this one', async () => { try { const { text, revision } = await t.google.readIdentity(f.id); await bringText(text, tell, { drive: { fileId: f.id, revision } }) } catch (e) { tell(e.message) } }, 'secondary', { 'data-drive-file': f.id }))))
    } catch (e) { tell(e.message) }
}

/** Where a key of this browser is already, by its fingerprint: the name of an identity, or null. */
async function alreadyHere(prints) {
    if (!prints.length) return null
    for (const [name, where] of [...list().filter(a => a.ends !== 'tab').map(a => [`send.sgit.ai.keys.${a.id}`, `the identity ${a.name || 'without a name'}`]), [OLD, 'this browser, outside of an identity']])
        if ((await keysIn(name)).some(k => prints.includes(k.fingerprint))) return where
    return null
}

async function endNow() {
    box.querySelector('#end-now').disabled = true
    const drive = current().drive; let left = ''
    if (drive && sure('Also delete it from your Google Drive? Copies already synced to a disk, or shared, stay.')) {          // permanently, not into the bin (#605 piece E)
        try { const t = await driveTools(); await t.google.deleteIdentity(drive.fileId) } catch (e) { left = ` It is still in your Google Drive: ${e.message} Delete it there, or sign in again and use Keep it only in this browser on another device.` }
    } else if (drive) left = ' It is still in your Google Drive.'
    end(current().id)
    ways(); box.querySelector('#start')?.focus()
    status(prog, 'Deleted. What was in your identity is gone from this browser. What it kept before your identity, if you left it out, is still here.' + left, left ? 'error' : 'ok')
}

let here = null; try { here = current() } catch { status(prog, 'Your identity cannot be read just now, so this page stops. Load it again.', 'error'); throw new Error('no account') }
if (localStorage.getItem(MOVING) && here?.id === localStorage.getItem(MOVING)) await moveContacts().catch(e => status(prog, e.message, 'error'))
const gone = endedBefore(), swept = sweptBefore()
if (current()) await area()
else ways(swept === 'gone' ? 'This tab\'s identity was removed in another page of it, so this page stopped. What was made in it is gone.' : swept ? 'This tab\'s identity was removed after 14 days unused. What was made in it is gone.' : gone ? `Your account of this browser ended on ${day(gone)}, as you chose. What was made in it is gone. What this browser kept before stays.` : '')

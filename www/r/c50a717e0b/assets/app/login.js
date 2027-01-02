/* app/login.js, with its comments: website/assets/app/login.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { googleButton, driveLogo } from './google-button.js'
import { h, button, status, saveAs, sure } from './ui.js'
import { icon } from './icons.mjs'
import { tidyLook, freeColour, letters } from './persona-look.mjs'
import { TO_DRIVE, OLD, STORES, ask, done, db, keysIn, keysCount, holdsKey, nameBefore, moveKeysIn, contactsIn, alreadyHere, keepNew, endEmpty, inOneTab, stillIn, whatCame, tellParts } from './identity-store.mjs'
import { browserPlace } from './places.mjs'
import { personasInDrive } from './personas-in-drive.mjs'
import { isOn, isAhead, lastStep } from './in-step.mjs'
import { askAhead } from './google-ahead.mjs'
import { current, start as startAccount, tabBefore, end, endedBefore, sweptBefore, bringIn, unreadable, RING, list, use, leave, rename, setLook, SAVED_AT } from './accounts.mjs'
import { rows, checked } from './sent-list.mjs'
import { mayOffer, nothingBefore } from './first-persona.mjs'

const box = document.getElementById('login'), prog = document.getElementById('progress')
const HERE_LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''
const OWN = ['/send/', '/sent/', '/contacts/', '/keys/', '/tools/cards/', '/use-cases/write-to-each-other/'], at = p => OWN.includes(p) ? HERE_LANG + p : p
const place = browserPlace()
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const time = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

async function bound() { const [api, store] = await Promise.all([import('./api.js'), import('./keystore.js')]); await api.rebind(); store.reopen(); return api }
const letGo = async () => { try { (await import('./keystore.js')).reopen() } catch { /* it did not load, so it holds nothing */ } }
let busy = false
const once = f => async (...a) => { if (busy) return; busy = true; try { return await f(...a) } finally { busy = false } }

function sent(from = current()?.storage ?? localStorage) {
    try { const entries = (JSON.parse(from.getItem(RING)) ?? { entries: [] }).entries.filter(e => e.kind === 'send-transfer'); return rows(entries, { told: checked(from, entries) }) } catch { return [] }
}

const UNREADABLE = 'The list of the personas in this browser cannot be read, so no new one that stays can be made: it would take the place of the list. Nothing was changed. Do not clear this browser: the keys can still be in it. Until then, a persona that ends with this tab works.'
const ENDS = { never: 'When I remove it', day: 'After one day', tab: 'When I close this tab' }
function ways(said = '') {
    const choice = h('fieldset', {}, h('legend', {}, 'It ends'), Object.entries(ENDS).map(([value, words]) =>
        h('label', {}, h('input', { type: 'radio', name: 'ends', value, checked: value === 'never' }), words)))
    const kept = list().filter(a => a.ends !== 'tab')
    box.replaceChildren(
        h('div', { class: 'login-stage login-hello' }, h('h1', { id: 'hello' }, 'A new persona, in one press'), h('p', {}, 'A persona is who you are in this tab: a name, its keys, its people and its own look. You can have as many as you like.')),
        said && h('p', { class: 'sg-warn', id: 'ended' }, said) || '',
        unreadable() ? h('p', { class: 'sg-warn', id: 'list-unreadable' }, UNREADABLE) : '',
        kept.length ? h('section', { id: 'identities', 'aria-labelledby': 'h-ids' }, h('h2', { id: 'h-ids' }, 'Personas in this browser'),
            h('ul', {}, kept.map(a => h('li', {}, h('strong', a.name ? { translate: 'no' } : {}, a.name || 'Without a name'), ' ', `made on ${day(a.made)}`, ' ', button('Use this one', () => { use(a.id); location.reload() }, 'secondary', { 'data-use': a.id }))))) : '',
        h('div', { class: 'login-ways' },
            h('section', { 'aria-labelledby': 'way-browser' }, h('h2', { id: 'way-browser' }, h('span', { class: 'login-icon' }, icon('browser')), 'Keep it in this browser'),
                h('p', {}, 'Only on this device. Clearing this browser loses it, for good.'),
                button('Start', start, 'big', { id: 'start' }),
                h('details', { id: 'how-long' }, h('summary', {}, 'How long it stays'), choice, h('p', { class: 'muted', id: 'ends-says' }, 'After a day or with the tab, only what was made in the persona goes. What this browser kept before stays as it is. The key of a closed tab goes after 14 days: to delete it at once, sign out.')),
                h('p', { class: 'muted', id: 'leaves-says' }, LEAVES)),
            h('section', { 'aria-labelledby': 'way-google' }, h('h2', { id: 'way-google' }, h('span', { class: 'login-icon' }, driveLogo()), TO_DRIVE),
                h('p', {}, personasInDrive() ? 'On every device where you sign in. The file has your keys in it, and it is not encrypted: Google can read it, and so can whoever gets into your Google account, and our other sites that share this sign-in.' : 'On every device where you sign in. Google can read it, and so can whoever gets into your Google account.'),
                button('Switched off', () => {}, 'secondary', { id: 'google', disabled: true }),
                h('p', { class: 'muted', id: 'google-says' }, 'Keeping a persona there is switched off at the moment. Sending a file with your Google Drive works.'),
                h('p', {}, h('a', { href: `${HERE_LANG}/learn/google-drive/`, id: 'why-google' }, 'Why Google Drive?')), h('ul', { id: 'drive-files' }))),
        h('div', { class: 'login-foot' },
            h('details', { id: 'from-file' }, h('summary', {}, 'I have one, as a file'),
                h('p', {}, 'The file of a persona, saved with Take it with you, here or in another browser. It comes in as a new persona of this browser.'),
                h('p', {}, h('label', { for: 'from-file-input' }, 'Choose the file'), ' ', h('input', { type: 'file', id: 'from-file-input', accept: '.txt,.json,text/plain,application/json', onchange: e => bringFile(e.target) }))),
            h('p', { class: 'progress', role: 'status', id: 'from-file-says' }),
            wrong(),
            h('p', {}, h('a', { href: at('/send/'), id: 'only-send' }, 'I only want to send something'))),
        h('p', { class: 'muted', id: 'no-list' }, 'We keep no list of personas. Nobody at Send can see that you have one, or bring it back.'),
        h('p', { class: 'muted', id: 'key-line' }, h('a', { href: '/settings/' }, 'I have an access key'), ': it is for our server, and it stays in Settings.'))
    driveOn().then(on => { const go = on && box.querySelector('#google'); if (go) go.replaceWith(googleButton('Continue with Google', null, { href: `${HERE_LANG}/login/drive/?new`, id: 'from-drive', onclick: ahead() })); const says = go && box.querySelector('#google-says'); if (says) { says.textContent = MAKES; says.id = 'google-makes'; says.after(box.querySelector('#from-drive')) } }).catch(() => {})
}

async function before() {
    let all = []; try { all = JSON.parse(localStorage.getItem(RING))?.entries ?? [] } catch { /* none */ }
    return { files: all.filter(e => e.kind === 'send-transfer').length, other: all.filter(e => e.kind !== 'send-transfer').length, contacts: (await contactsIn(OLD)).length }
}
const LEAVES = 'Your key is kept in this browser in a form that can be copied out, so that your persona can move to another browser as a file. Whoever has such a file is you: they can read what was sent to you and sign as you.', CODE = 'Code that attacks this site, or a bad browser extension, could act as you, and copy your key.'
const wrong = () => h('details', { id: 'what-can-go-wrong' }, h('summary', {}, 'What can go wrong'), h('ul', {},
    h('li', {}, CODE), h('li', {}, 'Signing out keeps your persona in this browser, so delete it if others use this browser.'), h('li', {}, personasInDrive() ? 'Kept in your Google Drive, Google can read it, and so can our other sites that share this sign-in.' : 'Kept in your Google Drive, when that comes, Google can read it.'),
    h('li', {}, 'Clearing this browser loses it, for good.'), h('li', {}, 'If this key is ever copied, nothing can switch it off: tell your contacts, and make a new persona.')))
const MOVING = 'send.sgit.ai.acct.moving-contacts'
async function moveContacts() {
    const list = await contactsIn(OLD), to = current()?.keys, there = new Set((await contactsIn(to)).map(c => c.fingerprint))
    if (list.length && to) { const d = await db(to, true); try { const t = d.transaction('contacts', 'readwrite'); for (const c of list) if (!there.has(c.fingerprint)) t.objectStore('contacts').put(c); await done(t) } finally { d.close() } }
    const have = new Set((await contactsIn(to)).map(c => c.fingerprint)); if (list.some(c => !have.has(c.fingerprint))) throw new Error('The contacts could not be read back.')
    const old = await db(OLD); if (old) try { stillIn(to); const t = old.transaction('contacts', 'readwrite'); for (const c of list) t.objectStore('contacts').delete(c.fingerprint); await done(t) } finally { old.close() }
    localStorage.removeItem(MOVING)
}

function looks(a, look = null) {
    const others = [...list(), current()].filter(x => x && x.id !== a.id && x.look).map(x => tidyLook(x.look).colour)
    return setLook(a.id, tidyLook(look ?? { colour: freeColour(others) }), letters(a.name))
}
async function start() { return begin(box.querySelector('input[name=ends]:checked')?.value ?? 'never') }

async function preview({ leave = false } = {}) {
    const old = leave ? 'leave' : 'ask'
    const name = (await import('./made-up-name.mjs')).madeUpName(), field = h('input', { id: 'preview-field', type: 'text', value: name, maxlength: '40', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Your name' })
    const renaming = h('p', { class: 'row-actions hidden', id: 'preview-rename' }, field, ' ', button('Keep this name', () => begin('never', field.value.trim() || name, { old }), '', { id: 'preview-keep-name' }))
    const keep = (more = {}) => button('Keep this one', () => begin('never', name, { old }), more.id ? 'big' : 'secondary', more), drive = await driveOn(), toDrive = `${HERE_LANG}/login/drive/?new`
    box.replaceChildren(h('div', { class: 'login-area me', id: 'preview' },
        h('div', { class: 'login-stage me-top' }, h('div', { class: 'me-who' }, h('span', { class: 'me-mark', 'aria-hidden': 'true', translate: 'no' }, letters(name)), h('div', {},
            h('h1', { id: 'this-is-you', tabindex: '-1' }, 'This is you, here'),
            h('p', { class: 'me-name', id: 'preview-name', translate: 'no' }, name),
            h('p', { id: 'preview-says' }, 'You need no account. Nothing is kept yet: when you keep it, a key of your own is made here, and it stays in this browser.'),
            h('p', { class: 'row-actions' }, keep({ id: 'keep-it' }), button('Change the name', () => { renaming.classList.remove('hidden'); field.focus(); field.select() }, 'secondary', { id: 'preview-change' })),
            renaming, only())),
        h('div', { class: 'me-key' }, h('span', { class: 'login-icon' }, icon('key')), h('div', {}, h('h2', {}, 'Your public key'), h('p', {}, 'You give it to somebody, and they can write to you alone. It is made when you keep this.')))),
        h('h2', { id: 'me-where' }, 'Where is it kept?'),
        h('div', { class: 'me-two' },
            h('section', { 'aria-labelledby': 'me-browser' }, h('div', { class: 'me-head' }, h('span', { class: 'login-icon' }, icon('browser')), h('div', {}, h('h3', { id: 'me-browser' }, 'In this browser'), h('p', {}, 'Only on this device'))),
                h('ul', {}, h('li', { class: 'care' }, 'Clearing this browser loses it, for good.'), h('li', {}, 'You can take it with you as a file, at any time.')), h('p', { class: 'row-actions' }, keep())),
            h('section', { 'aria-labelledby': 'me-drive' }, h('div', { class: 'me-head' }, h('span', { class: 'login-icon' }, driveLogo()), h('div', {}, h('h3', { id: 'me-drive' }, 'In your Google Drive'), h('p', {}, 'On every device where you sign in'))),
                h('ul', {}, h('li', {}, 'No new account and no new password.'), h('li', { class: 'care' }, 'The file has your keys in it, and it is not encrypted: Google can read it, and so can whoever gets into your Google account, and our other sites that share this sign-in.')),
                h('div', { class: 'me-go' }, drive && h('p', { id: 'preview-makes' }, MAKES), drive ? googleButton('Continue with Google', null, { href: toDrive, id: 'preview-google', onclick: ahead({ name }) }) : h('p', { class: 'muted', id: 'preview-google-off' }, 'Keeping a persona there is switched off at the moment. Sending a file with your Google Drive works.'), h('a', { href: `${HERE_LANG}/learn/security/#persona-in-drive`, id: 'preview-means' }, 'What it means to keep it there')))),
        ...rest(drive)))
    box.querySelector('#this-is-you').focus()
}

const MAKES = 'This makes a new persona, kept in your Google Drive. If one is there already, you choose.'
const ahead = note => e => { if (!(e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) askAhead(note) }
const only = () => h('p', { class: 'me-only' }, h('a', { href: at('/send/') }, 'I only want to send something'))
function rest(drive) {
    const other = file => { ways(); const d = file && box.querySelector('#from-file'); if (d) { d.open = true; d.querySelector('summary').focus() } else box.querySelector('#hello')?.scrollIntoView({ block: 'nearest' }) }, toDrive = `${HERE_LANG}/login/drive/?new`
    return [h('section', { class: 'me-have', 'aria-labelledby': 'me-have' }, h('div', {}, h('h2', { id: 'me-have' }, 'I have one already'), h('p', {}, 'From another browser or device.')),
            h('p', { class: 'row-actions' }, button('From a file', () => other(true), 'secondary', { id: 'preview-file' }), drive && h('a', { class: 'btn secondary', href: toDrive, id: 'preview-drive', onclick: ahead({ have: true }) }, 'From Google Drive'), button('Another way', () => other(false), 'secondary', { id: 'preview-other' }))),
        h('section', { class: 'me-know', 'aria-labelledby': 'me-know' }, h('div', {}, h('h2', { id: 'me-know' }, 'Good to know'), h('ul', {}, h('li', {}, 'We keep no list of personas. Nobody at Send can see that you have one, or bring it back.'), h('li', {}, 'Whoever has the file of your persona is you: they can read what was sent to you and sign as you.'))))]
}

const KEY_IN = 'Your key from before comes in too, and then stays in this browser only: it cannot be saved as a file or to Google Drive.'
const begin = once(async (ends, given = '', { old: then = 'ask' } = {}) => {
    const b = box.querySelector('#start, #bring-in'); let half = null, was, back; if (b) b.disabled = true
    try {
        was = current()?.id; back = tabBefore()
        const old = ends === 'never' ? await before() : { files: 0, other: 0, contacts: 0 }, keyIn = then === 'bring' && await keysCount(OLD).catch(() => 0) > 0
        const name = given || keyIn && await nameBefore() || (await import('./made-up-name.mjs')).madeUpName(), a = half = startAccount(ends, { name }); looks(a)
        if (!keyIn) { await newKey() }
        half = null
        if (then === 'bring') return bringAll({ first: true, fresh: keyIn ? a.id : null })
        if (then === 'leave' || (!old.files && !old.other && !old.contacts)) return area({ fresh: true })
        const what = [old.files && (old.files === 1 ? 'one file that you sent' : `${old.files} files that you sent`), old.other && (old.other === 1 ? 'one key of a vault or a server' : `${old.other} keys of vaults or servers`), old.contacts && (old.contacts === 1 ? 'one contact' : `${old.contacts} contacts`)].filter(Boolean).flatMap((x, i, all) => i ? [i === all.length - 1 ? [' ', 'and', ' '] : ', ', x] : [x])
        box.replaceChildren(h('div', { class: 'login-area' }, h('h2', { id: 'bring', tabindex: '-1' }, 'Bring in what this browser has?'),
            h('p', {}, 'This browser keeps', ' ', what.flat(), ' ', 'from before your persona.'),
            h('p', {}, 'Bring them in, and they move into your persona: they go when you remove it. Or leave them where they are, outside of it.'),
            h('p', { class: 'muted', id: 'bring-key' }, await keysCount(OLD).catch(() => 0) ? KEY_IN : ''),
            h('p', { class: 'row-actions' }, button('Bring them in', () => bring(), '', { id: 'bring-in' }), button('Leave them where they are', () => area({ fresh: true }), 'secondary', { id: 'leave' }))))
        box.querySelector('#bring').focus()
    } catch (e) {
        let stays = false; if (half) { await letGo(); stays = !await endEmpty(half.id); if (!stays) try { if (list().some(x => x.id === was)) use(was); else back() } catch { /* then a new tab begins as it can */ } await bound().catch(() => {}) }
        if (stays) await area(); else if (b) b.disabled = false; status(prog, stays ? STAYS : noRoom(e) ? NO_ROOM : e?.name === 'SecurityError' ? NOT_READ : e.message, 'error')
    }
})
async function newKey() {
    const { firstKey } = await import('./mykey.js'), { loadApi } = await bound(), { fingerprint } = await firstKey(await loadApi())
    if (!await holdsKey(current()?.keys, fingerprint)) throw new Error('It could not be kept whole in this browser, so nothing was kept.')
}
const noRoom = e => e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED'
const STAYS = 'Your persona is here. Something else did not work, so load this page again.'
const NO_ROOM = 'This browser has no room for a new persona, so none was made. Remove something from the list of what you sent, then try again.'
const NOT_READ = 'This browser does not let this page read or keep anything just now, so no persona was made. Allow it in the settings of the browser, then load this page again.'

async function fromBefore() {
    const old = await before(), mine = await keysCount(OLD).catch(() => 0)
    return old.contacts || old.other || mine ? { ...old, mine } : null
}
async function back(old) {
    const drive = await driveOn(), friends = !old.mine && !old.other, one = old.contacts === 1
    box.replaceChildren(h('div', { class: 'login-area me', id: 'back' }, h('div', { class: 'login-stage me-top me-back' }, h('div', { class: 'me-who' }, h('span', { class: 'me-mark', 'aria-hidden': 'true' }, '?'), h('div', {},
        h('h1', { id: 'welcome-back', tabindex: '-1' }, friends ? 'Start with a key of your own' : 'Welcome back'),
        h('p', { id: 'back-says' }, !friends ? 'This browser has keys and contacts from before. If they are yours, one press brings them into your persona. If not, start with a new one: it deletes nothing.'
            : one ? 'The contact in this browser comes with you. Did you not keep it? Start without it: nothing is deleted.' : `The ${old.contacts} contacts in this browser come with you. Did you not keep them? Start without them: nothing is deleted.`),
        old.mine ? h('p', { id: 'back-key' }, KEY_IN) : '', old.mine ? await saveFirst() : '',
        h('p', { class: 'row-actions' }, button(friends ? 'Start' : 'Bring them in', () => { box.querySelector('#bring-in').disabled = true; return begin('never', '', { old: 'bring' }) }, 'big', { id: 'bring-in' }), button(!friends ? 'Start with a new one' : one ? 'Start without it' : 'Start without them', () => preview({ leave: true }), 'secondary', { id: 'back-new' })), only()))), ...rest(drive)))
    box.querySelector('#welcome-back').focus()
}

async function saveFirst() {
    const k = (await keysIn(OLD).catch(() => [])).find(x => x.privateKey?.extractable)
    if (!k) return h('p', { class: 'muted', id: 'back-backup' }, 'If you saved its backup when you made it, keep that file.')
    const { loadApi } = await bound(), send = await loadApi(), words = send.friendly.randomWords(8).join(' '), says = h('p', { class: 'progress', role: 'status', id: 'before-backup-says' })
    const save = button('Save the backup', async () => {
        save.disabled = true
        try { const { backupText, backupName } = await import('./key-backup.mjs'), sealed = await send.keys.backupKey({ privateKey: k.privateKey, passphrase: words }); saveAs(new TextEncoder().encode(backupText(k.fingerprint, sealed)), backupName(k.fingerprint), 'text/plain'); status(says, 'Saved. Keep the words apart from the file.', 'ok') }
        catch (e) { status(says, e.message, 'error'); save.disabled = false }
    }, 'secondary', { id: 'save-before-backup' })
    return h('details', { class: 'under', id: 'before-file-offer' }, h('summary', {}, 'Save it as a file first'), h('p', {}, 'After this it stays in this browser only and cannot be saved again. Write these words down, or put them in a password manager: they open the backup file.'),
        h('p', { class: 'words', id: 'before-backup-words', translate: 'no' }, words), h('p', { class: 'row-actions' }, save), says)
}
async function bringAll({ fresh = null, first = false } = {}) {
    const a = current(), b = box.querySelector('#bring-in'); let alone = !!fresh; if (b) b.disabled = true
    try {
        if (await keysCount(OLD).catch(() => 0)) { const { loadApi } = await bound(); if ((await moveKeysIn({ send: await loadApi() })).length) alone = false }
        if (alone) { await newKey(); alone = false }
        bringIn(a.id); localStorage.setItem(MOVING, a.id); await moveContacts(); await area({ fresh: true, said: 'Brought in: they are part of your persona now.' })
    } catch (e) {
        const stays = alone && (await letGo(), !await endEmpty(fresh))
        if (alone && !stays) { await bound().catch(() => {}); bar(null); const old = await fromBefore(); if (old) await back(old); else ways() }
        else if (first || stays || e.left) await area()
        status(prog, stays && !e.left ? STAYS : noRoom(e) ? NO_ROOM_IN : e.message, 'error'); if (b?.isConnected) b.disabled = false
    }
}
const bring = once(bringAll)
const NO_ROOM_IN = 'This browser has no room to bring in everything from before. Your persona is here, and what did not come in is still in this browser. Remove something from the list of what you sent, then load this page again.'

async function people() { const own = (await keysIn(current()?.keys).catch(() => [])).filter(k => !k.until); return { contacts: (await contactsIn(current()?.keys).catch(() => [])).length, keys: 0, before: own.some(k => k.before), lacks: !own.some(k => k.before) && !own.every(k => k.filed) || !own.length } }

const bar = name => globalThis.sendBar?.(name)
async function area({ fresh = false, said = '' } = {}) {
    const account = current()
    if (!account) { bar(null); return ways() }
    bar(account.name)
    if (!account.look) account.look = looks(account)
    const files = sent(), last = files.slice(0, 3), lasting = account.ends === 'tab' ? null : await place.lasting(), { contacts, keys, before: keyBefore, lacks } = await people(), drive = account.ends !== 'tab' && await driveOn() ? h('section', { id: 'drive', 'aria-labelledby': 'h-drive' }, h('h3', { id: 'h-drive' }, 'Google Drive'), h('p', {}, account.drive ? 'Kept in your Google Drive too.' : 'Keep this persona in your own Google Drive too, to use it on your other devices.'), isOn(account) ? h('p', { class: 'muted', id: 'in-step-says' }, await isAhead(account) ? 'Something here is not in your Google Drive yet. It goes there after your next send, or when you bring it in step.' : `It keeps itself in step. Last on ${new Date(lastStep(account).at).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}.`) : '', h('p', {}, h('a', { href: `${HERE_LANG}/login/drive/`, id: 'to-drive-page' }, account.drive ? 'Google Drive: bring it in step, or keep it only here' : 'Keep it in my Google Drive'))) : ''
    const old = account.ends === 'never' ? { ...await before().catch(() => ({})), mine: await keysCount(OLD).catch(() => 0) } : null, still = old?.contacts || old?.other || old?.mine ?
        h('p', { class: 'muted', id: 'still-old' }, 'This browser still has keys and contacts from before.', ' ', old.mine ? [KEY_IN, ' '] : '', button('Bring them in', () => bring(), 'secondary', { id: 'bring-in' })) : ''
    const until = account.ends === 'tab' ? 'until you close this tab' : account.ends === 'day' ? `until ${day(account.until)}, ${time(account.until)}` : 'until you remove it'
    const more = h('details', { id: 'stays' }, h('summary', {}, 'More about how long it stays'),
        account.ends === 'tab' ? h('p', {}, 'Only in this tab, across its pages. Another tab does not see it. After you close the tab, it stays in this browser for 14 days, because a reopened tab can bring it back, and goes when this site is opened here after that. To delete it now, sign out. A copy of this tab is the same persona.')
            : [account.ends === 'day' && h('p', { id: 'day-end' }, 'After the day it is removed at your next visit to Send, before anything is shown. Until then it stays on this device, unseen.') || '',
                h('p', { id: 'kept' }, lasting.persisted ? 'This browser has promised to keep it, unless you clear it yourself.' : 'This browser may clear it by itself when it runs short of space.'),
                !lasting.persisted && button('Ask this browser to keep it', async ev => { ev.target.disabled = true; const yes = await place.persist(); await area({ said: yes ? 'This browser said yes: it keeps your persona until you clear it.' : 'This browser said no, or did not answer. It decides by itself, often by how much this site is used.' }); box.querySelector('#stays').open = true }, 'secondary', { id: 'persist' }) || '',
                h('p', {}, 'When you clear this browser’s history and site data, your persona goes, and so does the list of what you sent.'),
                h('p', { id: 'safari' }, 'In Safari: if you use Safari for seven days without pressing anything on this site, Safari removes what it keeps here. Added to the Home Screen, it counts its own days.')])
    const tile = (draw, href, title, small, id) => h('a', { class: 'login-tile', href, ...(id ? { id } : {}) }, h('span', { class: 'login-icon' }, icon(draw)), h('span', {}, h('b', {}, title), ' ', h('small', {}, small)))
    box.replaceChildren(h('div', { class: 'login-area' },
        h('div', { class: 'login-stage' },
            h('div', { class: 'login-name' }, h('h1', { id: 'mine', tabindex: '-1', ...(account.name ? { translate: 'no' } : {}) }, account.name || 'Your persona'),
                h('button', { type: 'button', id: 'rename', 'aria-label': 'Change the name', 'aria-controls': 'name-edit', 'aria-expanded': 'false', onclick: ev => { const edit = box.querySelector('#name-edit'); edit.hidden = !edit.hidden; ev.currentTarget.setAttribute('aria-expanded', String(!edit.hidden)); if (!edit.hidden) box.querySelector('#identity-name').focus() } }, icon('pencil'))),
            h('div', { id: 'name-edit', hidden: '' }, nameField(account)), h('p', { class: 'progress', role: 'status', id: 'name-says' }),
            h('a', { href: '#h-where', id: 'to-where', ...(account.drive ? { class: 'in-drive' } : {}) }, account.drive ? driveLogo() : icon('browser'), h('span', {}, account.ends === 'tab' ? 'Only in this tab' : account.drive ? 'In this browser and in your Google Drive' : 'Only in this browser'), account.drive?.who ? h('span', { id: 'drive-who', translate: 'no' }, account.drive.who) : ''), still),
        h('nav', { class: 'login-do', 'aria-label': 'What you can do' },
            tile('file', at('/send/'), 'Send a file', 'To anybody, encrypted in this browser', 'send-first'), tile('secret', '/secret/', 'Send a secret', 'A password or a note'),
            tile('letter', at('/use-cases/write-to-each-other/'), 'Write a letter', 'Only one person can open it'), tile('card', at('/tools/cards/'), 'Make a card', 'With a message inside'), tile('open', '/open/', 'Open what I got', 'A picture, a link or a file')),
        h('h2', { id: 'h-have' }, 'What you have'),
        h('div', { class: 'login-have' },
            h('section', { class: 'login-box', 'aria-labelledby': 'h-people' }, h('span', { class: 'login-icon' }, icon('people')), h('h3', { id: 'h-people' }, 'People'), h('p', { class: 'login-count' }, String(contacts)),
                h('p', {}, contacts === 0 ? 'No contacts yet.' : contacts === 1 ? 'One contact.' : `${contacts} contacts.`, ' ', h('a', { href: at('/contacts/') }, 'Contacts'))),
            h('section', { class: 'login-box', 'aria-labelledby': 'h-sent' }, h('span', { class: 'login-icon' }, icon('file')), h('h3', { id: 'h-sent' }, 'Sent'), h('p', { class: 'login-count' }, String(files.length)),
                files.length ? [h('p', {}, files.length === 1 ? 'One file sent from this browser.' : `${files.length} files sent from this browser. The newest:`), h('ul', { id: 'last' }, last.map(r => h('li', {}, h('span', { translate: 'no' }, r.name), ': ', r.word))), h('p', {}, h('a', { href: at('/sent/') }, 'See them all, stop one, or send one again'))]
                    : h('p', {}, 'Nothing sent yet.')),
            h('section', { class: 'login-box', 'aria-labelledby': 'h-keys' }, h('span', { class: 'login-icon' }, icon('key')), h('h3', { id: 'h-keys' }, 'Keys'),
                h('p', { id: 'key-loss' }, 'Clearing this browser, or closing a private window, loses this key and everything that was encrypted for it, for good. Nobody can bring it back, not us either.', ' ', h('a', { href: at('/keys/') }, 'Keys')),
                h('details', { id: 'key-more' }, h('summary', {}, 'How your key is kept'), h('p', {}, LEAVES, ' ', CODE)))),
        h('section', { 'aria-labelledby': 'h-where', id: 'where' }, h('h3', { id: 'h-where', tabindex: '-1' }, 'Where this is kept'),
            h('p', { id: 'line' }, `In this browser, ${until}. Made on ${day(account.made)}.`), more,
            [h('p', { class: 'row-actions' }, button('Take it with you', take, 'secondary', { id: 'take-file' })), h('p', { class: 'muted', id: 'take-file-says' }, 'This file is not encrypted. Whoever has it is you, with your contacts and any access keys kept here. Keep it like a house key for as long as it is your backup. If you saved it only to move to another browser, delete it when the move is done.'), lacks && savedOnce(account) ? h('p', { class: 'sg-warn', id: 'take-again' }, 'The file that you saved from here does not hold the key of this persona. Save it once more, and keep the new one.') : againOnce(account) ? h('p', { class: 'sg-note', id: 'take-again' }, 'Did you save this file before January 2027? Save it once more: an older file can lack the half of your key that signs, and then people see another number.') : '', h('p', { class: 'progress', role: 'status', id: 'take-file-status' })],
            drive || [h('p', {}, 'Keep this persona in your Google Drive, on every device where you sign in. Not ready yet.'), button('Keep this persona in my Google Drive', () => {}, 'secondary', { id: 'to-google', disabled: true })],
            keyBefore ? h('p', { class: 'muted', id: 'before-not-in' }, 'The key from before is not in this file, nor in Google Drive. Keep using this browser to open what was sent to it.') : '',
            h('p', {}, 'If you delete this persona, everything in it goes too. What this browser kept before your persona, if you left it out, stays. You can take it with you first.'), h('p', {}, button('Delete this persona', ending, 'danger', { id: 'remove' }))),
        h('div', { class: 'login-out', id: 'who-actions' }, button('Sign out', () => { leave(account.id); location.reload() }, 'secondary', { id: 'sign-out' }),
            h('p', { class: 'muted', id: 'sign-out-says' }, account.ends === 'tab' ? 'Signing out ends this tab\'s persona and its key, for good.' : 'Signing out keeps this persona in this browser: anyone who uses this browser can choose it again. To remove it, use Delete this persona.')),
        h('p', { class: 'muted' }, 'We keep no list of personas. Nobody at Send can see that you have one, or bring it back.')))
    if (fresh) { status(prog, said || 'Your persona is ready, in this browser.', 'ok'); box.querySelector('#mine').focus() }
    else if (Array.isArray(said)) { status(prog, '', 'ok'); tellParts(prog, said) } else if (said) { status(prog, said, 'ok') }
    let toTake = false; try { toTake = /"noun":"take"/.test(sessionStorage.getItem('send.sgit.ai.pass-on') ?? '') } catch { /* no storage */ }
    if (!fresh && toTake && (await import('../secret/pass-on.mjs')).takeNote(['take'])) toWhere()
}

const toWhere = () => { const at = box.querySelector('#h-where'); at?.focus({ preventScroll: true }); at?.scrollIntoView({ block: 'start' }) }
function nameField(account) {
    const field = h('input', { type: 'text', id: 'identity-name', value: account.name || '', maxlength: '40', autocomplete: 'off', 'aria-label': 'The name of this persona' })
    const save = button('Save the name', async () => { try { rename(account.id, field.value); const now = current(); looks(now, now.look); await area(); status(box.querySelector('#name-says'), 'The name is changed. New cards say the new name; contacts keep the name that they gave you.', 'ok'); box.querySelector('#mine')?.focus() } catch (e) { status(prog, e.message, 'error') } }, 'secondary', { id: 'save-name' })
    return h('span', { class: 'identity-name' }, field, save)
}

let told = Promise.resolve([])
const fromOld = async () => (await keysIn(current()?.keys).catch(() => [])).filter(k => k.before).map(k => k.fingerprint)
function ending(ev) {
    told = fromOld()
    const from = ev?.currentTarget?.id
    box.replaceChildren(h('div', { class: 'login-area' }, h('h2', { id: 'end', tabindex: '-1' }, 'Delete this persona'),
        h('p', {}, 'What is in your persona goes: the list of what you sent in it and the keys to open those files, and its contacts.'),
        h('p', {}, 'None of it can be brought back, but for what is in the file that you take with you.'), h('p', { class: 'sg-warn', id: 'end-before', hidden: true }, 'Your key from before is in this persona. It goes too, and the file that you take with you does not have it.'),
        h('p', {}, 'What it cannot do: the files themselves still open for whoever has their picture, until they end. To stop one for everybody, do it first in What you sent.'),
        h('p', { class: 'row-actions' }, button('Take it with you', take, 'secondary', { id: 'take' }), button('End it now', endNow, 'danger', { id: 'end-now' }), button('Keep this persona', async () => { await area(); (from && box.querySelector(`#${CSS.escape(from)}`) || box.querySelector('#mine'))?.focus() }, 'secondary', { id: 'keep' })),
        h('p', { class: 'sg-warn', id: 'take-says' }, h('strong', {}, 'Take it with you saves one file that is not encrypted.'), ' Whoever has it is you: it holds your keys, your contacts, any access keys and what you sent, so it can read what was sent to you, sign as you, and stop what you sent. Keep it to yourself.'), current()?.drive ? h('p', { class: 'sg-warn', id: 'end-drive' }, 'This persona is kept in your Google Drive too, and Delete it here leaves it there. To delete it in both, use ', h('a', { href: `${HERE_LANG}/login/drive/` }, 'Delete it here and in Google Drive'), ' on its Google Drive page.') : ''))
    const before = box.querySelector('#end-before'); told.then(l => { before.hidden = !l.length }); box.querySelector('#end').focus()
}

async function take() {
    if (await (await import('./persona-save.mjs')).saveFile(box.querySelector('#take-file-status') ?? prog)) import('./badge-keep.js').then(m => m.earn('key-holder')).catch(() => {})
}

const driveOn = async () => personasInDrive()
async function fromFile(input) {
    const said = box.querySelector('#from-file-says'), file = input.files[0], tell = (t, kind = 'error') => status(said, t, kind); if (!file) return
    try {
        if (file.size > 5 * 1024 * 1024) return tell('This file is too large to be the file of a persona.')
        await bringText(await file.text(), tell)
    } catch (e) { tell(e.message) } finally { input.value = '' }
}
const bringFile = once(fromFile)
async function bringText(text, tell, { drive = null } = {}) {
    const [{ loadApi }, F] = await Promise.all([bound(), import('./identity-file.mjs')])
    const got = await F.read({ send: await loadApi(), text }), twice = await alreadyHere(got.keys.map(k => k.fingerprint))
    if (twice && !sure(`A key in this file is already in this browser, in ${twice}. Keep a second copy of it, in a new persona?`)) return tell('Nothing was kept.', 'ok')
    const kept = await keepNew(got, { drive }); await bound(); looks(kept, got.identity.look)
    await area({ said: [{ name: got.identity.name }, ' ', ...(drive ? ['is here, from your Google Drive:', ' ', ...whatCame(got), 'It stays in step with Drive when you press Bring it in step now.'] : ['is here, from its file:', ' ', ...whatCame(got), got.keys.some(k => !k.signingKey) ? HALF : 'If the file was only for this move, delete it now. If it is your backup, keep it safe.'])] })
}

const savedOnce = account => { try { return !!account.storage.getItem(SAVED_AT) } catch { return false } }
const WHOLE = '2027-01-01T00:00:00.000Z', againOnce = account => { try { return account.made < WHOLE && !account.storage.getItem(SAVED_AT) } catch { return false } }
const HALF = 'This file was saved before its key was whole, so people see another number for you here. If you still have your persona in the other browser, save the file there once more, and bring in that one.'

const endNow = once(async () => {
    box.querySelector('#end-now').disabled = true
    const left = current().drive ? ['Deleted. What was in your persona is gone from this browser. What it kept before your persona, if you left it out, is still here.', ' ', 'It is still in your Google Drive.'] : null
    await letGo()
    try { if (await inOneTab(async () => { const known = await told; if ((await fromOld()).some(f => !known.includes(f))) return true; end(current().id) })) { ending(); return status(prog, 'A key from before came into this persona just now, from another tab. If you delete the persona, that key goes too.', 'error') } } catch { box.querySelector('#end-now').disabled = false; return status(prog, 'It could not be deleted whole, so something of it is still in this browser. Load the page again, and delete it once more.', 'error') }
    await bound().catch(() => {}); ways(); box.querySelector('#start')?.focus()
    status(prog, 'Deleted. What was in your persona is gone from this browser. What it kept before your persona, if you left it out, is still here.', left ? 'error' : 'ok'); if (left) tellParts(prog, left)
})

let here = null; try { here = current() } catch { status(prog, 'Your persona cannot be read just now, so this page stops. Load it again.', 'error'); throw new Error('no account') }
if (localStorage.getItem(MOVING) && here?.id === localStorage.getItem(MOVING)) await moveContacts().catch(e => status(prog, e.message, 'error'))
const gone = endedBefore(), swept = sweptBefore()
const fresh = new URLSearchParams(location.search).get('new')
const toCopy = new URLSearchParams(location.search).has('copy')
const toName = new URLSearchParams(location.search).has('name')
if (fresh !== null) { history.replaceState(null, '', location.pathname); ways(); const d = fresh === 'file' && box.querySelector('details[id="from-file"]'); if (d) { d.open = true; d.querySelector('summary')?.focus() } }
else if (current()) { await area(); if (toName) { history.replaceState(null, '', location.pathname); box.querySelector('#rename')?.click() } else if (toCopy) { history.replaceState(null, '', location.pathname); toWhere() } }
else if (mayOffer(globalThis, { here: true }) && await nothingBefore()) await preview()
else if (!swept && !gone && !list().some(a => a.ends !== 'tab') && await fromBefore().then(old => old && back(old).then(() => true), () => false)) { /* "Welcome back" (#843). Not for somebody who is signed out: their personas stand first, and what is from before is offered inside of each, and after "Start" (#1171) */ }
else ways(swept === 'gone' ? 'This tab\'s persona was removed in another page of it, so this page stopped. What was made in it is gone.' : swept ? 'This tab\'s persona was removed after 14 days unused. What was made in it is gone.' : gone ? `A persona of this browser ended on ${day(gone)}, as you chose. What was made in it is gone. What this browser kept before stays.` : '')

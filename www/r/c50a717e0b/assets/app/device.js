/* app/device.js, with its comments: website/assets/app/device.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, row, saveAs, errorText } from './ui.js'
import { myKeys, contacts, keepNoMore } from './keystore.js'
import { exportContacts } from './people.js'
import { kept } from './badge-keep.js'
import { leaveNote } from '../secret/pass-on.mjs'
import { label, showable } from './kept-names.mjs'

const quiet = f => { try { return f() } catch { return undefined } }
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

export async function left() {
    const all = []
    for (const [name, place] of [['localStorage', () => localStorage], ['sessionStorage', () => sessionStorage]]) quiet(() => { for (let i = 0; i < place().length; i++) if (!(name === 'localStorage' && place().key(i) === 'sg.obs.vid')) all.push(`${name}: ${place().key(i)}`) })
    for (const d of await quiet(() => indexedDB.databases())?.catch(() => []) ?? []) all.push('IndexedDB: ' + d.name)
    for (const c of await quiet(() => caches.keys())?.catch(() => []) ?? []) all.push('Cache: ' + c)
    for (const c of document.cookie.split('; ').filter(Boolean)) all.push('Cookie: ' + c.split('=')[0])
    return all
}
const databases = async () => new Set(['send.sgit.ai.keys', 'send.sgit.ai.google', ...(await quiet(() => indexedDB.databases())?.catch(() => []) ?? []).map(d => d.name)])
const ofPersonas = () => { const ids = [...quiet(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts')).map(a => a.id)) ?? [], ...Object.keys(quiet(() => JSON.parse(localStorage.getItem('send.sgit.ai.acct.tabs'))) ?? {})]; return ids.flatMap(id => [...['keys', 'files', 'google'].map(x => `send.sgit.ai.${x}.${id}`), `send.sgit.ai.keys.${id}.feedback`]) }
const drop = name => new Promise(ok => { const r = quiet(() => indexedDB.deleteDatabase(name)); if (!r) return ok(); r.onsuccess = r.onerror = ok; r.onblocked = () => setTimeout(ok, 1500) })

export async function removeAll() {
    keepNoMore(); const theirs = ofPersonas()
    try { globalThis.SGObs?.forget?.() } catch { /* no counting on this page */ }
    quiet(() => localStorage.setItem('send.sgit.ai.removed', 'now'))
    for (const place of [() => localStorage, () => sessionStorage]) quiet(() => place().clear())
    for (const name of new Set([...await databases(), ...theirs])) await drop(name)
    for (const c of await quiet(() => caches.keys())?.catch(() => []) ?? []) await caches.delete(c).catch(() => {})
    for (const c of document.cookie.split('; ').filter(Boolean)) document.cookie = `${c.split('=')[0]}=; path=/; max-age=0`
    for (let again = 0; again < 8 && (await left()).some(x => x.startsWith('IndexedDB: ')); again++) { await new Promise(ok => setTimeout(ok, 250)); for (const name of await databases()) await drop(name) }
    return left()
}

const HERE_LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''
function backupSays(own, account) {
    const offered = document.querySelector('#backup-offer #save-backup'), lang = `${HERE_LANG}/login/`, bare = own.filter(k => !k.until && k.backup !== true && !k.filed); if (!own.some(k => !k.until)) return ''
    if (!bare.length) return h('p', { id: 'backup-saved' }, 'A backup of your key was saved. This page cannot know if you still have it: look for it first.')
    const gone = h('strong', {}, 'This browser knows of no backup of your key. Without one it is gone for ever, and so is everything encrypted for it.'), inFile = account && bare.some(k => !k.before)
    return h('div', { class: 'sg-danger', id: 'backup-none' }, h('p', {}, gone),
        inFile && account.drive && h('p', { id: 'backup-drive' }, 'This persona is kept in your Google Drive too. This page cannot know if your key is in that copy. Is it? ', h('a', { href: `${HERE_LANG}/login/drive/` }, 'Look there first')),
        inFile ? h('p', {}, h('a', { href: lang, id: 'backup-save', onclick: () => { leaveNote('', 'take') } }, 'Save this persona as a file first'))
            : !account && offered ? h('p', {}, h('a', { href: '#backup-offer', id: 'backup-now', onclick: e => { e.preventDefault(); const d = offered.closest('details'); if (d) { d.open = true; offered.focus() } } }, 'Save a backup of this key first'), '. ', 'That works only now, from this tab.')
            : !account && bare.some(k => k.privateKey?.extractable) ? h('p', {}, h('a', { href: lang, id: 'backup-older' }, 'Save a backup of this key first'), '. ', 'The page that opens offers it, before you bring the key in.')
            : h('p', {}, 'This key cannot get a backup any more. Remove it only if you need nothing that was encrypted for it.'))
}

export function thisDevice({ send, ring, box, counted, identity, tabOnly }) {
    const { ACCESS_TOKEN, TRANSFER } = send.KEYRING_KINDS
    const paused = () => { try { return localStorage.getItem('sg.obs.off') === '1' } catch { return false } }
    async function facts() {
        const there = await left(), all = ring.list(), own = await myKeys.list().catch(() => []), people = await contacts.list().catch(() => []), n = kind => all.filter(e => e.kind === kind).length, vaults = all.length - n(ACCESS_TOKEN) - n(TRANSFER), badges = Object.keys(kept()?.earned ?? {}).length
        const S = await import('./identity-store.mjs').catch(() => null), A = await import('./accounts.mjs'), account = quiet(() => A.current()), others = (quiet(() => A.list()) ?? []).filter(a => a.id !== account?.id).length, tabs = quiet(() => Object.keys(JSON.parse(localStorage.getItem(A.TABS)) ?? {}).filter(id => id !== account?.id).length) ?? 0, old = account && S ? await S.keysCount(S.OLD).catch(() => 0) : 0
        return { backup: backupSays(own, account), own: own.length, people: people.length, ring: all.length, any: own.length + people.length > 0 || there.some(x => x !== 'IndexedDB: send.sgit.ai.keys'), lines: [
            own.length && ['Your own key.', ' What was encrypted for it opens again only with a backup of it.'],
            others && [others === 1 ? `${others} more persona.` : `${others} more personas.`, ' With their keys and contacts. This page has not looked if they have a backup: switch to each one first.'],
            tabs && [tabs === 1 ? 'One persona of another tab.' : `${tabs} personas of other tabs.`, ' With their keys and contacts, also when that tab was closed in the last 14 days. This page has not looked if they have a backup.'],
            old && ['A key from before your persona.', ' This page has not looked if it has a backup.'],
            vaults && [`${count(vaults, 'key', 'keys')} of vaults.`, ' A vault key that is not written down somewhere else is a vault that is lost.'],
            n(TRANSFER) && [`The list of ${count(n(TRANSFER), 'file', 'files')} that you sent.`, ' The links go on working. After this you cannot stop them any more.'],
            n(ACCESS_TOKEN) && [n(ACCESS_TOKEN) > 1 ? `Your ${n(ACCESS_TOKEN)} access keys.` : 'Your access key.', ' Without it you can send only what is free. If you got it as a picture, that picture brings it back, until its end date.'],
            people.length && [`${count(people.length, 'contact', 'contacts')}.`, ''],
            badges && [`${count(badges, 'badge', 'badges')}.`, ''],
            paused() && ['The pause of the counting.', ' Pages count again, until you pause it once more on What this site counts (/about/privacy/).'],
            ['Settings:', ' the server, the colours of the page, the design that you chose for the home page, and small notes of ours.'],
        ].filter(Boolean) }
    }
    const says = h('p', { class: 'progress', role: 'status', id: 'device-says' }), place = h('div', { id: 'device-ask' })
    const start = button('Remove everything from this browser', async () => { start.disabled = true; try { await ask() } finally { start.disabled = false } }, 'danger', { id: 'remove-all' })

    async function ask() {
        const f = await facts(), day = new Date().toISOString().slice(0, 10), title = h('h3', { tabindex: '-1' }, f.any ? 'This will be gone' : 'There is nothing to remove')
        if (!f.any) { place.replaceChildren(h('div', { class: 'card' }, title, h('p', {}, 'This browser keeps nothing of Send.'))); return title.focus() }
        const yes = button('Yes, remove all of it', async () => {
            yes.disabled = no.disabled = true; yes.textContent = 'Removing…'
            done(await removeAll())
        }, 'danger', { id: 'remove-yes' }), no = button('Keep it', () => { place.replaceChildren(); start.focus() }, 'secondary', { id: 'remove-no' })
        place.replaceChildren(h('div', { class: 'card' }, title,
            h('ul', {}, f.lines.map(([what, then]) => h('li', {}, h('strong', {}, what), then))),
            (f.ring > 0 || f.people > 0) && [h('p', {}, h('strong', {}, 'Save a copy first?'), ' Not on this computer, if you do not trust it.'),
                row(f.ring > 0 && button('Save the keyring', () => saveAs(new TextEncoder().encode(ring.exportJson()), `send.sgit.ai-keys-${day}.json`, 'application/json'), 'secondary', { id: 'save-ring' }),
                    f.people > 0 && button('Save the contacts', async () => { try { saveAs(new TextEncoder().encode(await exportContacts()), `send.sgit.ai-contacts-${day}.json`, 'application/json') } catch (e) { says.textContent = errorText(e) } }, 'secondary', { id: 'save-contacts' }))],
            f.backup,
            h('p', {}, 'Nobody can bring it back, and we cannot either: we have no copy.'), row(yes, no)))
        title.focus({ preventScroll: true }); place.scrollIntoView({ block: 'nearest' })
    }
    function done(rest) {
        const title = h('h1', { tabindex: '-1' }, rest.length ? 'Something is left' : 'Everything is removed'), main = box.closest('main') ?? document.body
        main.replaceChildren(h('div', { id: 'removed' }, title,
            rest.length ? [h('p', { class: 'sg-danger' }, 'This browser did not let us remove all of it. Close every other tab of Send, load this page again, and try once more.'), h('ul', {}, rest.map(r => h('li', { class: 'mono' }, r)))]
                : h('p', { class: 'sg-lead' }, 'This browser keeps nothing of Send any more. We looked again to be sure.'),
            h('p', { id: 'count-again' }, 'If you open a page of Send in this browser again, it gets a new random number for counting visits, and a new persona with a key is made. To have none, press "Not here" on the line that says so. You can pause the counting, and read about the persona, on ', h('a', { href: '/about/privacy/' }, 'What this site counts'), '.'),
            h('h2', {}, 'What we cannot remove'),
            h('ul', {}, h('li', {}, 'Files and pictures that you saved: look in the folder for downloads.'),
                h('li', {}, h('strong', {}, 'The history of this browser.'), ' A link to a file has its key in the address. Clear the history too, if somebody else can use this computer.'),
                h('li', {}, 'What you copied: copy something else now.')),
            h('p', {}, h('a', { href: '/' }, 'Go to the first page'))))
        title.focus(); scrollTo(0, 0)
    }
    box.replaceChildren(browserNotes(counted, identity, tabOnly), row(start), says, place)
}

function browserNotes(counted, identity, tabOnly) {
    function list(get) {
        try {
            const store = get(), entries = [], encoder = new TextEncoder()
            for (let i = 0; i < store.length; i++) {
                const key = store.key(i)
                if (key === null) continue
                const value = store.getItem(key)
                if (value === null) continue
                const size = encoder.encode(value).length
                entries.push(h('li', {}, h('strong', {}, label(key)), ' ', h('span', { class: 'muted' }, size + ' B'),
                    showable(key) && h('details', {}, h('summary', {}, 'Storage name'), h('code', { class: 'mono' }, key))))
            }
            return entries.length ? h('ul', {}, entries) : h('p', {}, 'Nothing stored here.')
        } catch { return null }
    }
    const content = h('div', {}), panel = h('details', { id: 'browser-notes', class: 'card' }, h('summary', {}, 'See what this browser keeps'), content)
    panel.addEventListener('toggle', () => {
        if (!panel.open) return content.replaceChildren()
        const counts = h('div', {}), lists = h('div', {}), feedback = h('p', { role: 'status', class: 'muted' })
        function refresh(announce) {
            counts.replaceChildren(keyCounts(counted, identity, tabOnly))
            const browser = list(() => localStorage), tab = list(() => sessionStorage)
            const blocked = () => h('p', {}, 'This browser did not allow a check here.')
            lists.replaceChildren(h('h3', {}, 'In this browser'), browser ?? blocked(),
                h('h3', {}, 'In this tab'), tab ?? blocked())
            if (announce) feedback.textContent = browser && tab ? 'Checked both lists again.' : 'Some settings or notes could not be checked.'
        }
        refresh(false)
        content.replaceChildren(
            counts,
            h('details', {}, h('summary', {}, 'How Send reads settings and notes'),
                h('p', {}, 'This page can read the stored text without asking you first. It measures the text in UTF-8 bytes. It does not open the files listed in it.'),
                h('p', {}, 'The browser gives no date for when each setting or note was saved. Values and unfamiliar names stay hidden.')),
            row(button('Refresh counts and lists', () => refresh(true), 'secondary', { id: 'refresh-notes' })),
            feedback, lists)
    })
    return panel
}

function keyCounts(counted, identity, tabOnly) {
    const title = tabOnly ? 'Keys and contacts in this tab' : identity ? 'Keys and contacts of this persona' : 'Keys and contacts in this browser'
    const line = (label, read, report) => {
        const value = h('strong', {}, '…')
        Promise.resolve().then(read).catch(() => undefined).then(n => {
            if (!value.isConnected) return
            value.textContent = Number.isInteger(n) ? String(n) : 'Count unavailable'
            report?.(n)
        })
        return h('li', {}, h('span', {}, label), value)
    }
    return h('div', { id: 'key-counts' }, h('h3', {}, title),
        h('div', { role: 'status', 'aria-atomic': 'true' }, h('ul', { class: 'list' },
            line('Your keys for opening messages', myKeys.count, counted),
            line('Contacts you can send to', contacts.count))))
}

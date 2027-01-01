/* device.js: "This device" on /keys/: what this browser keeps for Send, and one button that takes all of it out (issue 71). It is for
 * somebody who used a computer that they do not trust any more.
 *
 * send.sgit.ai holds nothing but Send. So nothing is looked up in a list that somebody can forget to add to: all of the storage of this
 * address goes, whatever its name. Then it is looked at once more, and the page says so when something is left. Other tabs of Send go to
 * the first page, because one of them can still show a secret, and because only a tab itself can empty its own notes. */
import { h, button, row, saveAs, errorText } from './ui.js'
import { myKeys, contacts, keepNoMore } from './keystore.js'
import { exportContacts } from './people.js'
import { kept } from './badge-keep.js'

const quiet = f => { try { return f() } catch { return undefined } }        // a browser that lets us keep nothing has nothing to remove
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** The names of everything that is still kept at this address. */
export async function left() {
    const all = []
    for (const [name, place] of [['localStorage', () => localStorage], ['sessionStorage', () => sessionStorage]]) quiet(() => { for (let i = 0; i < place().length; i++) if (!(name === 'localStorage' && place().key(i) === 'sg.obs.vid')) all.push(`${name}: ${place().key(i)}`) })          // a new random number for counting visits, drawn by another tab of Send, is no thing of the person's
    for (const d of await quiet(() => indexedDB.databases())?.catch(() => []) ?? []) all.push('IndexedDB: ' + d.name)
    for (const c of await quiet(() => caches.keys())?.catch(() => []) ?? []) all.push('Cache: ' + c)
    for (const c of document.cookie.split('; ').filter(Boolean)) all.push('Cookie: ' + c.split('=')[0])
    return all
}
/** Firefox before 126 cannot say which databases there are, so the ones of keystore.js and google-keep.mjs are named. */
const databases = async () => new Set(['send.sgit.ai.keys', 'send.sgit.ai.google', ...(await quiet(() => indexedDB.databases())?.catch(() => []) ?? []).map(d => d.name)])
/** What Messages keeps for each persona, for that browser: read before the list of the personas goes. A damaged list never stops the button. */
const ofMessages = () => [...quiet(() => JSON.parse(localStorage.getItem('send.sgit.ai.accts')).map(a => a.id)) ?? [], ...Object.keys(quiet(() => JSON.parse(localStorage.getItem('send.sgit.ai.acct.tabs'))) ?? {})].map(id => `send.sgit.ai.keys.${id}.feedback`)
/** Another tab that uses it lets go when it is asked, see keystore.js. One that does not is told to the person, and not waited for. */
const drop = name => new Promise(ok => { const r = quiet(() => indexedDB.deleteDatabase(name)); if (!r) return ok(); r.onsuccess = r.onerror = ok; r.onblocked = () => setTimeout(ok, 1500) })

/** Takes everything out, and gives what is left: an empty list when all went well. */
export async function removeAll() {
    keepNoMore(); const theirs = ofMessages()
    try { globalThis.SGObs?.forget?.() } catch { /* no counting on this page */ }          // sg-obs v1.6.1 and later: this page sends no visitor number any more, and writes none again
    quiet(() => localStorage.setItem('send.sgit.ai.removed', 'now'))        // so that there is something to clear: the other tabs hear a clear, see theme.js
    for (const place of [() => localStorage, () => sessionStorage]) quiet(() => place().clear())
    for (const name of new Set([...await databases(), ...theirs])) await drop(name)
    for (const c of await quiet(() => caches.keys())?.catch(() => []) ?? []) await caches.delete(c).catch(() => {})
    for (const c of document.cookie.split('; ').filter(Boolean)) document.cookie = `${c.split('=')[0]}=; path=/; max-age=0`
    // A busy browser needs a moment until a database is really gone, and another tab until it has let go. So it looks again before it says that something is left.
    for (let again = 0; again < 8 && (await left()).some(x => x.startsWith('IndexedDB: ')); again++) { await new Promise(ok => setTimeout(ok, 250)); for (const name of await databases()) await drop(name) }
    return left()
}

/** Puts the button on the page. ring: the keyring. */
export function thisDevice({ send, ring, box, counted, identity, tabOnly }) {
    const { ACCESS_TOKEN, TRANSFER } = send.KEYRING_KINDS
    const paused = () => { try { return localStorage.getItem('sg.obs.off') === '1' } catch { return false } }      // the pause of assets/obs/sg-obs.js goes with everything else (Issues__Send #206)
    async function facts() {
        // The place for the keys is there, and empty, as soon as somebody opens this page. That alone is nothing.
        const there = await left(), all = ring.list(), own = await myKeys.list().catch(() => []), people = await contacts.list().catch(() => []), n = kind => all.filter(e => e.kind === kind).length, vaults = all.length - n(ACCESS_TOKEN) - n(TRANSFER), badges = Object.keys(kept()?.earned ?? {}).length
        return { own: own.length, people: people.length, ring: all.length, any: own.length + people.length > 0 || there.some(x => x !== 'IndexedDB: send.sgit.ai.keys'), lines: [
            own.length && ['Your own key.', ' What was encrypted for it opens again only with the backup file and its words.'],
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
            f.own > 0 && h('p', {}, 'Your own key cannot be saved here again. You saved its backup when you made it.'),
            h('p', {}, 'Nobody can bring it back, and we cannot either: we have no copy.'), row(yes, no)))
        title.focus({ preventScroll: true }); place.scrollIntoView({ block: 'nearest' })
    }
    /** The rest of the page still shows what is gone, so it goes too. */
    function done(rest) {
        const title = h('h1', { tabindex: '-1' }, rest.length ? 'Something is left' : 'Everything is removed'), main = box.closest('main') ?? document.body
        main.replaceChildren(h('div', { id: 'removed' }, title,
            rest.length ? [h('p', { class: 'sg-danger' }, 'This browser did not let us remove all of it. Close every other tab of Send, load this page again, and try once more.'), h('ul', {}, rest.map(r => h('li', { class: 'mono' }, r)))]
                : h('p', { class: 'sg-lead' }, 'This browser keeps nothing of Send any more. We looked again to be sure.'),
            h('p', { id: 'count-again' }, 'If you open a page of Send in this browser again, it gets a new random number for counting visits, and you can pause that on ', h('a', { href: '/about/privacy/' }, 'What this site counts'), '.'),
            h('h2', {}, 'What we cannot remove'),
            h('ul', {}, h('li', {}, 'Files and pictures that you saved: look in the folder for downloads.'),
                h('li', {}, h('strong', {}, 'The history of this browser.'), ' A link to a file has its key in the address. Clear the history too, if somebody else can use this computer.'),
                h('li', {}, 'What you copied: copy something else now.')),
            h('p', {}, h('a', { href: '/' }, 'Go to the first page'))))
        title.focus(); scrollTo(0, 0)
    }
    box.replaceChildren(browserNotes(counted, identity, tabOnly), row(start), says, place)
}

/** Read Web Storage only on request. Unknown names may contain user data. */
function browserNotes(counted, identity, tabOnly) {
    const known = new Map([
        ['send.sgit.ai.keyring.v1', 'Keyring for files, vaults and access'],
        ['send.sgit.ai.badges', 'Progress towards badges'],
        ['send.sgit.ai.credit', 'Number at the top, and what was used'],
        ['send.sgit.ai.used-on', 'Whether what you do here is written down'],
        ['send.sgit.ai.used.days', 'What you did here, older days as totals'],
        ['send.sgit.ai.used.worth', 'What you changed on the bill'],
        ['send.sgit.ai.endpoint', 'Server for transfers'],
        ['sgit.send.ui.theme', 'Page colours'],
        ['send.sgit.ai.lang', 'Language of the pages'],
        ['send.sgit.ai.lang-pressed', 'Language that you just pressed, for the next page'],
        ['sgit.send.ui.design', 'Home page design'],
        ['send.sgit.ai.accts', 'Personas saved in this browser, and for one in Google Drive the first letter and the domain of its account'],
        ['send.sgit.ai.acct.here', 'Default persona for new tabs'],
        ['send.sgit.ai.acct.tabs', 'When temporary personas were last used'],
        ['send.sgit.ai.acct.ended', 'Notice that a persona expired'],
        ['send.sgit.ai.acct.tab', 'Temporary persona for this tab only'],
        ['send.sgit.ai.acct.chosen', 'Saved persona chosen for this tab'],
        ['send.sgit.ai.acct.out', 'Keep this tab signed out'],
        ['send.sgit.ai.acct.swept', 'Notice that a temporary persona was removed'],
        ['send.sgit.ai.first.closed', 'The line about your key was closed in this tab'],
        ['send.sgit.ai.first.no', 'You wanted no key here'],
        ['send.sgit.ai.first.new', 'Your key is new, and nobody has it yet'],
        ['send.sgit.ai.pass-on', 'Note for the next page'],
        ['send.sgit.ai.api-base', 'Alternative source for the Send API'],
        ['send.sgit.ai.acct.moving-contacts', 'Reminder to finish moving contacts'],
        ['send.sgit.ai.contact', 'Contact chosen for the next send'],
        ['send.sgit.ai.for', 'Public key chosen for the next send'],
        ['send.sgit.ai.vault-to-open', 'Vault on its way to the page Vaults'],
        ['send.sgit.ai.try-in-step', 'The trial of a persona that keeps itself in step with Google Drive'],
        ['send.sgit.ai.try-drive', 'Google Drive trial in this tab'],
        ['send.sgit.ai.feedback-on', 'Messages is set up'],
        ['send.sgit.ai.messages-look', 'Messages beside the page: open or closed, and its width'],
        ['send.sgit.ai.answered', 'Questions in Admin that were answered from here'],
        ['send.sgit.ai.recorder', 'The timeline in Admin records'],
        ['send.secret.done', 'Step to count after making or opening a secret'],
        ['sg.obs.off', 'Pause for counting visits'],
        ['sg.obs.vid', 'Browser number for counting visits'],
        ['sg.obs.who', 'Choice about counting signed-in visits']
    ])
    // Only fixed names get a disclosure. For identity entries show the purpose alone.
    function label(key) {
        const scoped = /^send\.sgit\.ai\.acct\.[A-Za-z0-9_-]{22}\/(.+)$/.exec(key)
        if (scoped?.[1] === 'send.sgit.ai.keyring.v1') return 'Keyring for one persona'
        if (scoped?.[1] === 'send.sgit.ai.removed') return 'Record of items removed from one persona'
        if (/^send\.sgit\.ai\.rec\.\d+\.[a-z0-9]+$/.test(key)) return 'One visit of a page, for the timeline in Admin'
        if (/^send\.sgit\.ai\.used\.\d{4}-\d\d-\d\d$/.test(key)) return 'What you did here on one day'
        return known.get(key) ?? 'Other entry'
    }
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
                    known.has(key) && h('details', {}, h('summary', {}, 'Storage name'), h('code', { class: 'mono' }, key))))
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

/** Count records without loading names or key material. The store follows this tab’s identity.
 * Each refresh has its own nodes, so a late answer cannot replace a newer count. */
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

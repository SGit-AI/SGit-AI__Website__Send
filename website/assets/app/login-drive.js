/* login-drive.js: /login/drive/, an identity kept in the person's own Google Drive (Issues__Send #605 piece E). A page of its own, which may reach Google
 * Drive (policy [server, drive]: policy.js narrows it at run time, as on /send/), so that /login/, which writes and reads the unencrypted identity file, reaches nobody (security round 252).
 * Behind personasInDrive(), one switch. What passes between this page and /login/ goes by this browser's own stores of the
 * identity (identity-store.mjs, accounts.mjs), never by an address; this page never writes an identity to a file. */
import { h, button, status, sure } from './ui.js'
import * as base from './google.js'
import { madeUpName } from './made-up-name.mjs'
import { googleButton } from './google-button.js'
import { personasInDrive } from './personas-in-drive.mjs'
import { current, start, end, setDrive, RING, REMOVED } from './accounts.mjs'
import { TO_DRIVE, db, done, keysIn, contactsIn, alreadyHere, keepNew, whatCame, tellParts } from './identity-store.mjs'

const box = document.getElementById('drive-page')
const HERE_LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''          // '/pt' on /pt/login/drive/: the way back stays in the language of this page (#637)
const DRIVE_RISK = 'The file has your keys in it, and it is not encrypted. Google can read it, and so can whoever gets into your Google account, and our other sites that share this sign-in. Whoever reads it can be you. The Drive app on a computer can copy it to its disk as a plain file, and a file in Drive can be shared by mistake.'
const risk = () => h('p', { class: 'muted', id: 'drive-risk' }, DRIVE_RISK, ' ', h('a', { href: `${HERE_LANG}/learn/security/#persona-in-drive`, id: 'which-sites' }, 'Which sites, and how to take it back'))
const driveOn = async () => personasInDrive()
/** Safari opens the window of Google only in the press itself, not after anything was waited for. So google.js comes with the page, draw() waits for a sign-in that this browser kept (#658), and asking is the first thing that a press does. */
let begun = null
const askGoogle = () => { const p = base.signIn({ onClosed: () => { const at = box.querySelector('#drive-says'); if (at) status(at, 'The Google window looks closed. If you closed it, press the button again.') } }); p.catch(() => {}); return p }
async function driveTools() {
    const asked = begun ?? (base.isSignedIn() ? null : askGoogle()); begun = null
    const [own, F, D, { loadApi }] = await Promise.all([import('./google-identity.mjs'), import('./identity-file.mjs'), import('./drive-identity.mjs'), import('./api.js')]), google = { ...base, ...own }
    await asked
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
        setDrive(account.id, await t.D.keepInDrive({ send: t.send, google: t.google, mine, name })); await draw({ said: `Kept in your Google Drive too. On another device, choose "${TO_DRIVE}" on the first page of your persona.` }); if ((await keysIn(account.keys)).some(k => k.before)) box.querySelector('#drive-says')?.append(' ', 'Your key from before is not in it: it stays in this browser only.')          // #843 B: never in Drive (security)
        import('./badge-keep.js').then(m => m.earn('key-holder')).catch(() => {})          // kept in Drive, the key would outlive this browser: Key holder (the conductor)
    } catch (e) { tell(e.message) } }
    const inStep = async () => { try {
        tell('Bringing it in step with your Google Drive…', 'ok'); const t = await driveTools(), r = await t.D.sync({ send: t.send, google: t.google, mine: await mineNow(t, account), fileId: account.drive.fileId })
        await keepFromDrive(t, account, r.file); setDrive(account.id, { fileId: account.drive.fileId, revision: r.revision }); await draw({ said: 'In step with your Google Drive.' })
    } catch (e) { tell(e.message); if (e.code === 'EKEYS') says.after(choose()) } }
    /** The keys in Drive are not this browser's: never merged, so the person chooses, and both ways say what they cost (conductor, after security). */
    const choose = () => h('div', { id: 'keys-choice' }, h('p', {}, 'The persona in your Google Drive has other keys than this one. Choose which to keep:'),
        h('p', { class: 'row-actions' }, button("Put this browser's persona in my Google Drive", mineWins, 'secondary', { id: 'keys-mine' }), button('Take the one in my Google Drive as another persona', theirsToo, 'secondary', { id: 'keys-theirs' })))
    const mineWins = async () => { try {
        if (!sure("Write this browser's persona over the one in your Google Drive? A device that uses the one in Drive keeps its own copy, but is no longer in step, and what was sent to its key does not open here. The one in your Drive stays in its version history for a while.")) return          // Drive keeps earlier revisions of a file (security round 255)
        const t = await driveTools(), r = await t.D.overwrite({ send: t.send, google: t.google, mine: await mineNow(t, account), fileId: account.drive.fileId })
        setDrive(account.id, { fileId: account.drive.fileId, revision: r.revision }); await draw({ said: "Your Google Drive has this browser's persona now." })
    } catch (e) { tell(e.message) } }
    const theirsToo = async () => { try {
        const t = await driveTools(), { text, revision } = await t.google.readIdentity(account.drive.fileId), fileId = account.drive.fileId
        if (await bring(t, text, tell, { fileId, revision })) setDrive(account.id, null)          // only once the one in Drive is in, beside it: this one stays in this browser only (security round 255)
    } catch (e) { tell(e.message) } }
    const offDrive = async () => { try {
        if (!sure('Delete this persona from your Google Drive? It stays in this browser. Other devices that use it from Drive keep their own copy, and are no longer in step. Copies already synced to a disk, or shared, stay.')) return
        const t = await driveTools(); await t.google.deleteIdentity(account.drive.fileId); setDrive(account.id, null); await draw({ said: 'Deleted from your Google Drive. It is kept only in this browser now.' })
    } catch (e) { tell(e.message) } }
    return h('section', { id: 'drive', 'aria-labelledby': 'h-drive' }, h('h3', { id: 'h-drive' }, 'Google Drive'),
        account.drive ? h('p', { id: 'drive-kept' }, 'Kept in your Google Drive too.') : h('p', {}, 'Keep this persona in your own Google Drive too, to use it on your other devices.'),
        risk(),
        h('p', { class: 'row-actions' }, ...(account.drive ? [button('Bring it in step now', inStep, 'secondary', { id: 'drive-sync' }), button('Keep it only in this browser', offDrive, 'secondary', { id: 'off-drive' })] : [button(TO_DRIVE, toDrive, 'secondary', { id: 'to-drive' })])), says)
}
/** The first page: a new persona, kept in Google Drive from its first minute. It is made here first, with its key, so that nothing is lost when the Google window is closed or blocked:
 *  then it is a persona of this browser, and the page offers Drive once more. */
async function startInDrive() {
    const tell = (t, kind = 'error') => status(box.querySelector('#drive-says'), t, kind), press = box.querySelector('#start-drive'); press.disabled = true
    try {
        tell('Making your persona…', 'ok'); start('never', { name: madeUpName() }); begun = askGoogle()          // the persona first, so that the sign-in is kept with it
        const [{ firstKey }, { loadApi }] = await parts(); await firstKey(await loadApi())
    } catch (e) { begun = null; press.disabled = false; return tell(e.message) }
    await draw(); box.querySelector('#to-drive')?.click()
}
const parts = () => Promise.all([import('./mykey.js'), import('./api.js')])

/** The first page: an identity of this person from their Google Drive, as a new identity of this browser that stays in step with it. */
async function fromDrive() {
    const says = box.querySelector('#drive-says'), tell = (t, kind = 'error') => status(says, t, kind), place = box.querySelector('#drive-files')
    try {
        tell('Looking in your Google Drive…', 'ok'); const t = await driveTools(), files = await t.google.identityFiles()
        if (!files.length) return tell('There is no persona of Send in this Google Drive yet. You can start one here.', 'ok')
        tell(files.length === 1 ? 'One persona in your Google Drive.' : `${files.length} personas in your Google Drive.`, 'ok')
        place.replaceChildren(...files.map(f => h('li', {}, h('span', { translate: 'no' }, f.name), ' ', button('Use this one', async () => { try { const { text, revision } = await t.google.readIdentity(f.id); await bring(t, text, tell, { fileId: f.id, revision }) } catch (e) { tell(e.message) } }, 'secondary', { 'data-drive-file': f.id }))))
    } catch (e) { tell(e.message) }
}



/** A file from Drive, kept as a new identity of this browser that remembers its file. */
async function bring(t, text, tell, drive) {
    const got = await t.F.read({ send: t.send, text }), twice = await alreadyHere(got.keys.map(k => k.fingerprint))
    if (twice && !sure(`A key in this persona is already in this browser, in ${twice}. Keep a second copy of it, in a new persona?`)) { tell('Nothing was kept.', 'ok'); return false }
    await keepNew(got, { drive })
    await draw({ said: [{ name: got.identity.name }, ' ', 'is here, from your Google Drive:', ' ', ...whatCame(got), 'It stays in step with Drive when you press Bring it in step now.'] })
    return true
}
/** Both at once: the file in Drive for good, then this browser's copy. If Drive cannot be reached, nothing is deleted, and the page says so. */
async function bothGone(account, tell) {
    if (!sure('Delete this persona here and in your Google Drive? Nothing of it can be brought back. Copies already synced to a disk, or shared, stay.')) return
    try { const t = await driveTools(); await t.google.deleteIdentity(account.drive.fileId) } catch (e) { return tell(`Nothing was deleted: ${e.message}`) }
    end(account.id); await draw({ said: 'Deleted, here and in your Google Drive. Copies already synced to a disk, or shared, stay.' })
}

async function draw({ said = '' } = {}) {
    const on = await driveOn(); if (on) await base.ready; const account = current(), says = h('p', { class: 'progress', role: 'status', id: 'drive-says' })
    if (!on) return box.replaceChildren(h('p', { id: 'drive-off' }, 'Keeping a persona in Google Drive is switched off.'),
        account?.drive ? h('p', { id: 'drive-left' }, 'The file of this persona is still in your Google Drive, with its keys. ', h('a', { href: `https://drive.google.com/file/d/${encodeURIComponent(account.drive.fileId)}/view`, target: '_blank', rel: 'noopener noreferrer' }, 'Open it there, and delete it'), '. The persona stays in this browser.') : '', h('p', {}, h('a', { href: `${HERE_LANG}/login/` }, 'Back to your persona')))
    const part = account && account.ends !== 'tab' ? await drivePart(account) : null
    box.replaceChildren(
        part || h('section', { id: 'from-drive-part' }, h('h2', {}, TO_DRIVE), risk(),
            h('h3', {}, 'Start a new persona there'), h('p', {}, googleButton('Continue with Google', startInDrive, { id: 'start-drive' })),
            h('h3', {}, 'I have one there already'), h('p', {}, googleButton('Sign in with Google', fromDrive, { id: 'from-drive' })), h('ul', { id: 'drive-files' }),
            h('h3', {}, 'Or keep it in this browser'), h('p', {}, 'Then no other site and nobody at Google can read it. It is only on this device.'), h('p', { class: 'row-actions' }, h('a', { class: 'btn secondary', href: `${HERE_LANG}/login/`, id: 'browser-instead' }, 'Keep it in this browser instead')),
            h('p', {}, h('a', { href: `${HERE_LANG}/learn/google-drive/`, id: 'why-google' }, 'Why Google Drive?'))),
        part && account.drive ? h('p', { class: 'row-actions' }, button('Delete it here and in Google Drive', () => bothGone(account, t => status(box.querySelector('#drive-says'), t, 'error')), 'danger', { id: 'delete-both' })) : '',
        part ? h('p', {}, h('a', { href: `${HERE_LANG}/login/` }, 'Back to your persona')) : says)          // with no persona yet, "Keep it in this browser instead" leads there
    const line = box.querySelector('#drive-says'); if (Array.isArray(said)) { status(line, '', 'ok'); tellParts(line, said) } else if (said) status(line, said, 'ok')
}
draw()

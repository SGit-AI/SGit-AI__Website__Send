/* login-drive.js: /login/drive/, an identity kept in the person's own Google Drive (Issues__Send #605 piece E). A page of its own, which may reach Google
 * Drive (policy [server, drive]: policy.js narrows it at run time, as on /send/), so that /login/, which writes and reads the unencrypted identity file, reaches nobody (security round 252).
 * Behind personasInDrive(), one switch. What passes between this page and /login/ goes by this browser's own stores of the
 * identity (identity-store.mjs, accounts.mjs), never by an address; this page never writes an identity to a file. */
import { h, button, status, sure } from './ui.js'
import * as base from './google.js'
import { googleButton } from './google-button.js'
import { personasInDrive } from './personas-in-drive.mjs'
import { current, start, end, list, use, setDrive } from './accounts.mjs'
import { takeAsked } from './google-ahead.mjs'
import { tools, mineNow, step } from './drive-step.mjs'
import { offered, isOn, turn, lastStep } from './in-step.mjs'
import { TO_DRIVE, keysIn, alreadyHere, keepNew, whatCame, tellParts } from './identity-store.mjs'

const box = document.getElementById('drive-page')
const HERE_LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''          // '/pt' on /pt/login/drive/: the way back stays in the language of this page (#637)
const DRIVE_RISK = 'The file has your keys in it, and it is not encrypted. Google can read it, and so can whoever gets into your Google account, and our other sites that share this sign-in. Whoever reads it can be you. The Drive app on a computer can copy it to its disk as a plain file, and a file in Drive can be shared by mistake.'
const risk = () => h('p', { class: 'muted', id: 'drive-risk' }, DRIVE_RISK, ' ', h('a', { href: `${HERE_LANG}/learn/security/#persona-in-drive`, id: 'which-sites' }, 'Which sites, and how to take it back'))
const driveOn = async () => personasInDrive()
/** Safari opens the window of Google only in the press itself, not after anything was waited for. So google.js comes with the page, draw() waits for a sign-in that this browser kept (#658), and asking is the first thing that a press does. */
const askGoogle = () => { const p = base.signIn({ onClosed: () => { const at = box.querySelector('#drive-says'); if (at) status(at, 'The Google window looks closed. If you closed it, press the button again.') } }); p.catch(() => {}); return p }
async function driveTools() { const asked = base.isSignedIn() ? null : askGoogle(), t = await tools(base); await asked; return t }
/** Which account, for this browser to show: the first letter and the domain, and no more of it is kept (cl-1.security.semgrep, 30 Dec 2026). '' when Google does not say. */
const whose = t => t.google.whoAmI().then(({ email }) => /^[^@\s]+@[^@\s]+$/.test(email) ? `${[...email][0]}…${email.slice(email.lastIndexOf('@'))}` : '', () => '')
/** The first time: its file, put in Drive. */
async function keepIt(t, account) {
    await (await import('./persona-save.mjs')).wholeKeys(t.send, account.keys)          // with the key that signs and the card, as a saved file has them: else each browser that takes it makes its own, with another number to compare (cl-1.send.qa). Only here, where nothing is in Drive yet: later the whole one may lie there already, and is to be taken from it (cl-1.send.persona, completeKeys)
    const mine = await mineNow(t, account), name = `send-identity-${(account.name || 'identity').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'identity'}-${mine.made.slice(0, 10)}.txt`
    setDrive(account.id, { ...await t.D.keepInDrive({ send: t.send, google: t.google, mine, name }), who: await whose(t) })
    await import('./badge-keep.js').then(m => m.earn('key-holder')).catch(() => {})          // kept in Drive, the key would outlive this browser: Key holder (the conductor)
}
/** In step by itself (#866, step 2): the person's own switch, with what it does beside it. */
function itself(account, now) {
    const on = isOn(account), last = lastStep(account), tick = h('input', { type: 'checkbox', id: 'in-step', checked: on, 'aria-describedby': 'in-step-says' })
    tick.addEventListener('change', () => { turn(account, tick.checked); if (tick.checked) now(); else draw() })          // in the press: it may have to sign in
    return h('div', { id: 'itself' }, h('p', {}, h('label', {}, tick, ' Keep it in step by itself')),
        h('p', { class: 'muted', id: 'in-step-says' }, 'After each send, and when you open Send: what you sent, your contacts and your other keys go to your Google Drive, and what another device added comes here. It needs you to be signed in with Google. Whoever can change the file there can change your contacts here, and which ones say that you compared them.'),
        on && last ? h('p', { class: 'muted', id: 'in-step-last' }, `Last in step on ${new Date(last.at).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}.`) : '')
}
async function drivePart(account) {
    if (account.ends === 'tab' || !await driveOn()) return ''
    const says = h('p', { class: 'progress', role: 'status', id: 'drive-says' }), tell = (t, kind = 'error') => status(says, t, kind)
    const toDrive = async () => { try {
        tell('Putting it in your Google Drive…', 'ok'); await keepIt(await driveTools(), account); await draw({ said: `Kept in your Google Drive too. On another device, choose "${TO_DRIVE}" on the first page of your persona.` }); if ((await keysIn(account.keys)).some(k => k.before)) box.querySelector('#drive-says')?.append(' ', 'Your key from before is not in it: it stays in this browser only.')          // #843 B: never in Drive (security)
    } catch (e) { tell(e.message) } }
    const inStep = async () => { try {
        tell('Bringing it in step with your Google Drive…', 'ok'); await step(await driveTools(), account); await draw({ said: 'In step with your Google Drive.' })
    } catch (e) { tell(e.message); if (e.code === 'EKEYS') says.after(choose(...await compared())) } }
    /** [has this one a key that would go into the file?, has it every key of the one in Drive?]: with all of them and one more, as "Continue with Google" left some until v0.2.75, no key is lost by writing it there (#848). The card says it too: a key whose signing half is only in Drive, or is another one there, would lose it. */
    const compared = async () => {
        const here = new Map((await keysIn(account.keys)).filter(k => !k.until && !k.before).map(k => [k.fingerprint, k])); if (!here.size) return [false, false]
        try { const t = await driveTools(), got = await t.F.read({ send: t.send, text: (await t.google.readIdentity(account.drive.fileId)).text }); return [true, got.keys.length > 0 && got.keys.every(k => here.has(k.fingerprint) && (!k.card && !k.signingKey || k.card === here.get(k.fingerprint).card))] } catch { return [true, false] }
    }
    /** The keys in Drive are not this browser's: never merged, so the person chooses, and both ways say what they cost (conductor, after security). */
    // mine: has this one a key that would go into the file? With none, a press would take the key out of Drive (cl-1.send.qa), so that press is not there; overwrite() refuses it too
    const choose = (mine, all) => h('div', { id: 'keys-choice' }, h('p', {}, all ? 'This browser has every key that is in your Google Drive, and one more. Put this browser\'s persona there: no key is lost.' : mine ? 'The persona in your Google Drive has other keys than this one. Choose which to keep:' : 'The persona in your Google Drive has a key, and this one has none yet.'),
        h('p', { class: 'row-actions' }, mine && button("Put this browser's persona in my Google Drive", () => mineWins(all), all ? '' : 'secondary', { id: 'keys-mine' }), button('Take the one in my Google Drive as another persona', theirsToo, 'secondary', { id: 'keys-theirs' })))
    const mineWins = async all => { try {
        if (!sure(all ? 'Write this browser\'s persona over the one in your Google Drive? It has every key of that one. Another device that uses the one in Drive is then no longer in step, and asks.' : "Write this browser's persona over the one in your Google Drive? A device that uses the one in Drive keeps its own copy, but is no longer in step, and what was sent to its key does not open here. The one in your Drive stays in its version history for a while.")) return          // Drive keeps earlier revisions of a file (security round 255)
        const t = await driveTools(), r = await t.D.overwrite({ send: t.send, google: t.google, mine: await mineNow(t, account), fileId: account.drive.fileId })
        setDrive(account.id, { fileId: account.drive.fileId, revision: r.revision }); await draw({ said: "Your Google Drive has this browser's persona now." })
    } catch (e) { tell(e.message) } }
    const theirsToo = async () => { try {
        const t = await driveTools(), { text, revision } = await t.google.readIdentity(account.drive.fileId), fileId = account.drive.fileId
        const got = await bring(t, text, tell, { fileId, revision }); if (!got) return; setDrive(account.id, null)
        await draw({ said: [{ name: got.identity.name }, ' ', 'is here, from your Google Drive:', ' ', ...whatCame(got), 'It stays in step with Drive when you press Bring it in step now.'] })          // only once the one in Drive is in, beside it: this one stays in this browser only (security round 255)
    } catch (e) { tell(e.message) } }
    const offDrive = async () => { try {
        if (!sure('Delete this persona from your Google Drive? It stays in this browser. Other devices that use it from Drive keep their own copy, and are no longer in step. Copies already synced to a disk, or shared, stay.')) return
        const t = await driveTools(); await t.google.deleteIdentity(account.drive.fileId); setDrive(account.id, null); await draw({ said: 'Deleted from your Google Drive. It is kept only in this browser now.' })
    } catch (e) { tell(e.message) } }
    return h('section', { id: 'drive', 'aria-labelledby': 'h-drive' }, h('h3', { id: 'h-drive' }, 'Google Drive'),
        account.drive ? h('p', { id: 'drive-kept' }, 'Kept in your Google Drive too.') : h('p', {}, 'Keep this persona in your own Google Drive too, to use it on your other devices.'),
        risk(), account.drive && offered() ? itself(account, inStep) : '',
        h('p', { class: 'row-actions' }, ...(account.drive ? [button('Bring it in step now', inStep, 'secondary', { id: 'drive-sync' }), button('Keep it only in this browser', offDrive, 'secondary', { id: 'off-drive' })] : [button(TO_DRIVE, toDrive, 'secondary', { id: 'to-drive' })])), says)
}
/** The way in (#937): Google first, and then who one is. The sign-in stays in this page alone until that is known, so the persona in use keeps its own and is not touched. Google always asks
 *  which account. An account with personas of Send shows them first; in one with none, a new persona is made at once, unless the person said that there is one.
 *  asked: what /login/ noted when it opened the window in its own press. */
let entry = 0
async function enter({ have = false, asked = null } = {}) {
    const mine = ++entry, now = () => mine === entry, tell = (t, kind = 'error') => { if (now()) status(box.querySelector('#drive-says'), t, kind) }
    const answer = base.signIn({ keep: false, another: true, ahead: asked?.state, onClosed: () => tell('The Google window looks closed. If you closed it, press the button again.') })
    tell('Choose a Google account in the window of Google. If it is closed, press Continue with Google here.', 'ok')
    try {
        await answer; const t = await driveTools()
        tell('Looking in your Google Drive…', 'ok'); const files = await t.google.identityFiles(); if (!now()) return
        if (!files.length && !have) return await makeNew(t, asked?.name, tell)
        tell(!files.length ? 'There is no persona of Send in this Google Drive yet. You can start one here.' : files.length === 1 ? 'One persona in your Google Drive.' : `${files.length} personas in your Google Drive.`, 'ok')
        const field = h('input', { type: 'text', id: 'new-name', value: asked?.name || '', placeholder: 'You', maxlength: '40', autocomplete: 'off', spellcheck: 'false' }), place = box.querySelector('#drive-files'), press = f => async e => { const all = place.querySelectorAll('button'); for (const b of all) b.disabled = true; try { await f() } catch (x) { tell(x.message) } finally { for (const b of all) b.disabled = false } }
        place.replaceChildren(...files.map(f => { const n = named(f); return h('li', {}, h('span', { translate: 'no' }, n.name), n.day && ' ', n.day && h('span', { class: 'muted' }, `since ${n.day}`), ' ', button('Use this one', press(() => takeOne(t, f, tell)), 'secondary', { 'data-drive-file': f.id })) }),
            h('li', {}, h('label', {}, 'A name for a new one', ' ', field), ' ', button('Make a new persona', press(() => makeNew(t, field.value.trim(), tell)), '', { id: 'make-new' })))
        place.querySelector('button').focus()
    } catch (e) { if (e.why !== 'again') tell(e.message) }
}
/** The name in the name of its file, as toDrive writes it; a file that the person renamed shows its own name. */
const named = f => { const m = /^send-identity-(.+)-(\d{4}-\d\d-\d\d)\.txt$/.exec(f.name ?? ''); return m ? { name: m[1].replaceAll('-', ' '), day: new Date(m[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) } : { name: f.name } }
const toArea = () => location.assign(`${HERE_LANG}/login/`)
/** One that this browser has already is taken as it is, and never as a second copy. */
async function takeOne(t, f, tell) {
    const here = list().find(a => a.drive?.fileId === f.id); if (here) { use(here.id); await base.keepSignIn(); setDrive(here.id, { ...here.drive, who: await whose(t) }); return toArea() }
    const { text, revision } = await t.google.readIdentity(f.id); if (await bring(t, text, tell, { fileId: f.id, revision })) { await base.keepSignIn(); setDrive(current().id, { fileId: f.id, revision, who: await whose(t) }); toArea() }
}
/** Made here, with its key, and then kept in Drive. If Drive fails it is a persona of this browser, and the page says so and offers Drive once more. */
async function makeNew(t, name, tell) {
    tell('Making your persona…', 'ok'); start('never', { name: name || 'You' })          // the one typed, or the one the page showed, never a random name that nobody saw (security)
   ; await base.keepSignIn()
    try {
        const [{ firstKey }, api, store] = await Promise.all([import('./mykey.js'), import('./api.js'), import('./keystore.js')]); await api.rebind(); store.reopen()          // the API was loaded before this persona was there: without this its key went to the persona that was in use before, or outside of any, and none to this one or to its file in Drive (#848)
        await firstKey(t.send); await keepIt(t, current())
    }
    catch (e) { anew = false; await draw(); return status(box.querySelector('#drive-says'), e.message, 'error') }
    toArea()
}

/** A file from Drive, kept as a new identity of this browser that remembers its file. */
async function bring(t, text, tell, drive) {
    const got = await t.F.read({ send: t.send, text }), twice = await alreadyHere(got.keys.map(k => k.fingerprint))
    if (twice && !sure(`A key in this persona is already in this browser, in ${twice}. Keep a second copy of it, in a new persona?`)) { tell('Nothing was kept.', 'ok'); return false }
    await keepNew(got, { drive }); return got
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
    const part = !anew && account && account.ends !== 'tab' ? await drivePart(account) : null
    box.replaceChildren(
        part || h('section', { id: 'from-drive-part' }, h('h2', {}, TO_DRIVE), says, h('ul', { id: 'drive-files' }), risk(),
            h('h3', {}, 'Start a new persona there'), h('p', { id: 'drive-makes' }, 'This makes a new persona, kept in your Google Drive. If one is there already, you choose.'), h('p', {}, googleButton('Continue with Google', () => enter(), { id: 'start-drive' })),
            h('h3', {}, 'I have one there already'), h('p', {}, googleButton('Sign in with Google', () => enter({ have: true }), { id: 'from-drive' })),
            h('h3', {}, 'Or keep it in this browser'), h('p', {}, 'Then no other site and nobody at Google can read it. It is only on this device.'), h('p', { class: 'row-actions' }, h('a', { class: 'btn secondary', href: `${HERE_LANG}/login/${anew && account ? '?new' : ''}`, id: 'browser-instead' }, 'Keep it in this browser instead')),
            h('p', {}, h('a', { href: `${HERE_LANG}/learn/google-drive/`, id: 'why-google' }, 'Why Google Drive?'))),
        part && account.drive ? h('p', { class: 'row-actions' }, button('Delete it here and in Google Drive', () => bothGone(account, t => status(box.querySelector('#drive-says'), t, 'error')), 'danger', { id: 'delete-both' })) : '',
        part ? h('p', {}, h('a', { href: `${HERE_LANG}/login/` }, 'Back to your persona')) : '')          // with no persona yet, "Keep it in this browser instead" leads there
    const line = box.querySelector('#drive-says'); if (Array.isArray(said)) { status(line, '', 'ok'); tellParts(line, said) } else if (said) status(line, said, 'ok')
}
/** ?new: "A new persona", also with one in this tab, which stays as it is (#937). */
let anew = new URLSearchParams(location.search).has('new'); if (anew) history.replaceState(null, '', location.pathname)
const asked = takeAsked()
if (asked && anew && personasInDrive()) { await draw(); enter({ have: asked.have, asked }) } else draw()

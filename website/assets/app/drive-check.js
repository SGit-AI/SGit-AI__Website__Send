/* drive-check.js: /admin/drive-check/, the first step of the page of files (Issues__Send #657), and the trial of 605 piece E: does drive.file show, on a second device, the files that
 * Send made on another one? It signs in (google.js, the token kept as google-keep.mjs says) and lists them, joined with what this identity sent (drive-list.mjs). It changes nothing in
 * Drive. A name is shown to the person and goes nowhere else. A file that Send did not make is only named, apart. */
import * as google from './google.js'
import { listMine } from './google-identity.mjs'
import { loadApi, settings } from './api.js'
import { h, status, button, bytesLabel } from './ui.js'
import { leaveNote } from '../secret/pass-on.mjs'
import { join, realName, canOpen } from './drive-list.mjs'

const says = document.getElementById('trial-says'), list = document.getElementById('trial-files'), go = document.getElementById('trial-sign-in')
const sent = loadApi().then(send => settings(send).ring.list({ kind: send.KEYRING_KINDS.TRANSFER })); sent.catch(() => {})          // not waited for here: a press on the button counts from the first moment
const day = t => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }), many = (n, one, more) => n === 1 ? one : `${n} ${more}`

function one(x) {
    const { file, entry, sure } = x, name = realName(x)
    const line = [`Made on ${day(file.createdTime)}`, file.size && bytesLabel(Number(file.size)), file.shared === true ? 'Whoever has its picture or link can open it' : file.shared === false ? 'Not shared' : ''].filter(Boolean).join(' · ')
    const open = canOpen(x) && button('Open', () => { if (leaveNote(entry.value, 'own')) location.href = '/open/'; else status(says, 'This browser keeps no notes, so the file cannot be handed to the page that opens it.', 'error') }, 'secondary', { 'data-open': file.id, 'aria-label': `Open: ${name}` })
    return h('li', { 'data-file': file.id }, h('h3', { translate: 'no' }, name ?? 'An encrypted file'), h('p', {}, line),
        !entry && h('p', { class: 'muted' }, sure ? 'This persona has no key for it. Another persona or another device sent it. To open it, use its picture, or the persona that sent it.' : 'It has the name that Send gives, so it looks like a file of Send. This persona has no key for it.'),
        h('p', { class: 'muted' }, 'In Drive: ', h('span', { translate: 'no' }, file.name)), open && h('p', { class: 'row-actions' }, open))
}
const apart = (id, title, words, names) => names.length ? h('details', { id }, h('summary', {}, title), h('p', {}, words), h('ul', {}, names.map(n => h('li', { translate: 'no' }, n)))) : ''

function draw(files, entries) {
    const { ours, kept, others, identities, missing } = join(files, entries)
    list.replaceChildren(...ours.length ? [h('h2', {}, 'Files that Send made'), h('ul', { class: 'list', id: 'trial-ours' }, ours.map(one))] : [],
        identities ? h('p', { id: 'trial-identities' }, `${many(identities, 'One persona of Send is', 'personas of Send are')} kept in this Drive too.`) : '',
        apart('trial-missing', `Sent from here, and not in this Drive: ${missing.length}`, 'They were deleted, or they are in the Drive of another Google account. We cannot tell which.', missing.map(entry => realName({ entry }))),
        apart('trial-kept', `Kept with Send: ${kept.length}`, 'Encrypted, and shared with nobody. Their names are not known here.', kept.map(f => f.name)),
        apart('trial-others', `Not made by Send: ${others.length}`, 'Other sites of ours share this sign-in, so Google shows their files here too. Send does not open, change or delete them.', others.map(f => f.name)))
    status(says, ours.length ? `${many(ours.length, 'One file', 'files')} that Send made in this Drive.` : 'No file that Send made is in this Drive, or Google does not show them here.', ours.length ? 'ok' : 'error')
}
async function show(signIn) {
    go.disabled = true; status(says, signIn ? 'Signing in with Google…' : 'Looking in your Drive…')
    try {
        if (signIn) await google.signIn({ onClosed: () => status(says, 'The Google window looks closed. If you closed it, press the button again.') })
        const files = await listMine(), entries = await sent; if (google.isSignedIn()) draw(files, entries)
    } catch (e) { list.replaceChildren(); status(says, e.message, 'error') }
    finally { go.disabled = false }
}
if (!google.configured()) { go.disabled = true; status(says, 'Google Drive is not switched on here.', 'error') }
else { go.addEventListener('click', () => show(true)); google.ready.then(() => { if (google.isSignedIn()) show(false) }) }          // signed in on another page already (#658)
google.onChange(() => { if (!google.isSignedIn()) { list.replaceChildren(); status(says, '') } else if (!list.firstChild) show(false) })          // another tab signed out: the names go too

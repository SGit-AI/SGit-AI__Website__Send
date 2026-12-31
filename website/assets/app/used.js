/* used.js: /sent/used/, what somebody used and what is left (Issues__Send #490). For the person alone: it reads the keyring of this browser, asks Google only for who is signed in or presses, and asks our server nothing.
 * Each number says where it comes from, and where we do not know, it says so. "Clear away what has ended" takes entries off the list, after a question that names them: nothing is deleted anywhere else. */
import { loadApi, settings, accountNow } from './api.js'
import { h, button, status, sure } from './ui.js'
import * as google from './google.js'
import { googleButton } from './google-button.js'
import { nameOf } from './sent-list.mjs'
import { ofFiles, ofDrive, ofRoom } from './used-sum.mjs'
import { read as credit, money } from './credit.mjs'

/** Room, rounded as one says it: 640 KB, 3.5 MB, 11.3 GB. */
const room = n => { const [by, unit] = n >= 2 ** 30 ? [2 ** 30, 'GB'] : n >= 2 ** 20 ? [2 ** 20, 'MB'] : [1024, 'KB'], x = n / by; return `${x >= 100 || unit === 'KB' ? Math.ceil(x) : String(Number(x.toFixed(1)))} ${unit}` }
const $ = id => document.getElementById(id), send = await loadApi(), ring = settings(send).ring, K = send.KEYRING_KINDS, files = () => ring.list({ kind: K.TRANSFER })
const line = (words, value, small) => h('div', {}, h('dt', {}, h('span', {}, words), small && h('small', {}, small)), h('dd', {}, value)), many = (n, one, more) => n === 1 ? one : more(n)
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })

function drawFiles(said = '') {
    const u = ofFiles(files()), n = u.over.length
    $('used-now').textContent = String(u.works.length); $('used-says').textContent = u.works.length === 1 ? 'file of yours should still work' : 'files of yours should still work'
    $('used-files').replaceChildren(h('dl', {},
        line('The room they take', room(u.room), u.unsized ? many(u.unsized, 'For one of them we do not know the size.', x => `For ${x} of them we do not know the size.`) : 'As you chose them. Encrypted they are a little larger.'),
        line('With no end date, or none that we know', String(u.noEnd)), line('Ended, or stopped by you', String(n))),
        u.soon.length ? h('h3', {}, many(u.soon.length, 'One file ends this week', x => `${x} files end this week`)) : '', u.soon.length ? h('ul', { class: 'used-soon' }, u.soon.map(s => h('li', {}, h('b', { translate: 'no' }, s.name), ' ', h('span', { class: 'muted' }, day(s.ends))))) : '',
        n ? h('p', { class: 'row-actions' }, button(many(n, 'Clear away the one that has ended', x => `Clear away the ${x} that have ended`), clear, 'secondary', { id: 'used-clear' })) : '', h('p', { class: 'progress', role: 'status', id: 'used-files-says', tabindex: '-1' }))
    if (said) { status($('used-files-says'), said, 'ok'); $('used-files-says').focus() }
}
async function clear() {
    const over = ofFiles(files()).over, names = over.map(e => `- ${nameOf(e)}`); if (!over.length) return drawFiles()
    const all = (names.length > 12 ? [...names.slice(0, 11), `- and ${names.length - 11} more`] : names).join('\n')
    if (!sure(over.length === 1 ? `Take this file off your list?\n\n${all}\n\nIt does not open any more already. Nothing is deleted anywhere else.` : `Take these ${over.length} files off your list?\n\n${all}\n\nThey do not open any more already. Nothing is deleted anywhere else.`)) return
    const a = accountNow(), A = a?.drive ? await import('./accounts.mjs') : null          // in a persona kept in Drive, a removal travels (#605 piece E)
    for (const e of over) { ring.remove(e.id); A?.removed(a.storage, 'sent', e.id) }
    drawFiles(many(over.length, 'One file is off your list.', x => `${x} files are off your list.`))
}

const says = $('used-drive-says'), offer = () => $('used-drive').replaceChildren(h('p', {}, 'Sign in, and this page adds up what Send keeps in your Google Drive, and how much room is left.'), h('p', {}, googleButton('Sign in with Google', () => look(true), { id: 'used-sign-in' })))
async function look(press) {
    try {
        if (press) { status(says, 'Signing in with Google…'); await google.signIn({ onClosed: () => status(says, 'The Google window looks closed. If you closed it, press the button again.') }) }
        status(says, 'Looking in your Google Drive…')
        const own = await import('./google-identity.mjs'), [list, quota] = await Promise.all([own.listMine(), own.roomLeft().catch(() => null)]); if (!google.isSignedIn()) return offer()
        const d = ofDrive(list, files()), r = ofRoom(quota)
        $('used-drive').replaceChildren(h('dl', {},
            line(many(d.made, 'One file that Send made', x => `${x} files that Send made`), room(d.room), 'Also files that another persona or another device sent.'),
            d.personas ? line('Personas of Send', String(d.personas)) : '', d.others ? line(many(d.others, 'One file of another site of ours', x => `${x} files of other sites of ours`), room(d.othersRoom), 'They share this sign-in. Send does not touch them.') : '',
            r?.bin ? line('In the bin of your Drive', room(r.bin), 'It takes room until you empty the bin.') : '', line('Room left in your Google account', !r ? 'We do not know' : r.left === null ? 'No limit' : room(r.left), !r ? 'Google did not say.' : r.left === null ? 'Google names none.' : `Of ${room(r.limit)}, for all that you keep at Google. With a work or school account it can be the room of all of you.`)),
            r?.limit ? h('meter', { class: 'used-room', min: '0', max: '1', value: String(Math.min(1, r.used / r.limit)), 'aria-label': 'How full your Google account is' }) : '')
        status(says, '')
    } catch (e) { if (e.why === 'again') return; if (!google.isSignedIn()) offer(); status(says, e.message, 'error') }
}

const keys = ring.list({ kind: K.ACCESS_TOKEN })
$('used-keys').replaceChildren(...keys.length ? [h('dl', {}, keys.map(k => line(h('span', { translate: 'no' }, k.label || 'Without a name'), 'We do not know', `Uses left, for ${new URL(k.endpoint).host}`))), h('p', { class: 'muted' }, 'Only our server knows how many uses are left, and this page does not ask it yet.')]
    : [h('p', {}, 'You have none, and you need none to send through your own Google Drive or in a picture.')])
$('used-credit').textContent = `${money(credit().left)} left.`
drawFiles()
if (!google.configured()) $('used-drive').replaceChildren(h('p', {}, 'Google Drive is not switched on here.'))
else { offer(); google.ready.then(() => { if (google.isSignedIn()) look() }); google.onChange(() => { if (google.isSignedIn()) look(); else { offer(); status(says, '') } }) }          // another tab signed out: the numbers go too
addEventListener('storage', e => { if (!e.key || e.key.endsWith('send.sgit.ai.keyring.v1')) drawFiles() })

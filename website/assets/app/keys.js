/* keys.js: the person's own key (mykey.js), and the keyring on this device. Every key this site made or was given, with a kind on each so a vault key is
 * never mistaken for a read key. Export moves it to a password manager; nothing here is uploaded anywhere. */
import { loadApi, ringOf, accountNow } from './api.js'
import { $, h, saveAs, button, copyButton, status, failed, sure } from './ui.js'
import { myKey } from './mykey.js'
import { earn } from './badge-keep.js'
import { quietLine, shelf } from './badge-shelf.js'
import { thisDevice } from './device.js'
import { leaveNote, takeNote } from '../secret/pass-on.mjs'

const send = await loadApi()
const ring = ringOf(send)
const K = send.KEYRING_KINDS
const KIND = { [K.VAULT_KEY]: ['Vault keys', 'read and write; never share, never put in a page'], [K.READ_KEY]: ['Read keys', 'whoever has this can read everything in the vault, and change nothing'], [K.TRANSFER]: ['Transfers sent', 'where each one is, its key, and the secret that can delete it'], [K.ACCESS_TOKEN]: ['Access keys', 'who may upload, per server'] }
const el = { box: $('#keys'), prog: $('#progress') }
let mine                                                                    // how many keys of their own; not known until the browser said it
render()
const imported = /^#imported-(\d+)$/.exec(location.hash)
if (imported) { history.replaceState(null, '', location.pathname); status(el.prog, `Imported ${imported[1]} ${imported[1] === '1' ? 'entry' : 'entries'}.`, 'ok') }
const newBadges = quietLine($('#my-key'), { shelf: '#badges' }), drawShelf = shelf($('#badge-shelf'), $('#badge-part'))
const ownKey = () => myKey({ send, name: accountNow()?.name ?? '', identity: !!accountNow(), tabOnly: accountNow()?.ends === 'tab', given: accountNow() ? null : takeNote(['backup'])?.sealed ?? null, box: $('#my-key'), counted: n => { mine = n; says() }, saved: () => { newBadges(earn('key-holder')); drawShelf() } })
if (accountNow() && (await import('./sealed-key.mjs')).hasFile(accountNow().storage)) (await import('./mykey-legacy.js')).legacyKey({ send, box: $('#my-key'), account: accountNow(), done: ownKey })          // #605: a key sealed with words from before is opened once and moved, or replaced
else ownKey()

thisDevice({ send, ring, box: $('#this-device'), accountKeys: accountNow() ? () => mine : null, tabOnly: accountNow()?.ends === 'tab' })

function render() {
    const all = ring.list()
    says()
    if (!all.length) return el.box.replaceChildren(h('p', {}, 'The keyring is empty. When you send a file, make a vault or set an access key, the key goes here.'))
    el.box.replaceChildren(...Object.entries(KIND).flatMap(([kind, [title, note]]) => {
        const es = all.filter(e => e.kind === kind)
        return es.length === 0 ? [] : [h('h3', {}, `${title} `, h('span', { class: 'muted' }, `(${es.length})`)), h('p', { class: 'muted' }, note), h('ul', { class: 'list' }, es.map(entry))]
    }))
}
/** Whoever has nothing here is told that first, and is not offered to save or forget it. */
function says() {
    const none = !ring.list().length
    for (const id of ['#about-ring', '#export', '#clear']) $(id).classList.toggle('hidden', none)
    $('#kept').textContent = none && mine === 0 ? 'This browser keeps no keys for you yet.' : ''
    $('#kept').classList.toggle('hidden', !$('#kept').textContent)
}

function entry(e) {
    const value = h('span', { class: 'mono secret' }, e.value), when = (e.created || '').slice(0, 16).replace('T', ' ')
    const reveal = button('Reveal', () => { value.classList.toggle('secret'); reveal.textContent = value.classList.contains('secret') ? 'Reveal' : 'Hide' })
    const forget = button('Forget', () => { if (sure('Forget this entry on this device? There is no other copy unless you exported one.')) { ring.remove(e.id); render() } }, 'danger', { 'data-remove': e.id })
    const stop = button('Revoke transfer', () => revoke(e, stop), 'danger', { 'data-revoke': e.id })
    // A sent file: what a person wants to copy is its link. Its key is beside that only when it was handed over apart. A stopped link is no use to anybody.
    const apart = e.link && !e.link.endsWith(e.value) && e.value.split('/')[1]
    // Its picture is made again here only when the key itself is kept (keys-picture.js); a key encrypted with six words or for one person is not, so that picture cannot be made (Issues__Send #418)
    const bare = apart && /^[\w-]{43}$/.test(apart), place = h('div', { class: 'keys-picture-place' })
    const make = !e.revoked && bare && button('Make the picture', async () => { make.disabled = true; try { const got = (await import('./keys-picture.js')).makePicture(e); if (got) place.replaceChildren(got.node) } catch (err) { failed(el.prog, err); make.disabled = false } }, '', { id: `make-picture-${e.id}` })
    const locked = !e.revoked && apart && !bare && h('span', { class: 'muted' }, 'It was encrypted with six words or for one person, so its picture cannot be made again here. ', copyButton(`${e.link}/${apart}`, 'Copy the link with the encrypted key'))
    const copies = e.revoked ? [] : e.link ? [make || '', copyButton(e.link, apart ? 'Copy the address' : 'Copy link'), apart && h('span', { class: 'muted' }, 'The address alone opens nothing.'), apart && copyButton(apart, 'Copy key'), locked || '', place] : [copyButton(e.value, 'Copy')]
    return h('li', {}, h('strong', {}, e.label), ' ', e.revoked && [h('span', { class: 'sg-status sg-status-absent' }, `stopped on ${new Date(e.revoked).toLocaleDateString('en-GB', { dateStyle: 'long' })}`), ' '], h('span', { class: 'muted' }, when + (e.endpoint ? ' · ' + new URL(e.endpoint).host : '')), h('br'), value, ' ',
        h('span', { class: 'row-actions' }, reveal, copies, e.link && !e.revoked && (apart ? button('Open', () => { if (leaveNote(e.value, 'own')) location.href = '/open/'; else open(e.link, '_blank', 'noopener') }) : h('a', { class: 'btn secondary', href: e.link, target: '_blank', rel: 'noopener' }, 'Open')), e.deleteSecret && stop, forget))
}

async function revoke(e, pressed) {
    const tokens = ring.list({ kind: K.ACCESS_TOKEN }).filter(t => t.endpoint === e.endpoint)
    if (!tokens.length) { status(el.prog, 'Revoking needs the access key for ' + e.endpoint + '; set it in Settings.', 'error'); return }
    try {
        pressed.disabled = true
        await new send.SendTransfers({ endpoint: e.endpoint, accessToken: tokens[0].value }).remove(e.transferId, e.deleteSecret)
        ring.update(e.id, { revoked: new Date().toISOString(), deleteSecret: null })
        status(el.prog, `Revoked ${e.label}: the server deleted it. The link opens nothing any more.`, 'ok'); render()
    } catch (err) { failed(el.prog, err); pressed.disabled = false }
}

$('#export').addEventListener('click', () => saveAs(new TextEncoder().encode(ring.exportJson()), `send.sgit.ai-keys-${new Date().toISOString().slice(0, 10)}.json`, 'application/json'))
$('#import').addEventListener('change', async () => {
    const f = $('#import').files[0]; if (!f) return
    // The page starts again, because its policy names the servers that the keyring has an access key for.
    try { location.hash = 'imported-' + ring.importJson(await f.text()); location.reload() } catch (err) { status(el.prog, err.message, 'error') }
})
$('#clear').addEventListener('click', () => { if (sure('Forget the whole keyring on this device? Export it first if any of it matters. Your own key, at the top of this page, stays.')) { ring.clear(); render() } })

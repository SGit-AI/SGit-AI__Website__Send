/* kept-page.js: /kept/, what Send keeps for a person, and where: this browser, their Google Drive, vaults (Issues__Send #509). Owner: cl-2.send.drive.
 * It only looks. This browser is read at once and nobody is asked; Google and the server of a vault are asked only after a press, each for itself. It lists no single file: that is /drive/ and /sent/.
 * What is in this browser comes from kept.mjs, which reads all of the storage of this address, so what nobody wrote a line for is still there, as "Other entry". */
import { loadApi, settings } from './api.js'
import { h, button, status, bytesLabel, failed } from './ui.js'
import * as google from './google.js'
import { googleButton } from './google-button.js'
import { inBrowser, grouped } from './kept.mjs'
import { vaultRows } from './vault-list.mjs'

const $ = id => document.getElementById(id), many = (n, one, more) => n === 1 ? one : more(n)
const send = await loadApi(), cfg = settings(send), K = send.KEYRING_KINDS

// ---------- this browser ----------
const GROUP = {
    keys: ['The list of what you sent, and other keys', 'Not encrypted here. It has the key of each file that you sent, of your vaults, and your access keys.'],
    own: ['Your own key, and your contacts', 'What somebody encrypted for you opens with this key.'],
    persona: ['Personas', 'Which ones are here, and which one a tab uses.'],
    files: ['Files that you keep here', 'Encrypted. They open with the key of your persona.'],
    google: ['Your sign-in with Google', 'Encrypted, with its key beside it. It goes when you sign out.'],
    messages: ['Messages to our agents', 'What you wrote is encrypted with your own key.'],
    way: ['On the way to another page', 'Small notes that the next page takes, and that go then or with the tab.'],
    vaults: ['Pieces of vaults that you opened', 'Encrypted. With them a vault opens faster the next time.'],
    did: ['What you did here', 'For you alone: your badges, the number at the top, and what it was used for.'],
    count: ['Counting visits', 'One number that says nothing about you. You can pause it.'],
    settings: ['Settings', 'The language, the colours, the server.'],
    other: ['Something that this page does not know', 'It lies at the address of Send, and we have no words for it. Its name stays hidden, because it could say something about you.']
}
const STORES = { mine: n => many(n, '1 key', x => `${x} keys`), contacts: n => many(n, '1 contact', x => `${x} contacts`), entries: n => many(n, '1 file', x => `${x} files`), things: n => many(n, '1 entry', x => `${x} entries`), pieces: n => many(n, '1 piece', x => `${x} pieces`), bytes: () => null }
const inside = holds => holds && Object.entries(holds.stores).map(([name, n]) => (STORES[name] ?? STORES.things)(n)).filter(Boolean)
const sizeOf = e => e.size === null ? 'Size not known' : bytesLabel(e.size)
let turn = 0
async function browser() {
    const now = ++turn, { entries, blocked } = await inBrowser(), usage = await navigator.storage?.estimate?.().then(e => e.usage, () => null) ?? null; if (now !== turn) return
    const list = grouped(entries), text = entries.reduce((n, e) => n + (e.size ?? 0), 0), open = new Set([...document.querySelectorAll('#kp-browser details[open]')].map(d => d.dataset.group))
    $('kp-total').textContent = entries.length ? bytesLabel(Math.max(text, usage ?? 0)) : 'Nothing yet'
    $('kp-browser').replaceChildren(...list.map(g => h('li', {}, h('details', { 'data-group': g.group, open: open.has(g.group) },
        h('summary', {}, h('span', {}, h('strong', {}, GROUP[g.group][0])), h('b', {}, g.unsized === g.entries.length ? String(g.entries.length) : bytesLabel(g.size)), h('small', {}, GROUP[g.group][1])),
        h('ul', {}, g.entries.map(e => { const has = inside(e.holds); return h('li', {}, h('span', {}, h('span', {}, e.label), h('span', { class: 'muted' }, has?.length && e.size === null ? '' : sizeOf(e))),
            has?.length ? h('small', {}, has.flatMap((x, i) => i ? [' · ', h('span', {}, x)] : [h('span', {}, x)])) : '', e.where === 'tab' ? h('small', {}, 'In this tab only') : '', e.persona ? h('small', {}, 'Of one persona') : '', e.name ? h('small', {}, h('code', { translate: 'no' }, e.name)) : '') }))))))
    status($('kp-browser-says'), blocked.length ? blocked.includes('databases') && blocked.length === 1 ? 'This browser does not say which databases it has. We looked at the ones that we know.' : 'This browser did not let us look at all of it.' : '')
}

// ---------- Google Drive ----------
const DRIVE = {
    file: [n => many(n, 'One file that you sent', x => `${x} files that you sent`), 'Encrypted. Also files that another persona or another device sent.'],
    kept: [n => many(n, 'One file that you keep', x => `${x} files that you keep`), 'Encrypted, and shared with nobody.'],
    persona: [n => many(n, 'One persona', x => `${x} personas`), 'Not encrypted: it has its keys in it, so that it opens on another device. Google could read it.'],
    preview: [n => many(n, 'One preview', x => `${x} previews`), 'Encrypted: a small picture of a large file.'],
    other: [n => many(n, 'One file that Send did not make', x => `${x} files that Send did not make`), 'Made with the same sign-in. It may not be encrypted.'],
    bin: [n => many(n, 'One file in the bin', x => `${x} files in the bin`), 'Google deletes it for good after 30 days there.']
}
const says = $('kp-drive-says')
const offer = () => { $('kp-of-drive').textContent = 'Not asked yet'; $('kp-drive').replaceChildren(h('p', {}, google.isSignedIn() ? button('Look in my Google Drive', look, 'secondary', { id: 'kp-look' }) : googleButton('Sign in with Google', look, { id: 'kp-sign-in' }))) }
async function look() {
    try {
        if (!google.isSignedIn()) { status(says, 'Signing in with Google…'); await google.signIn({ onClosed: () => status(says, 'The Google window looks closed. If you closed it, press the button again.') }) }
        status(says, 'Looking in your Google Drive…')
        const [own, view] = await Promise.all([import('./google-identity.mjs'), import('./drive-view.mjs')]), files = await own.listAll(); if (!google.isSignedIn()) return offer()
        const [, ...groups] = view.groups(view.rows(files, cfg.ring.list({ kind: K.TRANSFER })))
        $('kp-drive').replaceChildren(groups.length ? h('ul', { class: 'kp-list' }, groups.map(g => h('li', { class: 'kp-line', 'data-kind': g.kind }, h('strong', {}, DRIVE[g.kind][0](g.n)), h('b', {}, bytesLabel(g.bytes)), h('small', {}, DRIVE[g.kind][1])))) : h('p', {}, 'Nothing of ours is in this Google Drive.'),
            h('p', { class: 'row-actions' }, button('Look again', look, 'secondary', { id: 'kp-look' })))
        $('kp-of-drive').textContent = groups.length ? bytesLabel(groups.reduce((n, g) => n + g.bytes, 0)) : 'Nothing yet'; status(says, '')
    } catch (e) { if (e.why === 'again') return; offer(); status(says, e.message, 'error') }
}

// ---------- vaults ----------
const hostOf = at => { try { return new URL(at).host } catch { return '' } }
async function measure(e, at, press) {
    press.disabled = true; status(at, 'Asking the server how large it is…')
    try {
        await send.vault.ready(); const sg = send.vault.client({ endpoint: e.endpoint, accessToken: '' })          // reading needs no access key, so none goes along. The name of a branch is given, so that the API writes none into this browser
        const v = e.kind === K.READ_KEY ? await send.vault.openReadOnly(sg, e.value) : await send.vault.openVault(sg, e.value, { cloneBranch: 'only-looks' }), files = await send.vault.listAll(v), size = files.reduce((n, f) => n + (Number(f.size) || 0), 0)
        status(at, files.length ? many(files.length, `One file, ${bytesLabel(size)}. Older versions of it are not in this number.`, n => `${n} files, ${bytesLabel(size)}. Older versions of them are not in this number.`) : 'It is empty.', 'ok'); press.remove(); browser()          // the library kept pieces of this vault here: they stand on this page too
    } catch (err) { press.disabled = false; failed(at, err) }
}
function vaults() {
    const list = vaultRows(cfg.ring.list().filter(e => e.kind === K.VAULT_KEY || e.kind === K.READ_KEY), K); $('kp-of-vaults').textContent = list.length ? String(list.length) : 'None here'
    $('kp-vaults').replaceChildren(...list.length ? list.map(([e, reader]) => {
        const at = h('p', { class: 'progress', role: 'status' }), own = e.endpoint === cfg.endpoint
        return h('li', { 'data-vault': '' }, h('div', { class: 'kp-line' }, h('strong', { translate: 'no' }, e.label), h('b', {}, e.kind === K.VAULT_KEY ? 'Read and change' : 'Only read'),
            h('small', {}, h('span', { translate: 'no' }, [e.vaultId, hostOf(e.endpoint)].filter(Boolean).join(' · ')))),
            own ? button('How large is it?', ev => measure(reader ?? e, at, ev.currentTarget), 'secondary', { 'aria-label': `How large is it: ${e.label}` }) : h('small', {}, 'It is on another server than the one in Settings, so this page does not ask it.'), at)
    }) : [h('li', { class: 'kp-line' }, h('span', {}, 'This browser has the key of no vault.'), h('a', { href: '/vaults/' }, 'Vaults'))])
}

$('kp-again').addEventListener('click', async () => { await browser(); vaults(); status($('kp-browser-says'), $('kp-browser-says').textContent || 'Looked again just now.', 'ok') })
await browser(); vaults()
if (!google.configured()) { $('kp-of-drive').textContent = 'Not switched on'; $('kp-drive').replaceChildren(h('p', {}, 'Google Drive is not switched on here.')) } else { offer(); google.ready.then(() => { if ($('kp-sign-in')) offer() }); google.onChange(() => { offer(); status(says, '') }) }
addEventListener('storage', () => { browser(); vaults() })

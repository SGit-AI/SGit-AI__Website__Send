/* drive-page.js: /drive/, what lies in somebody's own Google Drive, of Send and of our other sites (Issues__Send #509, #74). Owner: cl-1.send.drive.
 * It shows and, at a press with a question before it, puts a file into the bin, takes it out, or deletes one of the hidden folder (Dinis Cruz, 31 December 2026: "see (and manage) what is already there").
 * Google is asked by who is signed in, or after a press, and a file is fetched only at a press. Our server is asked nothing.
 * What stands in a name or in a file is put in as text and never as markup, because somebody else may have written it. A private key is never drawn: drive-view.mjs. */
import { loadApi, settings } from './api.js'
import { h, button, status, bytesLabel, saveAs, sure } from './ui.js'
import { icon } from './icons.mjs'
import * as google from './google.js'
import { googleButton } from './google-button.js'
import { current, list as personas } from './accounts.mjs'
import { canOpen } from './drive-list.mjs'
import { rows, groups, pick, covered, hex, asText, Cover } from './drive-view.mjs'
import * as secret from './google-hidden.mjs'
import { leaveNote } from '../secret/pass-on.mjs'

const $ = id => document.getElementById(id), HERE_LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? '', says = $('dv-says'), side = $('dv-side'), wide = matchMedia('(min-width: 900px)')
const when = t => Number.isNaN(Date.parse(t)) ? '' : new Date(t).toLocaleString(document.documentElement.lang.startsWith('pt') ? 'pt-PT' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }), many = (n, one, more) => n === 1 ? one : more(n)
const KIND = { all: ['All of it', 'drive'], file: ['Files of Send', 'file'], kept: ['Kept with Send', 'file'], persona: ['Personas', 'people'], preview: ['Previews', 'look'], other: ['Other sites of ours', 'browser'], hidden: ['Hidden folder', 'secret'], bin: ['In the bin', 'bin'] }
const SUB = { file: 'Encrypted, made by Send', kept: 'Encrypted, only for you' }, ONE = { file: 'An encrypted file', kept: 'A file that you keep', persona: 'A persona of Send', preview: 'The preview of a large file', other: 'A file of another site of ours', hidden: 'In the hidden folder of our apps', bin: 'In the bin of your Drive' }
const send = await loadApi(), entries = () => settings(send).ring.list({ kind: send.KEYRING_KINDS.TRANSFER }), MOST = 1024 * 1024, FIRST = 256
let seen = null, hidden = null, all = [], show = { kind: 'all', words: '', order: 'new' }, open = null, own = null, turn = 0, era = 0          // seen: the files of the Drive, hidden: those of the hidden folder; null while nobody looked. era: goes up when it is signed out, so that an answer that was on its way then is dropped

const nameOf = r => r.name ?? ONE[r.kind === 'bin' ? 'file' : r.kind], mineOf = async () => own ??= await import('./google-identity.mjs')
const fact = (words, value, set = {}) => value === '' || value == null ? '' : h('div', {}, h('dt', {}, words), h('dd', set, value))

// --- the list ----------------------------------------------------------------------------------------------------
function draw() {
    const g = groups(all, hidden ? ['hidden'] : []), list = pick(all, show); if (!g.some(x => x.kind === show.kind)) { show.kind = 'all'; return draw() }
    $('dv-total').textContent = bytesLabel(g[0].bytes); $('dv-count').textContent = many(g[0].n, 'One file in all', n => `${n} files`); const bin = g.find(x => x.kind === 'bin'); $('dv-binned').textContent = bin ? `And ${bytesLabel(bin.bytes)} in the bin` : ''
    $('dv-kinds').replaceChildren(...g.map(x => h('button', { type: 'button', 'data-kind': x.kind, 'aria-pressed': String(x.kind === show.kind), onclick: () => { show.kind = x.kind; shut(); draw(); $('dv-kinds').querySelector(`[data-kind=${x.kind}]`)?.focus() } },
        icon(KIND[x.kind][1]), h('span', {}, KIND[x.kind][0]), h('small', {}, `${x.n} · ${bytesLabel(x.bytes)}`))))
    $('dv-list').replaceChildren(...list.map(r => h('li', { 'data-file': r.file.id }, h('button', { type: 'button', class: 'dv-row', 'aria-expanded': String(open === r.file.id), onclick: () => open === r.file.id ? shut(true) : look(r) },
        icon(KIND[r.kind][1]), h('span', {}, h('b', { translate: r.name === null ? null : 'no' }, nameOf(r)), h('small', {}, h('span', {}, SUB[r.kind] ?? ONE[r.kind]), ' · ', h('span', { translate: 'no' }, when(r.file.createdTime)))), h('span', { class: 'dv-size', translate: 'no' }, r.file.size ? bytesLabel(Number(r.file.size)) : '')))))
    $('dv-none').hidden = list.length > 0; $('dv-none').textContent = show.kind === 'hidden' && !hidden?.length ? 'The hidden folder is empty: none of our apps keeps anything there.' : all.length ? 'Nothing here has those words.' : 'There is nothing of Send in this Google Drive yet.'
    for (const x of document.querySelectorAll('#dv-find p')) x.hidden = all.length < 2
}
function shut(back = false) { const was = open; open = null; turn++; side.replaceChildren(); side.hidden = true; for (const b of document.querySelectorAll('.dv-row[aria-expanded=true]')) b.setAttribute('aria-expanded', 'false'); if (back) document.querySelector(`[data-file="${was}"] .dv-row`)?.focus() }
/** On a wide screen what a file is stands beside the list, on a narrow one under its row. */
function place() { const li = open && document.querySelector(`[data-file="${open}"]`); if (li && !wide.matches) li.append(side); else $('dv-two').append(side) }
wide.addEventListener('change', place)

// --- one file ----------------------------------------------------------------------------------------------------
function look(r) {
    shut(); open = r.file.id; const f = r.file, b = document.querySelector(`[data-file="${open}"] .dv-row`), prog = h('p', { class: 'progress', role: 'status', id: 'dv-one-says' }), inside = h('div', { id: 'dv-inside' }), mark = f.appProperties ?? {}
    b?.setAttribute('aria-expanded', 'true')
    const can = canOpen(r) && r.kind === 'file', save = !isMe(r)
    side.replaceChildren(h('h2', { id: 'dv-one', tabindex: '-1', translate: r.name === null ? null : 'no' }, nameOf(r)), h('p', {}, about(r)), r.kind === 'persona' && whose(r) || '',
        h('dl', {}, fact('Size', f.size ? bytesLabel(Number(f.size)) : '', { translate: 'no' }), fact('Made', when(f.createdTime), { translate: 'no' }), fact('Changed', f.modifiedTime && f.modifiedTime !== f.createdTime ? when(f.modifiedTime) : '', { translate: 'no' }),
            fact('Who can get it', f.shared === true ? 'Whoever has its link' : f.shared === false ? 'Only you' : ''), h('div', { class: 'dv-long' }, h('dt', {}, 'Name in Drive'), h('dd', { translate: 'no' }, f.name)), r.of && fact('Belongs to', nameOf(r.of), { translate: 'no' })),
        h('p', { class: 'row-actions dv-do' }, button('Look inside', () => within(r, inside, prog), can ? 'secondary' : '', { id: 'dv-look' }), can && button('Open', () => { if (leaveNote(r.entry.value, 'own')) location.href = '/open/'; else status(prog, 'This browser keeps no notes, so the file cannot be handed to the page that opens it.', 'error') }, '', { id: 'dv-open' }),
            save && button('Save a copy', () => copyOf(r, prog), 'secondary', { id: 'dv-save' }), away(r, prog), r.kind === 'persona' && (isHere(r) ? h('a', { class: 'btn secondary', href: `${HERE_LANG}/login/drive/` }, 'The page of your persona') : h('a', { class: 'btn secondary', href: `${HERE_LANG}/login/` }, 'User area'))),
        prog, inside, h('details', {}, h('summary', {}, 'What Google keeps about it'), h('dl', { class: 'dv-raw' }, fact('id', f.id, { translate: 'no' }), fact('mimeType', f.mimeType, { translate: 'no' }), ...Object.entries({ ...f.properties, ...mark }).map(([k, v]) => h('div', {}, h('dt', { translate: 'no' }, k), h('dd', { translate: 'no' }, String(v))))),
            r.kind !== 'hidden' && h('p', {}, h('a', { href: `https://drive.google.com/file/d/${encodeURIComponent(f.id)}/view`, target: '_blank', rel: 'noopener noreferrer' }, 'See it in Google Drive'))))
    side.hidden = false; place(); $('dv-one').focus({ preventScroll: wide.matches })
}
/** A Drive can hold several personas, and /login/drive/ is about the one of this tab (cl-1.send.persona). */
const isHere = r => current()?.drive?.fileId === r.file.id
const whose = r => isHere(r) ? null : h('p', { id: 'dv-whose' }, personas().some(a => a.drive?.fileId === r.file.id) ? 'This is not the persona of this tab. It is in this browser too: change to it at the top of the page.' : 'This is not the persona of this tab. You can bring it into this browser in your user area.')
const about = r => r.kind === 'persona' ? 'Your name, your keys, your contacts and what you sent. It is not encrypted: whoever can read this Drive can be this persona.'
    : r.kind === 'kept' ? 'You keep it with Send, encrypted. Google has neither its name nor its key.'
    : r.kind === 'preview' ? 'A small picture of a large file, encrypted too. It is shown before somebody downloads the file.'
    : r.kind === 'other' ? 'Another site of ours made it, with the same sign-in.'
    : r.kind === 'hidden' ? 'One of our apps keeps it in the folder that Google does not show you. Google does not say which app.'
    : r.kind === 'bin' ? 'Google deletes it for good after 30 days in the bin.'
    : r.entry ? 'Encrypted. This persona has its key, and Google does not.' : r.sure ? 'Encrypted. This persona has no key for it: another persona or another device sent it.' : 'It has the name that Send gives, so it looks like a file of Send. This persona has no key for it.'

const askOf = r => r.kind === 'hidden' ? secret.ask : undefined, isMe = r => r.kind === 'persona' || r.file.appProperties?.kind === 'send-identity'
/** Files that this page cannot name as encrypted by Send. In the bin, one of Send has no name here (null), or an entry. */
const strange = r => r.kind === 'other' || r.kind === 'hidden' || r.kind === 'bin' && r.name !== null && !r.entry
async function within(r, box, prog) {
    const mine = ++turn, here = () => mine === turn && open === r.file.id; status(prog, 'Getting it from your Google Drive…'); box.replaceChildren()
    try {
        const m = await mineOf(), locked = r.kind === 'file' || r.kind === 'kept' || r.kind === 'preview' || r.kind === 'bin' && r.name === null || !!r.entry, { bytes, whole } = await m.peek(r.file.id, locked ? FIRST : MOST, askOf(r)), text = locked ? null : asText(bytes, !whole); if (!here()) return
        const drawn = text !== null || isMe(r) ? inWords(r, text ?? '', whole) : asBytes(r, bytes.subarray(0, FIRST), whole && bytes.length <= FIRST); status(prog, ''); box.replaceChildren(...drawn)
    } catch (e) { if (here()) status(prog, e.message, 'error'); doors() }
}
function asBytes(r, bytes, whole) {
    const table = h('pre', { class: 'dv-hex', translate: 'no', tabindex: '0', role: 'group', 'aria-label': 'The first bytes of the file' }, hex(bytes).map(l => h('span', {}, h('i', {}, l.at), ` ${l.bytes.padEnd(47)}  `, h('b', {}, l.text), '\n')))
    return [h('h3', {}, whole ? 'All of its bytes' : 'Its first bytes'), h('p', {}, strange(r) ? 'This page does not know this kind of file, so it shows it as it lies there.' : 'This is what Google has: encrypted. Without the key nobody can read it.'), table]
}
function inWords(r, text, whole) {
    const kind = isMe(r) ? 'persona' : 'other'; let json
    try { json = JSON.parse(kind === 'persona' && !text.startsWith('{') ? text.slice(text.indexOf('\n{') + 1) : text); json = json && typeof json === 'object' ? covered(json, kind) : null } catch { json = null /* not JSON, cut off, or deeper than a browser goes */ }
    if (json) return [h('h3', {}, 'What it holds'), h('p', {}, kind === 'persona' ? 'Private keys, and the keys of what you sent, are not shown here.' : 'What sounds like a secret is covered. Press to see it.'), h('div', { class: 'dv-tree' }, tree(json, true))]
    if (kind === 'persona') return [h('p', { class: 'sg-warn' }, whole ? 'This file cannot be read as a persona, so nothing of it is shown.' : 'This persona is too large to look at here. Its own page can bring it in.')]          // never as text: its keys would stand there
    if (/^\s*[[{]/.test(text)) return [h('p', { class: 'sg-warn' }, whole ? 'Too deep, or damaged, to show safely here: this page could not cover what sounds like a secret in it. You can save a copy.' : 'Too large to show safely here: this page could not cover what sounds like a secret in it. You can save a copy.')]          // never uncovered (cl-1.security.semgrep)
    const place = h('div', {}, h('p', {}, 'This is a text, and this page cannot tell if there is a secret in it.'), button('Show the text', () => { const pre = h('pre', { class: 'dv-text', translate: 'no', tabindex: '0', role: 'group', 'aria-label': 'The text of the file' }, text); place.replaceChildren(pre); pre.focus() }, 'secondary', { id: 'dv-text' }))
    return [h('h3', {}, whole ? 'What it holds' : 'How it begins'), place]
}
function tree(x, top = false) {
    const leaf = v => v instanceof Cover ? cover(v) : h('span', { class: 'dv-leaf', translate: 'no' }, v === null ? '·' : String(v))
    if (x instanceof Cover || x === null || typeof x !== 'object') return leaf(x)
    const list = Object.entries(x), line = ([k, v]) => { const deep = v && typeof v === 'object' && !(v instanceof Cover), n = deep ? Object.keys(v).length : 0
        return h('li', {}, deep && n ? later(Array.isArray(x) ? String(Number(k) + 1) : k, n, v, top && n < 8 && !Array.isArray(v)) : [h('b', { translate: 'no' }, Array.isArray(x) ? String(Number(k) + 1) : k), ' ', deep ? h('span', { class: 'muted' }, 'empty') : leaf(v)]) }
    return h('ul', {}, list.slice(0, 200).map(line), list.length > 200 && h('li', { class: 'muted' }, `And ${list.length - 200} more here.`))
}
/** A branch is drawn when it is opened: a persona can hold thousands of lines. */
function later(name, n, v, now) { const d = h('details', { open: now }, h('summary', {}, h('b', { translate: 'no' }, name), ' ', h('small', {}, String(n)))), fill = () => { if (d.open && d.children.length === 1) d.append(tree(v)) }; d.addEventListener('toggle', fill); fill(); return d }
function cover(c) {
    if (!c.may) return h('span', { class: 'dv-cover' }, 'there, and not shown')
    const b = h('button', { type: 'button', class: 'dv-cover', onclick: () => { const full = h('span', { class: 'dv-leaf', translate: 'no', tabindex: '-1' }, typeof c.value === 'object' ? JSON.stringify(c.value) : String(c.value)); b.replaceWith(full); full.focus() } }, 'Covered. Show it'); return b
}
async function copyOf(r, prog) {
    const mine = turn; status(prog, 'Getting it from your Google Drive…')
    try { const blob = await (await mineOf()).fetchAll(r.file.id, askOf(r)); if (mine !== turn) return; saveAs(blob, r.file.name, r.file.mimeType || undefined); status(prog, strange(r) ? 'Saved to this device.' : 'Saved, encrypted, as Google has it.', 'ok') }
    catch (e) { if (mine === turn) status(prog, e.message, 'error'); doors() }
}

// --- managing: each after a question that names it -----------------------------------------------------------------
/** What can be done with it. A persona has its own page for that, and a preview goes with its file. */
function away(r, prog) {
    const name = nameOf(r), act = (words, question, f, said) => button(words, async () => {
        if (question && !sure(question)) return; const mine = turn; status(prog, 'Asking Google…')
        let end = said, kind = 'ok'          // what it came to is always said, also when another file was pressed in the meantime, and when the new list does not come (cl-1.send.qa)
        try { await f(await mineOf()) } catch (e) { if (!e.done) { if (mine === turn) status(prog, e.message, 'error'); else { status(says, `${name}: ${e.message}`, 'error'); says.focus() } return doors() } end = e.message; kind = 'error' }
        try { await again(end, kind) } catch { shut(); status(says, end, kind); says.focus(); doors() }
    }, 'secondary', { id: 'dv-away' })
    if (r.kind === 'file' || r.kind === 'preview' && !r.of) return act('Stop it, and put it in the bin', `Stop "${name}" for everybody, and put it in the bin of your Google Drive?\n\nWhoever has its picture or link cannot get it any more. What somebody saved already stays with them.`, async m => {
        const gone = await google.remove(r.file.id), small = !r.file.properties?.preview || await google.remove(r.file.properties.preview).then(() => true, () => false)
        if (r.entry) settings(send).ring.update(r.entry.id, { label: `${name} (taken back)`, revoked: new Date().toISOString(), link: null }); const but = words => { throw Object.assign(new Error(words), { done: true }) }          // the main thing is done, and this is what is left
        if (gone.binned === false) but('It is stopped, but Google did not put it in the bin. You can do that in Google Drive.'); if (!small) but('The file is stopped. Its preview, a small picture of it, is not: stop that too, under Previews.')
    }, 'It is stopped, and in the bin of your Google Drive.')
    if (r.kind === 'other') return act('Put it in the bin', `Put "${name}" in the bin of your Google Drive?\n\nAnother site of ours made it, and may need it. Google keeps it in the bin for 30 days, and you can take it back until then.`, m => m.bin(r.file.id, true), 'It is in the bin of your Google Drive.')
    if (r.kind === 'kept') return act('Put it in the bin', 'Put this file in the bin of your Google Drive?\n\nYou keep it with Send, and this page does not know its name. Google keeps it in the bin for 30 days, and you can take it back until then.', m => m.bin(r.file.id, true), 'It is in the bin of your Google Drive.')
    if (r.kind === 'bin') return act('Bring it back', '', m => m.bin(r.file.id, false), 'It is back in your Google Drive.')
    if (r.kind === 'hidden') return act('Delete it for good', `Delete "${name}" from the hidden folder?\n\nThe app of ours that made it may need it. Google has no bin for this folder: it is gone at once, and nobody can bring it back. You can save a copy first.`, () => secret.destroy(r.file.id), 'It is deleted from the hidden folder.')
}
async function again(said, kind = 'ok') { const mine = era, files = google.isSignedIn() && seen ? await (await mineOf()).listAll() : seen, h2 = secret.isOpen() ? await secret.list() : hidden; if (mine !== era) return; seen = files; hidden = h2; fresh(); status(says, said, kind); says.focus(); doors() }

// --- signing in --------------------------------------------------------------------------------------------------
function fresh() {
    all = rows(seen ?? [], entries(), hidden ?? []); shut(); const any = !!(seen || hidden); $('dv-in').hidden = !any; $('dv-door').hidden = !!seen
    if (any) draw(); else $('dv-total').textContent = $('dv-count').textContent = $('dv-binned').textContent = ''
}
/** Where a sign-in has ended, its button is there again. The list stays as it was seen. */
function doors() { if (!google.isSignedIn()) $('dv-door').hidden = false; if (!secret.isOpen()) door() }
/** Signed out here or in another tab: the lists go, out of the page too, and what this page may do in the hidden folder. */
function offer() { era++; seen = hidden = null; secret.forget(); show = { kind: 'all', words: '', order: show.order }; $('dv-words').value = ''; fresh(); for (const x of ['dv-list', 'dv-kinds', 'dv-none']) $(x).replaceChildren(); door() }
async function load(press) {
    let mine = era
    try {
        if (press) { status(says, 'Signing in with Google…'); await google.signIn({ onClosed: () => status(says, 'The Google window looks closed. If you closed it, press the button again.') }) }
        status(says, 'Looking in your Google Drive…'); mine = era; const files = await (await mineOf()).listAll(), more = secret.isOpen() ? await secret.list() : hidden; if (mine !== era) return; if (!google.isSignedIn()) return offer()
        seen = files; hidden = more; fresh(); status(says, ''); doors()
    } catch (e) { if (e.why === 'again') return; if (!google.isSignedIn()) offer(); else doors(); status(says, e.message, 'error') }
}
const hides = $('dv-hidden-says'), short = who => who ? `${who[0]}…${who.slice(who.lastIndexOf('@'))}` : ''
function door() { $('dv-hidden-button').replaceChildren(hidden && secret.isOpen() ? h('p', { class: 'muted' }, 'It is open: its files are in the list above, under Hidden folder.') : googleButton('Continue with Google', () => lookIn(), { id: 'dv-hidden-in' })) }
async function lookIn() {
    try {
        status(hides, 'Signing in with Google…'); await secret.lookIn({ onClosed: () => status(hides, 'The Google window looks closed. If you closed it, press the button again.') })
        status(hides, 'Looking in the hidden folder…'); const mine = era, [files, who, me] = await Promise.all([secret.list(), secret.email(), google.isSignedIn() ? google.whoAmI().then(x => x?.email ?? null, () => null) : null])
        if (mine !== era || !secret.isOpen()) { status(hides, ''); return door() }          // signed out in the meantime
        hidden = files; show = { ...show, kind: 'hidden', words: '' }; $('dv-words').value = ''; fresh(); door(); status(hides, who && me && who !== me ? `This is the hidden folder of ${short(who)}, another account than the one of the list.` : '')
        $('dv-kinds').querySelector('[data-kind=hidden]').focus()
    } catch (e) { if (e.why !== 'again') status(hides, e.message, 'error') }
}

$('dv-words').addEventListener('input', e => { show.words = e.target.value; shut(); draw() }); $('dv-order').addEventListener('change', e => { show.order = e.target.value; shut(); draw() }); $('dv-again').addEventListener('click', () => seen ? load() : again('').catch(e => { status(says, e.message, 'error'); doors() }))
if (!google.configured()) $('dv-door').replaceChildren(h('p', {}, 'Google Drive is not switched on here.'))
else { door(); $('dv-button').replaceChildren(googleButton('Sign in with Google', () => load(true), { id: 'dv-sign-in' })); google.ready.then(() => { if (google.isSignedIn()) load() }); google.onChange(() => { if (google.isSignedIn()) load(); else { offer(); status(says, '') } }) }          // another tab signed out: the list goes too

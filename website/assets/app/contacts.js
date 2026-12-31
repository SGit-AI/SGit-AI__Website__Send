/* contacts.js: /contacts/. The public keys of the people and agents that this person sends to. people.js has the rules,
 * keystore.js the place. This page can make no request at all: its policy allows none. A private key that somebody gives here
 * by mistake is taken out of the page at once, and not kept. */
import { loadApi } from './api.js'
import { $, h, saveAs, button, row, status, errorText, sure } from './ui.js'
import { recipientFrom } from './lock.js'
import { inPicture } from './picture.js'
import { unread } from './picture-wrong.js'
import { given, filesIn, mayHold, ADDRESS_SAYS } from '../secret/given.mjs'
import { PEOPLE, TESTS } from './people-to-add.js'
import { allContacts, asRecipient, keepContact, renameContact, removeContact, markCompared, changedKey, keepBoth, lookAlikes, alikeWarning, exportContacts, importContacts, teamIn, testAgent, testWarning, NOT_COMPARED } from './people.js'
import { list as identities } from './accounts.mjs'
import { earn } from './badge-keep.js'
import { quietLine } from './badge-shelf.js'

const send = await loadApi()
/** The fingerprints of the keys of every identity of this browser, asked once: from the key store of each, by name alone. No key is read, and no store is made (issue 649). */
const ours = (async () => {
    const all = new Set()
    try {
        const there = new Set((await indexedDB.databases()).map(d => d.name))
        for (const name of ['send.sgit.ai.keys', ...identities().map(a => 'send.sgit.ai.keys.' + a.id)]) if (there.has(name)) {
            const db = await new Promise((ok, no) => { const r = indexedDB.open(name); r.onupgradeneeded = () => r.transaction.abort(); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error) })
            try { if (db.objectStoreNames.contains('mine')) for (const k of await new Promise((ok, no) => { const r = db.transaction('mine').objectStore('mine').getAllKeys(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })) all.add(k) } finally { db.close() }
        }
    } catch { /* a browser that does not say it: then the line stands there */ }
    return all
})()
const el = { text: $('#key-text'), says: $('#add-says'), fresh: $('#new-one'), people: $('#people'), count: $('#count'), list: $('#list-says'), file: $('#file-says'), team: $('#team-list'), teamSays: $('#team-says') }
const newBadges = quietLine(el.list)
const OURS = 'Send', KIND = { person: 'A person', agent: 'An agent' }
const day = iso => String(iso).slice(0, 10)
const field = (out, kind, ...what) => { out.replaceChildren(...what.flat().filter(Boolean)); out.className = 'field-says ' + kind }
const PRIVATE = 'That was a private key. We took it out of this page and kept nothing. A private key is only for its owner. Ask for the picture of the public key, or for the same as text.'

/** What to say when the name has another key already: both keys, and the two ways on. again(instead, both) tries it again. */
const conflict = (e, r, name, hint, again, more = {}) => [...changedKey(e, r.fingerprint), h('p', {}, hint), keepBoth(name, () => again(null, true)),
    e.same && row(button(`Replace the old key of ${e.other.name}`, () => { if (sure(`Replace the key of ${e.other.name}?\n\nOld: ${e.other.fingerprint}\nNew: ${r.fingerprint}\n\nDo this only when you asked them, on a call or in person.`)) again(e.other.fingerprint) }, 'danger', more))]
const sendTo = fingerprint => {
    try { sessionStorage.setItem('send.sgit.ai.contact', fingerprint) } catch { /* the page then opens with nobody chosen */ }     // not in the address, which a browser keeps
    location.href = `${/^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''}/send/`          // in the language of this page
}

// ---------- add one ----------
let latest = 0, refused = false                             // a slow answer for an earlier key says nothing any more
/** One thing at a time (Issues__Send #844, the drawing that Dinis Cruz approved on 29 December 2026): 'key', a key came and takes the page; 'saved', the contact itself with one large button; '', all of it (one-person.css). */
const main = document.querySelector('main'), saved = $('#saved'), moment = m => { if (m) main.dataset.moment = m; else delete main.dataset.moment; saved.hidden = m !== 'saved' }
/** All of the page again, at a contact when one is meant. */
function whole(print, number = false) {
    moment(''); const at = print && document.querySelector(`[data-contact="${print}"]`); if (!at) return $('#list').scrollIntoView({ block: 'start' })
    at.scrollIntoView({ block: 'nearest' }); if (number) { at.querySelector('.about-key').open = true; at.querySelector('.about-key .compare').focus() } else at.querySelector('h3').focus({ preventScroll: true })
}
async function isSaved(c, all) {
    const sure = c.compared || (await ours).has(c.fingerprint), n = all.length, test = testAgent(c.fingerprint), title = h('h1', { tabindex: '-1', id: 'saved-title' }, `${c.name} is in your contacts`), quiet = (text, id, go) => h('button', { type: 'button', class: 'link', id, onclick: go }, text)
    saved.replaceChildren(h('div', { class: 'one-who' }, h('span', { class: 'one-face', 'aria-hidden': 'true', 'data-letter': [...c.name.trim()][0]?.toUpperCase() ?? '?' }), h('div', {}, title, test ? testWarning(c.fingerprint) : h('p', { id: 'saved-says' }, sure ? 'What you send them now opens only for them.' : 'What you send now opens only for this key. Compare the number with them once, to know that it is theirs.'))),
        alikeWarning(c, lookAlikes(all, c)) || '',          // a name that looks like another one: said here too, before anything is written
        row(button(`Write to ${c.name}`, () => sendTo(c.fingerprint), 'big', { id: 'write-to' })),
        h('p', { class: 'one-quiet' }, h('a', { href: '/keys/' }, 'Give them your key'), !test && quiet('Compare the number', 'saved-number', () => whole(c.fingerprint, true)), quiet(n === 1 ? 'All contacts (1)' : `All contacts (${n})`, 'saved-all', () => whole(c.fingerprint))))
    moment('saved'); scrollTo(0, 0); title.focus({ preventScroll: true })          // on the name, and not on a button: a second Enter must not leave the page
}
function clear() { moment(''); latest++; field(el.says, ''); el.text.removeAttribute('aria-invalid'); el.fresh.classList.add('hidden'); el.fresh.replaceChildren(); return latest }
const wrong = text => { field(el.says, 'error', text); el.text.setAttribute('aria-invalid', 'true') }

async function take(text, from) {
    if (!text.trim() && refused) return                     // the box is empty because we emptied it, and the reason stays on the page
    const mine = clear()
    refused = false
    if (!text.trim()) return
    try {
        const r = await recipientFrom(send, text)
        if (mine === latest) offer(r, from)
    } catch (e) {
        if (mine !== latest) return
        if (e.code === 'EPRIVATE') { el.text.value = ''; refused = true }
        wrong(e.code === 'EPRIVATE' ? PRIVATE : errorText(e))
    }
}
el.text.addEventListener('input', () => take(el.text.value, /#\s*to\./.test(el.text.value) ? 'their link to receive' : 'a pasted key'))

const chosen = $('#key-picture')
const zone = $('#key-drop'), PASTE = $('#key-paste'), inText = e => !!e.target.closest?.('input:not([type=file]), textarea')
zone.addEventListener('click', e => { if (!e.target.closest('button, input')) chosen.click() }); $('#key-choose').addEventListener('click', () => chosen.click()); $('#key-choose').disabled = false
chosen.addEventListener('change', () => { if (chosen.files.length) takePicture([...chosen.files]) })
/** Dropped or pasted, anywhere on the page. From another window a picture often comes as a piece of a page and not as a file: given.mjs reads both (issue 649). true: it was for us. */
function takeGiven(data, field) {
    const got = given(data); if (field && !got.files.length && !got.images.length) return false          // text for a box goes into that box
    if (got.files.length || got.images.length) { const mine = clear(); el.text.value = ''; filesIn(got).then(files => { if (mine === latest) files.length ? takePicture(files) : wrong(NOT_READ) }, () => { if (mine === latest) wrong(NOT_READ) }) }
    else if (got.address) { clear(); wrong(ADDRESS_SAYS) }
    else if (got.text.trim()) takeText(got.text.trim())
    else return false
    return true
}
const NOT_READ = 'This picture did not come along. Press "Copy the picture" where it is, and then "Paste" here.'
function takeText(text) { el.text.value = text; $('#by-text').open = true; take(text, 'a pasted key') }
const over = on => zone.classList.toggle('over', on)
document.addEventListener('dragover', e => { e.preventDefault(); over(mayHold(e.dataTransfer, inText(e))) })
document.addEventListener('dragleave', e => { if (!e.relatedTarget) over(false) })
document.addEventListener('drop', e => { over(false); if (takeGiven(e.dataTransfer, inText(e)) || !inText(e)) e.preventDefault() })
document.addEventListener('paste', e => { if (takeGiven(e.clipboardData, inText(e))) e.preventDefault() })
if (navigator.clipboard?.read) {          // a press, for whoever has no Ctrl and V, and reads only then
    PASTE.hidden = false
    PASTE.addEventListener('click', async () => {
        const mine = clear(), clip = await import('./clip.js'); let got; try { got = await clip.copied() } catch { if (mine === latest) wrong(clip.REFUSED); return }
        if (mine !== latest) return
        if (got.files.length) takePicture(got.files); else if (got.address) wrong(ADDRESS_SAYS); else if (got.text) takeText(got.text); else wrong(clip.NONE)
    })
}
async function takePicture(files) {
    chosen.value = ''; el.text.value = ''
    const mine = clear()
    if (files.length > 1) return wrong('That was more than one file. Choose one picture at a time.')
    field(el.says, '', 'Looking at the picture, in this browser…')
    try {
        const found = await inPicture(files[0])
        if (mine !== latest) return
        if (found.kind === 'public-key') return await take(found.text, 'a picture')
        if (found.kind === 'card') return await takeCard(found.card, mine)
        wrong(found.kind === 'private-key' ? PRIVATE : found.kind === 'access-key' ? 'This is an access key for sending files, and not the key of a person. Settings takes it.' : found.kind === 'file' ? 'This is the key of a file that somebody sent, and not the key of a person. The page Open takes it.' : found.kind === 'answer' ? 'This is the answer to your key. Drop it in the box at the top of the home page: it keeps the person for you.' : 'There is a secret in this picture, and not a key. Open it on the page Open.')
    } catch (e) { if (mine === latest) wrong(unread(e, 'no key')) }
}
$('#add-form').addEventListener('submit', e => e.preventDefault())
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), bytesOf = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0))
/** A key with a name on it (key-card.mjs): both are signed together, so nobody on the way can put another name on this key. The name is what they call themselves. */
async function takeCard(bytes, mine) {
    const [kc, { myKeys }] = await Promise.all([import('../secret/key-card.mjs'), import('./keystore.js')])
    let read; try { read = await kc.readCard(bytes) } catch (e) { if (mine === latest) wrong(e.message); return }
    const r = await recipientFrom(send, await send.keys.publicKeyText(read.encryptKey)), own = (await myKeys.list().catch(() => [])).some(k => k.fingerprint === r.fingerprint)
    if (mine !== latest) return
    if (own) return wrong('This is your own key. Send this picture to the other person, and drop theirs here.')
    field(el.says, ''); offer({ ...r, compare: read.compare }, 'a key card', { name: read.name, card: b64(bytes) })
}

/** The key was read: now it gets a name, theirs to start with when it came along. One press keeps it. Nobody is asked to compare numbers here (issue 649): it is in the contact, for who wants to. */
function offer(r, from, { name: theirs = '', card = null } = {}) {
    const name = h('input', { id: 'new-name', type: 'text', maxlength: '60', autocomplete: 'off', value: testAgent(r.fingerprint) || theirs, 'aria-describedby': 'new-says' })
    const says = h('div', { id: 'new-says', class: 'field-says', role: 'alert' })
    const keep = async (instead = null, both = false) => {
        try {
            const c = await keepContact(send, r, { name: name.value, from, instead, both, card })
            el.text.value = ''; clear(); $('#by-text').open = false
            await draw(); status(el.list, `${c.name} is in your contacts now.`, 'ok')
            await isSaved(c, await allContacts())
        } catch (e) {
            if (e.code !== 'ENAME') return field(says, 'error', errorText(e.code === 'ENONAME' || e.code === 'EKNOWN' ? { code: 'ENOKEY', message: e.message } : e))
            field(says, 'error', conflict(e, r, name.value, 'We changed nothing. Do you want both? It is clearer when this one has another name. You can also keep both as they are.', keep, { id: 'replace' }))
        }
    }
    el.fresh.replaceChildren(h('div', { class: 'one-card', 'aria-hidden': 'true', 'data-name': theirs }), h('div', { class: 'one-new' }, testWarning(r.fingerprint) || '',
        h('h1', { id: 'new-title' }, theirs ? `A key from somebody who calls themselves ${theirs}` : 'We read the key'),
        h('p', {}, 'Save it, and you can send to them whenever you like.'),
        h('label', { for: 'new-name' }, theirs ? 'Your name for them' : 'Whose key is it? Type a name'), name,
        says, row(button('Save this contact', () => keep(), 'big', { id: 'keep' }), button('Not now', () => { el.text.value = ''; clear(); $('#by-text').open = false; $('#key-choose').focus() }, 'secondary', { id: 'not-now' })),
        h('details', { class: 'under', id: 'new-key' }, h('summary', {}, 'About this key'), h('dl', { class: 'kv' }, h('dt', {}, 'Fingerprint'), h('dd', { class: 'mono', id: 'new-print' }, r.fingerprint), h('dt', {}, 'The longer text'), h('dd', { class: 'mono compare' }, r.compare)))))
    name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); keep() } })
    el.fresh.classList.remove('hidden'); const typing = document.activeElement === el.text; moment('key'); scrollTo(0, 0); if (!name.value || typing) name.focus({ preventScroll: true })
}

// ---------- the people and agents that anybody can add ----------
/** Their public keys came with this page. The same rules as for every other contact, and adding one is not comparing. */
let addedAt = -1e9          // the second press of a double click falls on "Send something", which stands there then: it is not meant
function ready(p, all, test) {
    const here = all.find(c => c.fingerprint === p.fingerprint), says = h('div', { class: 'field-says', role: 'alert' })
    const add = async (instead = null, both = false) => {
        press.disabled = true
        let r
        try {
            r = await recipientFrom(send, p.key)
            if (r.fingerprint !== p.fingerprint) throw Object.assign(new Error('This key is not the one that it should be. We added nothing.'), { code: 'EFINGERPRINT' })
            await keepContact(send, r, { name: p.name, from: `send.sgit.ai, ${test ? 'the key of a test agent' : 'their key as published on GitHub'}`, instead, both })
            status(el.list, `${p.name} is in your contacts now.`, 'ok')
        } catch (e) {
            press.disabled = false
            if (e.code === 'ENAME') return field(says, 'error', conflict(e, r, p.name, p.kind === 'person' ? 'We changed nothing. Look at their key on GitHub first, and ask them. You can also keep both.' : 'We changed nothing. An agent gets a new key when it starts again, so look at its key on GitHub first. You can also keep both.', add))
            if (e.code !== 'EKNOWN') return field(says, 'error', errorText(e))                    // added in another tab: then it is here, as they wanted
        }
        addedAt = performance.now(); await draw(); $(`[data-ready="${p.fingerprint}"] .btn`)?.focus()
    }
    const press = here ? button('Send something', () => { if (performance.now() - addedAt > 500) sendTo(p.fingerprint) }, 'secondary', { 'aria-label': `Send something to ${here.name}` })
        : button('Add to my contacts', () => add(), '', { 'aria-label': `Add to my contacts: ${p.name}` })
    return h('div', { class: 'card', 'data-ready': p.fingerprint }, h('h4', {}, p.name), h('p', { class: 'agent-name' }, test ? 'A test agent' : KIND[p.kind], p.agent && [': ', h('span', { class: 'mono' }, p.agent)]), h('p', {}, p.line),
        h('p', { class: 'kv-line' }, 'Fingerprint: ', h('span', { class: 'mono' }, p.fingerprint)), p.file && h('p', {}, h('a', { href: p.file, 'aria-label': `The key of ${p.name} on GitHub` }, p.kind === 'person' ? 'Their key on GitHub' : 'Its key on GitHub')),
        says, row(here && h('strong', { class: 'is-here' }, here.name === p.name ? 'In your contacts' : `In your contacts, as ${here.name}`), press))
}
function drawReady(all) {
    const cards = (list, test = false) => list.map(p => ready(p, all, test)), others = [...new Set(PEOPLE.map(p => p.team))].filter(t => t !== OURS)
    $('#ready-tests').replaceChildren(...cards(TESTS, true))
    $('#ready-ours').replaceChildren(...cards(PEOPLE.filter(p => p.team === OURS)))
    $('#ready-others').replaceChildren(...others.flatMap(team => [h('h3', {}, `Team ${team}`), h('p', {}, 'They asked to be here. We checked where each key is published, and not who they are. Compare the longer text with them, and ask them where to put what you encrypt.'),
        h('div', { class: 'ready-list', 'data-team': team }, cards(PEOPLE.filter(p => p.team === team)))]))
}

// ---------- a team from a file of somebody else ----------
/** team: who is in the file, each { name, publicKey, fingerprint, ticked, error }, or null. Nobody is ticked at first, and only a press adds them. */
let team = null, turn = 0, adding = false
const TEAM_BYTES = 500000, teamFile = $('#team-file')
$('#team-choose').addEventListener('click', () => teamFile.click()); $('#team-choose').disabled = false       // off in the page: a press before this code is here would do nothing
teamFile.addEventListener('change', async () => {
    const [chosen] = teamFile.files; teamFile.value = ''
    if (!chosen) return
    const mine = ++turn
    team = null; drawTeam([]); field(el.teamSays, '', 'Reading the file, in this browser…')
    try {
        if (chosen.size > TEAM_BYTES) throw Object.assign(new Error('This file is too large to be the file of a team.'), { code: 'ECONTENT' })
        const { people, bad } = await teamIn(send, await chosen.text()), all = await allContacts()
        if (mine !== turn) return
        team = people.length ? people : null
        drawTeam(all)
        field(el.teamSays, bad || !team ? 'error' : 'ok', h('p', {}, !team ? 'There is nobody in this file that we can add.' : people.length === 1 ? 'There is 1 in this file. We added nobody yet.' : `There are ${people.length} in this file. We added nobody yet: tick those that you want.`),
            bad > 0 && h('p', {}, bad === 1 ? '1 was left out: no name, a key that we cannot read, or a key that comes twice.' : `${bad} were left out: no name, a key that we cannot read, or a key that comes twice.`))
    } catch (e) { if (mine === turn) field(el.teamSays, 'error', errorText(e)) }
})
function drawTeam(all) {
    el.team.classList.toggle('hidden', !team)
    if (!team) return el.team.replaceChildren()
    const isHere = p => all.find(c => c.fingerprint === p.fingerprint)
    el.team.replaceChildren(h('ul', { class: 'team-list' }, team.map(p => teamRow(p, isHere(p)))),
        row(!team.every(isHere) && button('Add those that I ticked', addTeam, '', { id: 'team-add' }), button('Close this list', () => { team = null; drawTeam([]); field(el.teamSays, ''); $('#team-choose').focus() }, 'secondary', { id: 'team-close' })))
}
/** Somebody whom this page offers, with a name like this one and another key. */
const onPage = p => lookAlikes([...TESTS, ...PEOPLE], p)[0]
function teamRow(p, here) {
    const who = [h('strong', {}, p.name), h('span', { class: 'mono' }, p.fingerprint)], known = onPage(p)
    return h('li', { 'data-in-file': p.fingerprint }, here ? [...who, h('p', { class: 'is-here' }, here.name === p.name ? 'In your contacts' : `In your contacts, as ${here.name}`)]
        : h('label', {}, h('input', { type: 'checkbox', autocomplete: 'off', checked: p.ticked, onchange: e => { p.ticked = e.target.checked } }), h('span', {}, who)),
    testWarning(p.fingerprint), !here && known && h('p', { class: 'sg-warn' }, h('strong', {}, `This name looks like ${known.name}, who is on this page with another key.`), ' Theirs is ', h('span', { class: 'mono' }, known.fingerprint), '.'),
    !here && p.error && h('div', { class: 'field-says error' }, p.error.code !== 'EPAGE' && changedKey(p.error, p.fingerprint), h('p', {}, 'We did not add this one. Two people can also have such names.'), keepBoth(p.name, () => addTeam([p], p.error.code === 'EPAGE' ? 'page' : 'all'))))
}
/** Adds those who are ticked, or the one that the person keeps beside another with such a name. One that is stopped says why in its row.
 * both: 'page' after the press for a name of this page, and the names of the contacts are still looked at; 'all' after the press for those. */
async function addTeam(event, both = '') {
    const list = both ? event : team.filter(p => p.ticked)
    if (adding) return
    if (!list.length) return field(el.teamSays, 'error', 'Tick somebody first.')
    adding = true
    let added = 0, stopped = 0, broken = null
    for (const p of list) try {
        p.error = null
        if (!both && onPage(p)) throw Object.assign(new Error('A name of this page'), { code: 'EPAGE' })
        await keepContact(send, p, { name: p.name, from: 'the file of a team', both: both === 'all' })
        added++; p.ticked = false
    } catch (e) {
        if (['ENAME', 'EPAGE'].includes(e.code)) { p.error = e; stopped++ } else if (e.code !== 'EKNOWN') { broken = e; break }                 // known: added in another tab, so it is here as they wanted
    }
    adding = false
    await draw(); ($('#team-add') ?? $('#team-close'))?.focus()
    field(el.teamSays, broken || stopped ? 'error' : 'ok', h('p', {}, `Added ${added}.`, added > 0 && ' They count as not compared. Compare the longer text with each of them, on a call or in person.'),
        stopped > 0 && h('p', {}, stopped === 1 ? '1 was not added, because of the name. Look at it in the list.' : `${stopped} were not added, because of their names. Look at them in the list.`), broken && h('p', {}, errorText(broken)))
}

// ---------- the list ----------
let drawing = 0          // only the latest drawing writes: an older one that ends later would put back an older list
/** The count and the list change together, once every row is ready: never "(1)" over "Nobody yet." (Issues__Send #844). */
async function draw() {
    const mine = ++drawing
    let all, rows
    try { all = await allContacts() } catch (e) { if (mine !== drawing) return; drawReady([]); return el.people.replaceChildren(h('p', { class: 'sg-danger' }, errorText(e))) }
    rows = all.length ? await Promise.all(all.map(c => person(c, all))) : [h('p', { class: 'muted' }, 'Nobody yet.')]
    if (mine !== drawing) return
    el.count.textContent = all.length ? `(${all.length})` : ''
    $('#export').disabled = !all.length
    drawReady(all); drawTeam(all)
    // Move the list, including its status and badge, only when the order changes (#1046).
    const list = $('#contact-list'), target = all.length ? $('#add') : $('#team')
    if (list.nextElementSibling !== target) target.before(list)
    $('#jump-add').hidden = !all.length
    el.people.replaceChildren(...rows)
}

/** For a contact with a key card, the number for both keys together: the same that they see after a swap or a letter (key-card.mjs pairCompare). Or null. */
const GONE = 'None: the key of yours that they have is no longer in this browser.'
async function pairNumber(c) {
    if (!c.card) return null
    const [kc, { myKeys }] = await Promise.all([import('../secret/key-card.mjs'), import('./keystore.js')]), un = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0))
    const hex = id => [...id].map(x => x.toString(16).padStart(2, '0')).join(''), cards = []
    for (const k of await myKeys.list()) if (k.card) cards.push(await kc.readCard(un(k.card)))
    if (c.mineCard && !cards.some(r => hex(r.id) === c.mineCard)) return GONE          // their number is for a key of yours that is gone: no number that cannot match (security round 205)
    const me = cards.find(r => hex(r.id) === c.mineCard) ?? cards[0]; if (!me) return null          // the key that this contact was swapped with (security round 204)
    return (await kc.pairCompare(me, await kc.readCard(un(c.card)))).join(' ')
}
/** The name on their key card, or nothing. */
const callsThemselves = async c => { if (!c.card) return ''; try { return (await (await import('../secret/key-card.mjs')).readCard(bytesOf(c.card))).name } catch { return '' } }
async function person(c, all) {
    let compare
    try { compare = await pairNumber(c).catch(() => null) ?? (await asRecipient(send, c)).compare } catch (e) {          // with a card, the number of both keys, as the other one sees it (#574)
        return h('div', { class: 'card person', 'data-contact': c.fingerprint }, h('h3', {}, c.name), h('p', { class: 'sg-danger' }, errorText(e)), row(remove(c)))
    }
    /** One quiet line for a contact that was not compared (Dinis, issue 649). It asks nothing and holds nothing up; a press opens the number, under the contact. */
    const quiet = c.compared || testAgent(c.fingerprint) || (await ours).has(c.fingerprint) ? '' : h('button', { type: 'button', class: 'quiet-line', onclick: e => { const card = e.target.closest('.person'), number = card.querySelector('.about-key .compare'); card.querySelector('.about-key').open = true; number.focus() } }, "Sending something important? Check on a call that it's really their key.")
    const title = h('h3', { tabindex: '-1' }, c.name), called = await callsThemselves(c), test = testAgent(c.fingerprint), says = h('div', { class: 'field-says', role: 'alert' })
    const go = button('Send to them', () => sendTo(c.fingerprint), '', { 'aria-label': `Send to ${c.name}` }), writing = h('div', { class: 'letter-place' })
    const letter = c.card && button('Write a letter', () => { letter.disabled = true; import('./letter-write.js').then(m => m.writeBox({ send, place: writing, contact: c })).catch(e => { letter.disabled = false; status(el.list, errorText(e), 'error') }) }, 'secondary', { 'aria-label': `Write a letter to ${c.name}` })          // a contact with a card can get a letter (#574)
    const rename = button('Rename', () => {
        const name = h('input', { type: 'text', class: 'short', maxlength: '60', autocomplete: 'off', value: c.name, 'aria-label': `The new name for ${c.name}` })
        const save = async (both = false) => { try { await renameContact(c, name.value, both); await draw(); status(el.list, 'The name is changed.', 'ok') } catch (e) { if (e.code === 'ENAME') field(says, 'error', changedKey(e, c.fingerprint), h('p', {}, 'We changed nothing. Choose another name, or keep both as they are.'), keepBoth(name.value, () => save(true))); else field(says, 'error', e.message); name.focus() } }
        name.addEventListener('keydown', e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') draw() })
        title.replaceWith(h('div', { class: 'row-actions' }, name, button('Save the name', () => save(), ''), button('Leave it', draw))); rename.disabled = true; name.focus()
    }, 'secondary', { 'aria-label': `Rename ${c.name}` })
    return h('div', { class: 'card person', 'data-contact': c.fingerprint }, title, called && called !== c.name ? h('p', { class: 'muted calls' }, `They call themselves ${called}.`) : '', test ? testWarning(c.fingerprint) : '', alikeWarning(c, lookAlikes(all, c)),
        says, row(go, letter || '', rename, remove(c)), quiet, writing,
        h('details', { class: 'under about-key' }, h('summary', { 'aria-label': `About the key of ${c.name}` }, 'About this key'), h('dl', { class: 'kv' }, h('dt', {}, 'Fingerprint'), h('dd', { class: 'mono' }, c.fingerprint), h('dt', {}, 'Compare this'), h('dd', { class: 'mono compare', tabindex: '-1' }, compare),
            h('dt', {}, 'From'), h('dd', {}, `${c.from}, ${day(c.created)}`), h('dt', {}, 'Compared'), h('dd', { class: c.compared || test ? '' : 'not-compared' }, c.compared ? `Yes, on ${day(c.compared)}` : test ? 'No need: everybody has this key' : NOT_COMPARED)),
        !c.compared && !test && h('p', {}, 'Do you want to be sure that nobody is in between? Read the text above to each other, on a call or in person. If it is the same, press the button.'),
        !c.compared && !test && row(button('We compared it', async () => {
            if (!sure(`Did ${c.name} read this to you, or see the same, on a call or in person?\n\n${compare}`)) return
            const kept = await markCompared(c); await draw()
            if (kept?.compared && (kept.card ?? null) === (c.card ?? null)) { status(el.list, 'Noted, with the date of today.', 'ok'); newBadges(earn('contact')) } else status(el.list, kept ? `A newer card of ${c.name} came in since this page showed it. Compare its number, then press again.` : 'This contact is not in this browser any more.', 'error')          // another tab brought a newer card (cl-1.send.qa 0005)
        }, 'secondary', { 'aria-label': `We compared the key of ${c.name}` }))))
}
const remove = c => button('Remove', async () => {
    if (!sure(`Remove ${c.name} from your contacts?\n\nWhat you sent them still opens for them. To send something new, you need their key again.`)) return
    await removeContact(c.fingerprint); await draw(); status(el.list, 'Removed from this browser.', 'ok')
}, 'danger', { 'aria-label': `Remove ${c.name}` })

// ---------- one file ----------
const input = $('#import-file')
$('#export').addEventListener('click', async () => {
    try { saveAs(new TextEncoder().encode(await exportContacts()), `send.sgit.ai-contacts-${day(new Date().toISOString())}.json`, 'application/json'); field(el.file, 'ok', 'Saved. Keep the file where you keep other private papers.') } catch (e) { field(el.file, 'error', errorText(e)) }
})
$('#import').addEventListener('click', () => input.click()); $('#import').disabled = false
input.addEventListener('change', async () => {
    const [file] = input.files; input.value = ''
    if (!file) return
    try {
        if (file.size > 5e6) throw Object.assign(new Error('This file is too large to be a file of contacts.'), { code: 'ECONTENT' })
        const got = await importContacts(send, await file.text()), n = (k, one, many) => k && h('p', {}, `${k} ${k === 1 ? one : many}`)
        await draw()
        field(el.file, got.others.length || got.bad ? 'error' : 'ok', h('p', {}, got.added === 1 ? 'Brought back 1 contact.' : `Brought back ${got.added} contacts.`),
            got.added > 0 && h('p', {}, 'A file cannot prove a comparison, so they count as not compared. Compare the longer text with each of them again.'), n(got.had, 'was here already.', 'were here already.'),
            n(got.bad, 'could not be read, and was left out.', 'could not be read, and were left out.'),
            got.others.map(o => {
                const out = h('div', {}, h('p', {}, h('strong', {}, o.error.same ? `${o.name}: the file has another key than you have.` : `${o.name}: this name looks like ${o.error.other.name}, who is in your contacts already.`),
                    ' We kept yours, ', h('span', { class: 'mono' }, o.error.other.fingerprint), ', and did not add ', h('span', { class: 'mono' }, o.fingerprint), '. Ask them on a call which one is right. Two people can also have such names.'),
                keepBoth(o.name, async () => { try { await o.keep(); await draw(); out.replaceChildren(h('p', {}, `${o.name}: you have both now.`)) } catch (e) { out.replaceChildren(h('p', {}, errorText(e))) } }))
                return out
            }))
    } catch (e) { field(el.file, 'error', errorText(e)) }
})
/** What is folded opens for whoever comes to it by its address, or by a link on this page. */
const unfold = () => { const at = location.hash && document.getElementById(location.hash.slice(1)); if (at?.tagName === 'DETAILS') { at.open = true; at.scrollIntoView() } }
addEventListener('hashchange', unfold); unfold()
await draw(); unfold()          // once more: the list above it has its height now
if (location.hash === '#add' || location.hash === '#list') $(location.hash).scrollIntoView()
for (const a of document.querySelectorAll('main a[href^="#"]')) a.addEventListener('click', () => { const at = $(a.getAttribute('href')); if (at?.tagName === 'DETAILS') at.open = true })
if (chosen.files.length) takePicture([...chosen.files])
else if (el.text.value) take(el.text.value, 'a pasted key')   // given before this code was here

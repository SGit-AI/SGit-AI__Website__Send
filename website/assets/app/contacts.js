/* contacts.js: /contacts/. The public keys of the people and agents that this person sends to. people.js has the rules,
 * keystore.js the place. This page can make no request at all: its policy allows none. A private key that somebody gives here
 * by mistake is taken out of the page at once, and not kept. */
import { loadApi } from './api.js'
import { $, h, saveAs, button, row, status, errorText, fileDrop } from './ui.js'
import { recipientFrom } from './lock.js'
import { inPicture, unread } from './picture.js'
import { compareLine } from './who.js'
import { PEOPLE, TESTS } from './people-to-add.js'
import { allContacts, asRecipient, keepContact, renameContact, removeContact, markCompared, changedKey, keepBoth, lookAlikes, alikeWarning, exportContacts, importContacts, testAgent, testWarning, NOT_COMPARED } from './people.js'
import { earn } from './badge-keep.js'
import { quietLine } from './badge-shelf.js'

const send = await loadApi()
const el = { text: $('#key-text'), says: $('#add-says'), fresh: $('#new-one'), people: $('#people'), count: $('#count'), list: $('#list-says'), file: $('#file-says') }
const newBadges = quietLine(el.list)
const day = iso => String(iso).slice(0, 10)
const field = (out, kind, ...what) => { out.replaceChildren(...what.flat().filter(Boolean)); out.className = 'field-says ' + kind }
const PRIVATE = 'That was a private key. We took it out of this page and kept nothing. A private key is only for its owner. Ask for the public key, for their link, or for the picture with the open lock.'

/** What to say when the name has another key already: both keys, and the two ways on. again(instead, both) tries it again. */
const conflict = (e, r, name, hint, again, more = {}) => [...changedKey(e, r.fingerprint), h('p', {}, hint), keepBoth(name, () => again(null, true)),
    e.same && row(button(`Replace the old key of ${e.other.name}`, () => { if (confirm(`Replace the key of ${e.other.name}?\n\nOld: ${e.other.fingerprint}\nNew: ${r.fingerprint}\n\nDo this only when you asked them, on a call or in person.`)) again(e.other.fingerprint) }, 'danger', more))]
const sendTo = fingerprint => {
    try { sessionStorage.setItem('send.sgit.ai.contact', fingerprint) } catch { /* the page then opens with nobody chosen */ }     // not in the address, which a browser keeps
    location.href = '/send/'
}

// ---------- add one ----------
let latest = 0, refused = false                             // a slow answer for an earlier key says nothing any more
function clear() { latest++; field(el.says, ''); el.text.removeAttribute('aria-invalid'); el.fresh.classList.add('hidden'); el.fresh.replaceChildren(); return latest }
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
fileDrop($('#key-drop'), chosen, takePicture)
async function takePicture(files) {
    chosen.value = ''; el.text.value = ''
    const mine = clear()
    if (files.length > 1) return wrong('That was more than one file. Choose one picture at a time.')
    field(el.says, '', 'Looking at the picture, in this browser…')
    try {
        const found = await inPicture(files[0])
        if (mine !== latest) return
        if (found.kind === 'public-key') return await take(found.text, 'a picture')
        wrong(found.kind === 'private-key' ? PRIVATE : 'There is a secret in this picture, and not a key. Open it on the page Open.')
    } catch (e) { if (mine === latest) wrong(unread(e, 'no key')) }
}
$('#add-form').addEventListener('submit', e => e.preventDefault())

/** The key was read: now it gets a name. */
function offer(r, from) {
    const name = h('input', { id: 'new-name', type: 'text', maxlength: '60', autocomplete: 'off', value: testAgent(r.fingerprint), 'aria-describedby': 'new-says' })
    const compared = h('input', { id: 'new-compared', type: 'checkbox' }), says = h('div', { id: 'new-says', class: 'field-says', role: 'alert' })
    const keep = async (instead = null, both = false) => {
        try {
            const c = await keepContact(send, r, { name: name.value, from, compared: compared.checked ? new Date().toISOString() : null, instead, both })
            el.text.value = ''; clear()
            await draw(); status(el.list, `${c.name} is in your contacts now.`, 'ok')
            newBadges(c.compared ? earn('contact') : [])
        } catch (e) {
            if (e.code !== 'ENAME') return field(says, 'error', errorText(e.code === 'ENONAME' || e.code === 'EKNOWN' ? { code: 'ENOKEY', message: e.message } : e))
            field(says, 'error', conflict(e, r, name.value, 'We changed nothing. Do you want both? It is clearer when this one has another name. You can also keep both as they are.', keep, { id: 'replace' }))
        }
    }
    el.fresh.replaceChildren(testWarning(r.fingerprint) || '',
        h('p', {}, 'This is the key ', h('strong', { class: 'mono', id: 'new-print' }, r.fingerprint), '.'), compareLine(r),
        h('label', { for: 'new-name' }, 'Whose key is it? A name that you choose'), name,
        testAgent(r.fingerprint) ? '' : h('label', { class: 'check' }, compared, ' I compared the longer text with them, on a call or in person'),
        says, row(button('Keep this contact', () => keep(), '', { id: 'keep' })))
    name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); keep() } })
    el.fresh.classList.remove('hidden')
}

// ---------- the people and agents that anybody can add ----------
/** Their public keys came with this page. The same rules as for every other contact, and adding one is not comparing. */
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
            if (e.code === 'ENAME') return field(says, 'error', conflict(e, r, p.name, 'We changed nothing. An agent gets a new key when it starts again, so look at its key on GitHub first. You can also keep both.', add))
            if (e.code !== 'EKNOWN') return field(says, 'error', errorText(e))                    // added in another tab: then it is here, as they wanted
        }
        await draw(); $(`[data-ready="${p.fingerprint}"] .btn`)?.focus()
    }
    const press = here ? button('Send something', () => sendTo(p.fingerprint), 'secondary', { 'aria-label': `Send something to ${here.name}` })
        : button('Add to my contacts', () => add(), '', { 'aria-label': `Add to my contacts: ${p.name}` })
    return h('div', { class: 'card', 'data-ready': p.fingerprint }, h(test ? 'h4' : 'h3', {}, p.name), p.agent && h('p', { class: 'mono agent-name' }, p.agent), h('p', {}, p.line),
        h('p', { class: 'kv-line' }, 'Fingerprint: ', h('span', { class: 'mono' }, p.fingerprint)), p.file && h('p', {}, h('a', { href: p.file, 'aria-label': `The key of ${p.name} on GitHub` }, 'Its key on GitHub')),
        says, row(here && h('strong', { class: 'is-here' }, here.name === p.name ? 'In your contacts' : `In your contacts, as ${here.name}`), press))
}
function drawReady(all) {
    $('#ready-people').replaceChildren(...PEOPLE.map(p => ready(p, all, false)))
    $('#ready-tests').replaceChildren(...TESTS.map(p => ready(p, all, true)))
}

// ---------- the list ----------
async function draw() {
    let all
    try { all = await allContacts() } catch (e) { drawReady([]); return el.people.replaceChildren(h('p', { class: 'sg-danger' }, errorText(e))) }
    el.count.textContent = all.length ? `(${all.length})` : ''
    $('#export').disabled = !all.length
    drawReady(all)
    el.people.replaceChildren(...(all.length ? await Promise.all(all.map(c => person(c, all))) : [h('p', { class: 'muted' }, 'Nobody yet.')]))
}

async function person(c, all) {
    let compare
    try { compare = (await asRecipient(send, c)).compare } catch (e) {
        return h('div', { class: 'card person', 'data-contact': c.fingerprint }, h('h3', {}, c.name), h('p', { class: 'sg-danger' }, errorText(e)), row(remove(c)))
    }
    const title = h('h3', {}, c.name), test = testAgent(c.fingerprint), says = h('div', { class: 'field-says', role: 'alert' })
    const go = button('Send to them', () => sendTo(c.fingerprint), '', { 'aria-label': `Send to ${c.name}` })
    const rename = button('Rename', () => {
        const name = h('input', { type: 'text', class: 'short', maxlength: '60', autocomplete: 'off', value: c.name, 'aria-label': `The new name for ${c.name}` })
        const save = async (both = false) => { try { await renameContact(c, name.value, both); await draw(); status(el.list, 'The name is changed.', 'ok') } catch (e) { if (e.code === 'ENAME') field(says, 'error', changedKey(e, c.fingerprint), h('p', {}, 'We changed nothing. Choose another name, or keep both as they are.'), keepBoth(name.value, () => save(true))); else field(says, 'error', e.message); name.focus() } }
        name.addEventListener('keydown', e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') draw() })
        title.replaceWith(h('div', { class: 'row-actions' }, name, button('Save the name', () => save(), ''), button('Leave it', draw))); rename.disabled = true; name.focus()
    }, 'secondary', { 'aria-label': `Rename ${c.name}` })
    return h('div', { class: 'card person', 'data-contact': c.fingerprint }, title, test ? testWarning(c.fingerprint) : '', alikeWarning(c, lookAlikes(all, c)),
        h('dl', { class: 'kv' }, h('dt', {}, 'Fingerprint'), h('dd', { class: 'mono' }, c.fingerprint), h('dt', {}, 'Compare this'), h('dd', { class: 'mono compare' }, compare),
            h('dt', {}, 'From'), h('dd', {}, `${c.from}, ${day(c.created)}`), h('dt', {}, 'Compared'), h('dd', { class: c.compared || test ? '' : 'not-compared' }, c.compared ? `Yes, on ${day(c.compared)}` : test ? 'No need: everybody has this key' : NOT_COMPARED)),
        says, row(go, !c.compared && !test && button('We compared it', async () => {
            if (!confirm(`Did ${c.name} read this to you, or see the same, on a call or in person?\n\n${compare}`)) return
            await markCompared(c); await draw(); status(el.list, 'Noted, with the date of today.', 'ok'); newBadges(earn('contact'))
        }, 'secondary', { 'aria-label': `We compared the key of ${c.name}` }), rename, remove(c)))
}
const remove = c => button('Remove', async () => {
    if (!confirm(`Remove ${c.name} from your contacts?\n\nWhat you sent them still opens for them. To send something new, you need their key again.`)) return
    await removeContact(c.fingerprint); await draw(); status(el.list, 'Removed from this browser.', 'ok')
}, 'danger', { 'aria-label': `Remove ${c.name}` })

// ---------- one file ----------
const input = $('#import-file')
$('#export').addEventListener('click', async () => {
    try { saveAs(new TextEncoder().encode(await exportContacts()), `send.sgit.ai-contacts-${day(new Date().toISOString())}.json`, 'application/json'); field(el.file, 'ok', 'Saved. Keep the file where you keep other private papers.') } catch (e) { field(el.file, 'error', errorText(e)) }
})
$('#import').addEventListener('click', () => input.click())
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
await draw()
if (el.count.textContent && location.hash !== '#ready') $('#ready').open = false       // whoever has contacts comes for them, and one press opens this again
$('a[href="#ready"]').addEventListener('click', () => { $('#ready').open = true })
if (chosen.files.length) takePicture([...chosen.files])
else if (el.text.value) take(el.text.value, 'a pasted key')   // given before this code was here

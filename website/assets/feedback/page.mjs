/* page.mjs: /feedback/ (Issues__Send #228). Two things on one page, and nothing on any other: setting feedback up on this device, from the
 * picture that its reader gave (handed over by /secret/ or the home box in a note of this tab), and writing a message, signed by this
 * device and encrypted for the reader, into the lane. The policy of this page lets it write to that one address, and nowhere else.
 * The button on the other pages (button.mjs) only leads here, with the path of the page it was on. */
import { loadApi } from '../app/api.js'
import { $, h, button, copy, status } from '../app/ui.js'
import { current, start } from '../app/accounts.mjs'
import { myKeys } from '../app/keystore.js'
import { firstKey } from '../app/mykey.js'
import { takeNote } from '../secret/pass-on.mjs'
import { given, filesIn, mayHold } from '../secret/given.mjs'
import * as U from './setup.mjs'
import * as E from './envelope.mjs'

const box = $('#feedback'), send = await loadApi(), at = new URLSearchParams(location.search).get('on') ?? '/'
const on = /^\/(?!\/)[A-Za-z0-9/_.-]{0,200}$/.test(at) ? at : '/'
const DB = 'feedback', FIRST = 'send.sgit.ai.feedback-sent'

/** The device's own key for signing, in the account's database: made once, never taken out. */
function db(name) { return new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(DB); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }) }
const ask = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error) })
async function signer(account, make = false) {
    const d = await db(account.keys + '.feedback')
    try {
        let k = await ask(d.transaction(DB).objectStore(DB).get('signer'))
        if (!k && make) { k = await E.makeSigner(); await ask(d.transaction(DB, 'readwrite').objectStore(DB).put(k, 'signer')) }
        return k ?? null
    } finally { d.close() }
}
const keptOf = account => { try { return JSON.parse(account.storage.getItem(U.KEY)) } catch { return null } }

/** "Set up feedback on this device?": the reader, and one press that also starts an account of this browser when there is none. The key of the reader is folded: nobody can judge it by looking (issue 653). */
async function offer(setup) {
    const says = h('p', { class: 'progress', role: 'status', id: 'fb-says' }), who = setup.to.label || 'the team of Send'
    box.replaceChildren(h('h2', {}, 'Set up feedback on this device?'),
        h('p', {}, 'What you write goes to ', h('strong', {}, who), ', encrypted. Nobody else can read it, and we cannot either.'),
        h('p', { class: 'row-actions' }, button('Set it up', async () => {
            try {
                let account = current()
                if (account && !account.keys) return status(says, 'An identity of this tab cannot keep the key of this device. Start an identity that stays, in the User area, and give the picture again.', 'error')
                const fresh = !account; if (fresh) { start('never'); account = current() }
                await signer(account, true); account.storage.setItem(U.KEY, U.kept(setup)); localStorage.setItem(U.ON, '1')
                if (fresh) return location.reload()          // the modules of this page asked who one is before there was an identity: its keys are found from the next load on
                write(account)
            } catch (e) { status(says, e.message, 'error') }
        }, '', { id: 'fb-yes' }), ' ', button('No', () => { box.replaceChildren(h('p', {}, 'Nothing was kept.')) }, 'secondary', { id: 'fb-no' })), says,
        h('details', { class: 'under' }, h('summary', {}, 'About this'), h('p', {}, current() ? 'It is kept in an identity of this browser.' : 'This starts an identity of this browser, with one press, and keeps it there.'),
            h('p', {}, `The key of ${who}: `, h('code', { id: 'fb-key' }, setup.to.fingerprint))))
}

// ---------- what was sent, and what is not sent yet ----------
/** Kept in this browser, in the storage of this identity, encrypted with the key of this identity (Dinis, issue 653), so that nobody has to wonder where their words went:
 *  { sent: [{ id, at, on, text, pictures, to }], draft }, the newest first. Nothing of it is in the storage as text. */
const KEPT = 'send.sgit.ai.feedback-kept', MOST_SENT = 100, MOST = 5
async function memory(account) {
    const key = (await myKeys.list())[0] ?? await firstKey(send), { publicKey } = await send.keys.readPublicKey(key.publicText), raw = account.storage.getItem(KEPT)
    let has = { sent: [], draft: '' }, lost = false, last = Promise.resolve()
    if (raw) try { has = { ...has, ...JSON.parse((await send.secret.open(send.secret.fromText(raw), { privateKey: key.privateKey })).text) } } catch { lost = true }          // the key was deleted, and a new one made
    /** One after another, so that a slow write never takes the place of a newer one. */
    const save = change => { Object.assign(has, change); has.sent = has.sent.slice(0, MOST_SENT); const text = JSON.stringify(has); return last = last.then(async () => { try { account.storage.setItem(KEPT, send.secret.toText(await send.secret.seal({ text, endsAt: null, opens: 'person', to: publicKey }))) } catch (e) { console.warn('not kept', e.code ?? e.name) } }) }
    return { has, save, lost }
}
const when = at => new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

function drawSent(mem, place) {
    const list = mem.has.sent; place.replaceChildren(...!list.length ? mem.lost ? [h('p', { class: 'muted' }, 'What you told us before was encrypted with a key that is no longer here.')] : [] : [h('h2', {}, 'What you told us'), h('p', { class: 'muted' }, 'Kept in this browser, encrypted with your key. This page cannot see yet when a message is read.'),
        h('ul', { class: 'fb-sent' }, list.map(m => { const copyIt = button('Copy the words', () => copy(m.text, copyIt), 'secondary'); return h('li', { 'data-id': m.id }, h('p', { class: 'fb-words' }, m.text),
            h('p', { class: 'muted' }, h('strong', {}, 'On the server'), ` since ${when(m.at)}. About `, h('code', {}, m.on), m.pictures ? `, with ${m.pictures} ${m.pictures === 1 ? 'picture' : 'pictures'}.` : '.'),
            h('p', { class: 'row-actions' }, copyIt, button('Forget it here', () => { mem.save({ sent: mem.has.sent.filter(x => x.id !== m.id) }); drawSent(mem, place) }, 'secondary'))) }))])
}

/** A picture as the lane takes it: without what a phone writes into it, its place, its time and the phone, as on /send/; and one that is too large is made smaller. Both here in the browser. What cannot be cleaned is drawn again, which leaves only the picture. */
const TAKEN = ['image/png', 'image/jpeg', 'image/webp']
async function fit(file) {
    if (TAKEN.includes(file.type) && file.size <= E.LIMITS.image) { const r = await (await import('../secret/photo-data.mjs')).strip(file).catch(() => null), clean = r && !r.unchanged ? r.removed?.length ? r.blob : file : null; if (clean) return { type: file.type, bytes: new Uint8Array(await clean.arrayBuffer()) } }
    const map = await createImageBitmap(file).catch(() => { throw new Error('This is not a picture that this browser can read.') }), c = document.createElement('canvas')
    for (const longest of [4000, 2600, 1600]) {
        const k = Math.min(1, longest / Math.max(map.width, map.height)); c.width = Math.round(map.width * k); c.height = Math.round(map.height * k); c.getContext('2d').drawImage(map, 0, 0, c.width, c.height)
        const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)); if (b && b.size <= E.LIMITS.image) { map.close(); return { type: b.type, bytes: new Uint8Array(await b.arrayBuffer()) } }
    }
    throw new Error('This picture is too large, also when we make it smaller.')
}

/** The message: some words and pictures; the page adds where it was written, the version and the size of the window. The lane takes one picture with each message, so each one after the first goes in a message of its own. */
async function write(account) {
    const kept = keptOf(account), me = kept && await signer(account)
    if (!kept || !me) return box.replaceChildren(h('p', {}, 'Feedback is not set up on this device. It needs the picture that sets it up.'))
    const setup = await U.read(U.text({ ...kept, bundle: { ...kept.to } })), who = setup.to.label || 'the team of Send', device = await E.signerOf(me.publicKey)
    const text = h('textarea', { id: 'fb-text', rows: '6', maxlength: String(E.LIMITS.text), 'aria-describedby': 'fb-hint' }), says = h('p', { class: 'progress', role: 'status', id: 'fb-says' }), steps = h('ol', { class: 'fb-steps', id: 'fb-steps' }), past = h('div', { id: 'fb-past' })
    const mem = await memory(account); text.value = mem.has.draft; let soon = 0
    const draft = () => { clearTimeout(soon); return mem.save({ draft: text.value }) }
    text.addEventListener('input', () => { clearTimeout(soon); soon = setTimeout(draft, 300) }); addEventListener('visibilitychange', () => { if (document.hidden && text.value !== mem.has.draft) draft() })

    let pictures = [], busy = false; const thumbs = h('ul', { class: 'fb-pictures', id: 'fb-pictures', 'aria-label': 'Your pictures' })
    const input = h('input', { type: 'file', id: 'fb-picture', accept: 'image/*', multiple: true, class: 'fb-file', tabindex: '-1', 'aria-label': 'Add pictures' })
    function draw() { thumbs.replaceChildren(...pictures.map((p, i) => h('li', {}, h('img', { src: p.url, alt: `Picture ${i + 1}` }), button('Remove', () => { if (busy) return; URL.revokeObjectURL(p.url); pictures = pictures.filter(x => x !== p); draw(); add.focus() }, 'secondary', { 'aria-label': `Remove picture ${i + 1}` })))) }
    async function take(files) {
        if (busy) return; status(says, '')
        for (const f of files) {
            if (pictures.length >= MOST) { status(says, `${MOST} pictures go with one message. Send this one, and then write the next.`, 'error'); break }
            try { const image = await fit(f); pictures.push({ image, url: URL.createObjectURL(new Blob([image.bytes], { type: image.type })) }) } catch (e) { status(says, e.message, 'error') }
        }
        draw()
    }
    input.addEventListener('change', () => { const files = [...input.files]; input.value = ''; take(files) })
    const add = button('Add a picture', () => input.click(), 'secondary', { id: 'fb-add' })
    const paste = navigator.clipboard?.read && button('Paste', async () => { try { const got = await (await import('../app/clip.js')).copied(); got.files.length ? take(got.files) : got.text ? (text.setRangeText(got.text, text.selectionStart, text.selectionEnd, 'end'), draft(), text.focus()) : status(says, 'There is nothing to paste.', 'error') } catch { status(says, 'This browser did not let the page read what you copied. Click into the box, and press Ctrl or Cmd and V.', 'error') } }, 'secondary', { id: 'fb-paste' })
    const pasted = e => { const g = given(e.clipboardData); if (!g.files.length && !g.images.length) return; e.preventDefault(); filesIn(g).then(take) }, over = on => box.classList.toggle('fb-over', on)
    document.addEventListener('paste', pasted)
    document.addEventListener('dragover', e => { if (mayHold(e.dataTransfer, e.target === text)) { e.preventDefault(); over(true) } }); document.addEventListener('dragleave', e => { if (!e.relatedTarget) over(false) })
    document.addEventListener('drop', e => { over(false); const g = given(e.dataTransfer); if (g.files.length || g.images.length) { e.preventDefault(); filesIn(g).then(take) } else if (e.target !== text) e.preventDefault() })

    /** One step on the page, as it happens. done(more) puts the tick. */
    const step = words => { const li = h('li', { class: 'going' }, words); steps.append(li); return (more = '') => { li.className = 'done'; if (more) li.append(more) } }
    async function post(words, image) {
        const r = E.record({ on, version: document.querySelector('[data-version]')?.dataset.version ?? '', w: innerWidth, h: innerHeight, text: words, image }), first = !account.storage.getItem(FIRST)
        const sealed = step(`Encrypting it for ${who}, and signing it with the key of this device`)
        const payload = await E.seal({ send, record: r, signer: me, to: setup.to, card: first ? new Uint8Array(await crypto.subtle.exportKey('spki', me.publicKey)) : null })          // the first message brings this device's key; the reader pins it after comparing
        sealed(`: ${Math.ceil(payload.length / 1024)} KB`); const there = step('Bringing it to the server')
        const res = await fetch(`${setup.endpoint}/api/vault/append/write/${setup.vault}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ append_token: setup.token, payload }) }).catch(() => { throw new Error('The server did not answer. Nothing is lost: it is still here. Try again in a moment.') })
        if (!res.ok || !(await res.json().catch(() => ({}))).ok) throw new Error(res.status === 404 ? 'The server did not take it: this device may need a new picture. Your message is still here.' : `The server did not take it (${res.status}). Your message is still here. Try again in a moment.`)
        there(', and it is there'); account.storage.setItem(FIRST, '1'); return r
    }
    const go = button('Send it', async () => {
        const words = text.value.trim() || (pictures.length ? 'A picture.' : ''); if (!words) { status(says, 'Write something, or add a picture.', 'error'); return text.focus() }
        busy = true; go.disabled = true; text.readOnly = true; steps.replaceChildren(); status(says, 'Sending it…')
        const all = [...pictures]; let sent = unfinished
        try {
            if (!sent) { const r = await post(words, all[0]?.image ?? null); unfinished = sent = { id: r.id, at: r.at, on, to: who, text: words, pictures: all.length ? 1 : 0 }; await mem.save({ sent: [sent, ...mem.has.sent], ...!pictures[1] && { draft: '' } }); if (all.length) pictures.shift() }
            while (pictures.length) { await post(`Picture ${sent.pictures + 1} of ${sent.pictures + pictures.length}, for the message ${sent.id}.`, pictures[0].image); pictures.shift(); sent.pictures++; await mem.save({}) }
            for (const p of all) URL.revokeObjectURL(p.url)
            unfinished = null; text.value = ''; draft(); status(says, 'Sent. Thank you. You find it below.', 'ok')
        } catch (e) { steps.querySelector('.going')?.setAttribute('class', 'failed'); status(says, unfinished ? `The words are there, and ${pictures.length === 1 ? 'one picture is' : `${pictures.length} pictures are`} not. Press Send it once more for the rest. ${e.message}` : e.message, 'error') }
        busy = false; go.disabled = false; text.readOnly = !!unfinished; draw(); drawSent(mem, past)
    }, '', { id: 'fb-send' })
    let unfinished = null          // a message whose words are there and whose pictures are not all: the next press goes on with it
    box.replaceChildren(h('div', { class: 'fb-write' }, h('label', { for: 'fb-text' }, 'What do you want us to know?'), text,
        h('p', { class: 'muted', id: 'fb-hint' }, 'Paste a picture here, or drop it anywhere on this page. The place, the time and the phone in a photo do not go along.'), thumbs, input,
        h('p', { class: 'row-actions' }, go, ' ', add, ' ', paste || '', ' ', h('a', { class: 'btn secondary', href: on, id: 'fb-back' }, 'Back to the page')), says, steps,
        h('details', { class: 'under', id: 'fb-about' }, h('summary', {}, 'What goes along, and who reads it'), h('p', {}, 'Your words and pictures, the page ', h('code', {}, on), ', the version of the site, and the size of your window.'),
            h('p', {}, 'It goes, encrypted, to ', h('strong', {}, who), '. The server keeps it and cannot read it. It is signed by this device: ', h('code', { id: 'fb-device' }, device), '.'))), past)
    drawSent(mem, past)
}

const note = takeNote(['feedback'])
if (note) { try { offer(await U.read(note.sealed)) } catch (e) { box.replaceChildren(h('p', { class: 'sg-warn', id: 'fb-wrong' }, e.message)) } }
else { const account = current(); if (account) write(account); else box.replaceChildren(h('p', {}, 'Feedback is not set up on this device. It needs the picture that sets it up.')) }

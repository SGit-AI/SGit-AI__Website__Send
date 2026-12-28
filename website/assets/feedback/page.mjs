/* page.mjs: /feedback/ (Issues__Send #228). Two things on one page, and nothing on any other: setting feedback up on this device, from the
 * picture that its reader gave (handed over by /secret/ or the home box in a note of this tab), and writing a message, signed by this
 * device and encrypted for the reader, into the lane. The policy of this page lets it write to that one address, and nowhere else.
 * The button on the other pages (button.mjs) only leads here, with the path of the page it was on. */
import { loadApi } from '../app/api.js'
import { $, h, button, status } from '../app/ui.js'
import { current, start } from '../app/accounts.mjs'
import { takeNote } from '../secret/pass-on.mjs'
import * as U from './setup.mjs'
import * as E from './envelope.mjs'

const box = $('#feedback'), send = await loadApi(), at = new URLSearchParams(location.search).get('on') ?? '/'
const on = /^\/[A-Za-z0-9/_.-]{0,200}$/.test(at) ? at : '/'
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

/** "Set up feedback on this device?": the reader, its key to compare, and one press that also starts an account of this browser when there is none. */
async function offer(setup) {
    const says = h('p', { class: 'progress', role: 'status', id: 'fb-says' })
    box.replaceChildren(h('h2', {}, 'Set up feedback on this device?'),
        h('p', {}, 'What you write here goes, encrypted, to ', h('strong', {}, setup.to.label || 'the team of Send'), '. Only they can read it. Nobody else, not even we on this page, can.'),
        h('p', {}, 'Their key: ', h('code', { id: 'fb-key' }, setup.to.fingerprint), '. Compare it with what they told you.'),
        h('p', { class: 'muted' }, current() ? 'It is kept in an identity of this browser.' : 'This starts an identity of this browser, with one press, and keeps it there.'),
        h('p', { class: 'row-actions' }, button('Set it up', async () => {
            try {
                let account = current()
                if (account && !account.keys) return status(says, 'An identity of this tab cannot keep the key of this device. Start an identity that stays, in the User area, and give the picture again.', 'error')
                if (!account) { start('never'); account = current() }
                await signer(account, true); account.storage.setItem(U.KEY, U.kept(setup)); localStorage.setItem(U.ON, '1')
                write(account)
            } catch (e) { status(says, e.message, 'error') }
        }, '', { id: 'fb-yes' }), ' ', button('No', () => { box.replaceChildren(h('p', {}, 'Nothing was kept.')) }, 'secondary', { id: 'fb-no' })), says)
}

/** The message: some words and perhaps a picture; the page adds where it was written, the version and the size of the window. */
async function write(account) {
    const kept = keptOf(account), me = kept && await signer(account)
    if (!kept || !me) return box.replaceChildren(h('p', {}, 'Feedback is not set up on this device. It needs the picture that sets it up.'))
    const setup = await U.read(U.text({ ...kept, bundle: { ...kept.to } })), text = h('textarea', { id: 'fb-text', rows: '6', maxlength: String(E.LIMITS.text) })
    const picture = h('input', { type: 'file', id: 'fb-picture', accept: 'image/png,image/jpeg,image/webp' }), says = h('p', { class: 'progress', role: 'status', id: 'fb-says' })
    const go = button('Send it', async () => {
        go.disabled = true; status(says, 'Encrypting it, in this browser…'); says.classList.add('going')
        try {
            const f = picture.files[0], image = f ? { type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) } : null
            const version = document.querySelector('[data-version]')?.dataset.version ?? ''
            const r = E.record({ on, version, w: innerWidth, h: innerHeight, text: text.value, image }), first = !account.storage.getItem(FIRST)
            const payload = await E.seal({ send, record: r, signer: me, to: setup.to, card: first ? new Uint8Array(await crypto.subtle.exportKey('spki', me.publicKey)) : null })          // the first message brings this device's key; the reader pins it after comparing
            const res = await fetch(`${setup.endpoint}/api/vault/append/write/${setup.vault}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ append_token: setup.token, payload }) })
            if (!res.ok || !(await res.json().catch(() => ({}))).ok) throw new Error(res.status === 404 ? 'The lane did not take it: this device may need a new picture.' : `The lane did not take it (${res.status}). Try again in a moment.`)
            account.storage.setItem(FIRST, '1'); says.classList.remove('going'); status(says, 'Sent. Thank you.', 'ok'); text.value = ''; picture.value = ''
        } catch (e) { says.classList.remove('going'); status(says, e.message, 'error') } finally { go.disabled = false }
    }, '', { id: 'fb-send' })
    box.replaceChildren(h('h2', {}, 'Tell us'), h('p', { class: 'muted' }, 'About ', h('code', {}, on), '. It goes encrypted to ', h('strong', {}, setup.to.label || 'the team of Send'), ', signed by this device: ', h('code', { id: 'fb-device' }, await E.signerOf(me.publicKey)), '.'),
        h('label', { for: 'fb-text' }, 'What you want us to know'), text, h('label', { for: 'fb-picture' }, 'A picture, if it helps (up to 3 MB)'), picture,
        h('p', { class: 'row-actions' }, go, ' ', h('a', { class: 'btn secondary', href: on, id: 'fb-back' }, 'Back to the page')), says)
}

const note = takeNote(['feedback'])
if (note) { try { offer(await U.read(note.sealed)) } catch (e) { box.replaceChildren(h('p', { class: 'sg-warn', id: 'fb-wrong' }, e.message)) } }
else { const account = current(); if (account) write(account); else box.replaceChildren(h('p', {}, 'Feedback is not set up on this device. It needs the picture that sets it up.')) }

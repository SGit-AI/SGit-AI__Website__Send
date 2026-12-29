/* hand-on.mjs: "Send or keep it", the part under the result of a tool (Issues__Send #415, the first slice). It is loaded at the first press, so the page of a tool
 * stays as small as it was, and it is the same for every tool. The second slice adds "Save as a file" and "For one person" to the picture.
 *
 *   handOn(place, { name, back })   one way at a time, show('picture' | 'file' | 'google' | 'transfer'), and "Change" (#474). For the picture: the live picture of Send (../secret/live.mjs) with what was just made in it, encrypted and opened by six words that stand beside it.
 *                                Copy, drag or save it; it opens on /open/. Gives { set(text), show(way), clear() }: set() after every new result, clear() when the page is left.
 *                                The last two go on to the box that sends, for the own Google Drive, or our server when this browser has an access key.
 *   toKeys(sealed)               the backup of a key pair, encrypted with its words, goes on to /keys/, which asks for the words
 *   toSend(der)                  a public key that was read goes on to /send/, with its owner chosen
 *
 * What goes on to another page goes as the note of this tab (../secret/pass-on.mjs and ../for.js): one tab, one minute, read once, never in an address.
 * Nothing here sends anything: the pages of the tools refuse every connection (their policy), and tests/test_tools.mjs proves it. */
import { h, saveAs, askFirst, ourPage } from '../app/ui.js'
import { keepCard } from '../secret/live.mjs'
import { ROOM } from '../secret/carry.mjs'
import { randomWords } from '../secret/api.mjs'
import { leaveNote } from '../secret/pass-on.mjs'
import { keys } from './api.mjs'

const WORDS = 6, DAYS = 7, KIND = { id: 'drawn', shape: 'drawn' }, ART = { drawing: 0, mood: 0 }
const SAYS = { making: 'Making it', ready: 'Ready. This picture opens it, with the words.', long: 'Too long for a picture', error: 'There is no picture' }
const canCopy = () => !!(navigator.clipboard?.write && window.ClipboardItem)

/** What stands on top of each way. */
const TITLES = { picture: 'A picture', file: 'A file', google: 'Through your Google Drive', transfer: 'Through our server' }

export function handOn(place, { name = 'send-secret.png', back = () => {} } = {}) {
    let route = 'picture'
    const image = h('img', { id: 'tool-card', alt: 'The picture with what you made, encrypted', width: '1200', height: '1500' }), says = h('p', { class: 'live-says', id: 'tool-card-says' })
    const did = h('p', { class: 't-says', id: 'tool-card-did', role: 'status' }), fresh = () => randomWords(WORDS).join(' ')
    let words = fresh(), taken = false, told = true, took = new Set()          // words that went out with one picture never open another one
    let text = '', forOne = false, person = null, sign = null          // for one person: who it is ({ to, print, name }), and their signer when they swapped keys (../app/signed.js)
    const live = keepCard({ image, name, limit: ROOM, changed: state => { says.textContent = SAYS[state] ?? '' }, taken: (card, how) => { gone('picture'); if (how === 'drag') did.textContent = 'You dragged the picture out of this page.' } })
    const line = h('b', { translate: 'no' }, words), said = h('button', { type: 'button', class: 'btn secondary', id: 'tool-told', hidden: true }, 'I have told them')
    const gone = what => { if (forOne) return; taken = true; took.add(what); told = false; said.hidden = false; askFirst(line, () => told) }          // the words are on this page only
    said.addEventListener('click', () => { told = true; said.hidden = true; did.textContent = 'Good. You can close this page.' })
    const card = () => live.now() ? Promise.resolve(live.now()) : live.ready()
    const copy = canCopy() && h('button', { type: 'button', class: 'btn', id: 'copy-tool-card' }, 'Copy the picture'), save = h('button', { type: 'button', class: copy ? 'btn secondary' : 'btn', id: 'save-tool-card' }, 'Save the picture')
    copy?.addEventListener('click', async () => {          // the promise goes in at once, in the press, because some browsers allow it only there
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': card().then(c => c.file) })]); gone('picture'); did.textContent = 'Picture copied. Paste it in the chat.' } catch { did.textContent = 'Not copied. Save the picture instead.' }
    })
    save.addEventListener('click', async () => { try { const c = await card(); saveAs(c.file, c.file.name, 'image/png'); gone('picture'); did.textContent = 'Picture saved. Send it in any chat.' } catch { did.textContent = 'There is no picture yet.' } })

    // ---------- save as a file: the same encrypted text as the picture, which /open/ takes; plain only when the person says so ----------
    const file = h('button', { type: 'button', class: 'btn', id: 'save-tool-file' }, 'Save the file'), plain = h('button', { type: 'button', class: 'btn secondary', id: 'save-tool-plain' }, 'Save it, not encrypted')
    const txt = name.replace(/\.png$/, '.txt'), save8 = (lines, as) => saveAs(new TextEncoder().encode(lines.join('\n')), as, 'text/plain')
    file.addEventListener('click', async () => {
        try {
            const c = await card()
            save8([forOne ? 'A secret for send.sgit.ai, encrypted for one person. Only their key opens it.' : `A secret for send.sgit.ai, encrypted. ${WORDS} words open it, and they are not in this file.`, '',
                'To open it: go to https://send.sgit.ai/open/ and give it this file, or paste the text below.', '', c.block, ''], txt)
            gone('file'); did.textContent = forOne ? 'Saved, encrypted for them. Send the file in any chat or e-mail.' : 'Saved, encrypted. Send the file, and say the words on a call.'
        } catch { did.textContent = 'There is nothing to save yet.' }
    })
    plain.addEventListener('click', () => { if (!text) return; save8([text, ''], txt.replace(/^send-/, 'plain-')); did.textContent = 'Saved, not encrypted. Whoever finds the file can read it: keep it in a safe place.' })

    // ---------- who opens it: the six words, or one person ----------
    const radio = (value, label, small, on) => h('label', {}, h('input', { type: 'radio', name: 'tool-who', value, checked: on, autocomplete: 'off' }), h('span', {}, h('b', {}, label), ' ', h('small', {}, small)))
    const contact = h('select', { id: 'tool-contact', 'aria-describedby': 'tool-person-says' }), keyFile = h('input', { type: 'file', id: 'tool-key-picture', accept: 'image/png,image/jpeg,image/webp', 'aria-describedby': 'tool-person-says' })
    const personSays = h('p', { class: 't-says', id: 'tool-person-says', role: 'status' }), wordsLine = h('p', { id: 'tool-words' }, 'The words that open it: ', line, '. Say them on a call, not in the same chat.')
    const contactLabel = h('label', { class: 't-label', for: 'tool-contact' }, 'Who is it for?'), keyLabel = h('label', { class: 't-label', for: 'tool-key-picture' }, 'Or the picture of their key')
    const forWhom = h('div', { id: 'tool-person', hidden: true }, contactLabel, contact, keyLabel, keyFile, personSays); let looked = null          // the look for contacts, once
    const who = h('fieldset', { id: 'tool-who' }, h('legend', {}, 'Who opens it?'), h('div', { class: 't-pick' }, radio('words', 'Whoever has the six words', 'and the picture or the file', true), radio('person', 'One person', 'with their key: a contact, or the picture of their key', false)))
    who.addEventListener('change', async e => {
        forOne = e.target.value === 'person'; forWhom.hidden = !forOne; draw()
        if (forOne) await (looked ??= fillContacts())
        feed()
    })
    async function fillContacts() {
        contact.replaceChildren(h('option', { value: '' }, 'Choose a contact'))
        const kept = (await indexedDB.databases?.().catch(() => []))?.some(d => d.name === 'send.sgit.ai.keys')          // a browser with no contacts gets no place made for them here: the tools keep nothing
        const all = kept ? await import('../app/keystore.js').then(m => m.contacts.list()).catch(() => null) : []          // null: we could not look, which is not the same as none
        for (const c of (all ?? []).sort((a, b) => a.name.localeCompare(b.name, 'en-GB'))) contact.append(h('option', { value: c.fingerprint, translate: 'no' }, c.name))
        contact.hidden = contactLabel.hidden = !all?.length          // nothing to choose from is not shown (issue 476)
        if (!all?.length) { keyLabel.textContent = 'Choose their key picture'; if (!person) personSays.textContent = all ? 'You have no contacts in this browser. Give the picture of their key.' : 'We could not look at your contacts. Give the picture of their key.' }
    }
    // ---------- on to the box that sends: a small text file, encrypted on the way (../app/photo-in.js). Nothing is sent before the person presses there ----------
    const onSays = h('p', { class: 't-says', id: 'tool-on-says', role: 'status' }), go = h('button', { type: 'button', class: 'btn', id: 'tool-continue' }, 'Continue to Send'); go.addEventListener('click', () => goOn(route))
    async function goOn(way) {
        if (!text) return
        if (way === 'google' && !(await import('../app/google.js').catch(() => null))?.canSend()) { onSays.textContent = 'Google Drive does not work here. Take another way.'; return }
        if (forOne) await (looked ??= fillContacts())
        if (forOne && !person) { const at = contact.hidden ? keyFile : contact; personSays.textContent = contact.hidden ? 'Choose first who it is for: give the picture of their key.' : 'Choose first who it is for: a contact, or the picture of their key.'; at.focus({ preventScroll: true }); return forWhom.scrollIntoView({ block: 'nearest' }) }
        const file = new File([text], name.replace(/^send-|\.png$/g, '') + '.txt', { type: 'text/plain' })
        try {
            const to = forOne && await keys.publicKeyText(person.to)
            if (!await (await import('../app/photo-in.js')).put(file, false, { way, who: forOne ? '' : 'passphrase' })) throw 0
            if (to) (await import('../for.js')).goTo(to, '/'); else location.href = '/'
        } catch { onSays.textContent = 'Your browser did not let us take it there. Save it as a file, and choose that file on Send.' }
    }
    let round = 0
    /** Who it is for: nothing is made for them until it is known whether it is signed, so that nothing goes out unsigned by mistake. */
    async function choose(get) {
        const mine = ++round; person = null; sign = null; feed(); personSays.textContent = 'Reading their key…'
        try {
            const { publicText, name, itself } = await get(); if (mine !== round) return
            const { publicKey, fingerprint } = await keys.readPublicKey(publicText), signer = await import('../app/signed.js').then(m => m.signerFor(SEND, fingerprint)).catch(() => null); if (mine !== round) return
            person = { to: publicKey, print: fingerprint, name: '' }; sign = signer?.wrap ? (t, tpl) => signer.wrap(t, tpl) : null
            const contactNow = await import('../app/keystore.js').then(m => m.contacts.get(fingerprint)).catch(() => null)
            personSays.replaceChildren(...name ? ['For ', h('b', { translate: 'no' }, name), itself ? ', who calls themselves so.' : '.'] : ['For the owner of this key.'], ' ', sign ? 'Signed by you, because you swapped keys.' : signer?.say ?? 'Not signed: you have not swapped keys with them.', ...contactNow && !contactNow.compared ? [' ', 'Not compared yet.'] : [])          // each part by itself: a name is never changed by a translation
        } catch (e) { if (mine === round) personSays.textContent = e.message || 'We could not read a key there.' }
        feed()
    }
    contact.addEventListener('change', () => { keyFile.value = ''; if (!contact.value) { person = null; personSays.textContent = ''; return feed() } choose(async () => { const c = await (await import('../app/keystore.js')).contacts.get(contact.value); return { publicText: c.publicText, name: c.name } }) })
    keyFile.addEventListener('change', () => { const f = keyFile.files[0]; if (!f) return; contact.value = ''; choose(() => keyOf(f)) })

    function feed() { if (text) live.set(forOne ? { text, words: null, person, sign, days: DAYS, template: { id: '' }, kind: KIND, artwork: ART } : { text, words, days: DAYS, template: { id: '' }, kind: KIND, artwork: ART }, { soon: true }) }

    // ---------- one way at a time (issue 474). "Change" goes back to all of them, and what was made and chosen stays ----------
    const title = h('h3', { id: 'tool-route', tabindex: '-1' }), change = h('button', { type: 'button', class: 'btn secondary', id: 'tool-change' }, 'Change'); change.addEventListener('click', () => back(route))
    const picture = h('div', { class: 'live', id: 'tool-live' }, image, says), taking = h('div', { class: 'h-btns' }, copy || '', save, file, said)
    const flat = h('details', { class: 't-plain' }, h('summary', {}, 'Save it as plain text instead'), h('p', {}, 'Not encrypted: whoever finds the file can read it. Only for a place that is safe already, such as your password manager.'), h('p', {}, plain))
    const note = h('p', { class: 'muted' }), on = h('div', { id: 'tool-on' }, h('p', {}, 'It goes on to the home page of Send, as a small file. You see it there, and nothing is sent before you press. You can take it back later. Six new words open it, or the person that you chose.'), h('div', { class: 'h-btns' }, go), onSays)
    function draw() {
        const here = route === 'picture' || route === 'file'; title.textContent = TITLES[route]; who.querySelector('small').textContent = here ? `and the ${route}` : 'and the picture that you get there'
        picture.hidden = save.hidden = route !== 'picture'; if (copy) copy.hidden = save.hidden; file.hidden = flat.hidden = route !== 'file'
        taking.hidden = did.hidden = note.hidden = !here; on.hidden = here; wordsLine.hidden = !here || forOne; said.hidden = !here || forOne || told; onSays.textContent = ''
        note.textContent = !here ? '' : `Whoever has the ${route} opens it at send.sgit.ai, for ${DAYS} days: with the words, or with their key when it is for one person. It was encrypted in this browser, and nothing was sent.`
    }
    place.replaceChildren(h('div', { class: 't-route' }, title, change), who, forWhom, picture, wordsLine, taking, did, flat, note, on)
    return {
        set: next => { if (next === text) return; text = next; if (taken) did.replaceChildren(h('span', { 'data-before': true }, `The ${took.size > 1 ? 'picture and the file that you took open' : took.has('file') ? 'file that you saved opens' : 'picture that you took opens'} with: `, h('b', { translate: 'no' }, words))); else if (!did.querySelector('[data-before]')) did.textContent = ''; if (taken) { words = line.textContent = fresh(); taken = false; took.clear() } feed() },          // the words of a picture already taken, closed to any translation, also the browser's own (security round 262)
        show: to => { route = to; draw(); title.focus({ preventScroll: true }); title.scrollIntoView({ block: 'nearest' }) },
        clear: () => { text = ''; live.clear() },
    }
}

/** What signed.js needs of the API, from the release that this page pins: the keys, and random bytes. */
const SEND = { keys, crypto: { randomBytes: n => crypto.getRandomValues(new Uint8Array(n)) } }
/** The public key in one of our pictures: the picture of a public key, or a key card (issue 410). { publicText, name, itself }: itself when the name is only what the card says. */
async function keyOf(file) {
    const { inPicture } = await import('../app/picture.js'), got = await inPicture(file)
    if (got.kind === 'public-key') return { publicText: got.text, name: '' }
    if (got.kind === 'card') { const read = await (await import('../secret/key-card.mjs')).readCard(got.card); return { publicText: await keys.publicKeyText(read.encryptKey), name: read.name, itself: true } }
    throw new Error('This picture has no public key in it. Ask them for the picture of their key.')
}

/** false: this browser keeps no notes, and nothing was left. */
export function toKeys(sealed) {
    if (!leaveNote(sealed, 'backup')) return false
    location.href = ourPage('/keys/'); return true
}

const pem = der => `-----BEGIN PUBLIC KEY-----\n${btoa(String.fromCharCode(...der)).replace(/.{64}/g, '$&\n').trim()}\n-----END PUBLIC KEY-----`
export async function toSend(der) {
    const text = await keys.publicKeyText((await keys.readPublicKey(pem(der))).publicKey)
    ;(await import('../for.js')).goTo(text, '/send/')
}

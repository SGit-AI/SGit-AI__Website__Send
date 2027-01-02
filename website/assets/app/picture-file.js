/* picture-file.js: a file of up to 20 MB in a picture, with no account and no server (Issues__Send #280). It loads only when a file goes
 * this way, or when a picture is given: nothing of it is on a page before that.
 *
 *   make()   encrypts the file as every file is (lock.js: six words, one person's key, or anyone who has it), and draws it into a
 *            picture in slices, with a bar and Cancel (send.js, watch). ../secret/file-picture.mjs is the format
 *   after()  the page after: the picture, Save before Copy, "Send it as a file, not as a photo", and the words to tell them
 *            and "Another design" (#463): each press draws the same encrypted file again, with the same words and key
 * Opening one is picture-file-look.js, which loads without the drawing.
 *
 * The key part is never put in an address or in storage, and the words on the card are never trusted: what the page says comes from
 * what it read and opened. The name inside the file is a stranger's text: open-file.js shows it as text. */
import { h, bytesLabel, button, row, status, saveAs, askFirst } from './ui.js'
import { lockFile, lockSecret } from './lock.js'
import { orStop } from './wire.js'
import { whoLine } from './who.js'
import { styled } from './send-look.js'
import { pictureSays } from './says-picture.js'
import { giveSteps, inChat, theirPage, sentIt, fileBox, whereItIs, friendMessage } from './after-steps.js'
import { makePicture, sizeFor, LIMITS } from '../secret/file-picture.mjs'
import { pictureCard, pictureAlt } from '../secret/file-picture-card.mjs'
import { DESIGNS, CARDS, photo } from '../secret/file-picture-art.mjs'

export const MOST = LIMITS.file, NAME = 'a-file-for-you.png'
/** For the card: as a person says it, 1.8 MB or 14 MB. */
const short = n => n < 1024 ? `${n} bytes` : n < 1000 * 1024 ? `${Math.ceil(n / 1024)} KB` : `${n < 10 * 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') : Math.round(n / 1048576)} MB`

/** view: watch() of send.js, with step(name), made(fraction) and signal. Gives { png, alt, again(design), says }: png is a File, again() gives a new one with another design and with what stands on it now, and says is the row that decides that (#935): says.changed is for after(). */
export async function make({ send, file, how, view }) {
    if (file.size > MOST) throw Object.assign(new Error(`This file is ${bytesLabel(file.size)}. A picture takes up to ${bytesLabel(MOST)}.`), { code: 'ELARGE' })
    const title = document.querySelector('#stage-title'); if (title) title.textContent = 'Making the picture'          // nothing is sent: watch() of send.js says "Sending"
    const pair = how.opens === 'pair', locked = await orStop(view.signal, lockFile(send, file, pair ? { opens: 'open' } : how, { onProgress: view.step })), size = short(file.size)
    let keyPart = locked.keyPart, key = null, unsigned = '', gone = null
    if (how.opens === 'person') {          // signed for a contact with a key card (#882, security 30 Dec): the record of the file as it is, for their card, goes inside the seal with the key
        let record = null, card = null; try { record = await (await import('./signed.js')).fileRecord(send, how.to.fingerprint, { stored: new Uint8Array(await file.arrayBuffer()), name: file.name, kind: file.type, along: how.along ? (c, out) => { card = c; gone = out } : null }) } catch (e) { if (e.code !== 'EUNSIGNED') throw e; unsigned = e.message }
        if (record) { const C = await import('../secret/file-card.mjs'); keyPart = await orStop(view.signal, lockSecret(send, C.pack({ where: C.IN, key: locked.keyString, record, card }), how, null, C.TEMPLATE)) }
    }
    if (pair) {          // #522 b: the 43 characters sealed as a secret of the open kind whose name ends in a fresh mark. The picture carries the data half; the key half is a picture of its own, and the bare key goes nowhere
        const { makePair } = await import('../secret/live.mjs')
        const made = await orStop(view.signal, makePair({ text: locked.keyPart, template: { id: 'key' }, days: 0, artwork: { drawing: 0, mood: 0 } }, () => !view.signal.aborted, '', ['key']))
        if (!made) throw Object.assign(new Error('Stopped. Nothing was made.'), { why: 'stopped' })
        keyPart = send.secret.toText(made.data); key = made.key
    }
    const about = { changed: null, later: false }, says = await pictureSays({ file, size, drive: false, until: '', seed: '', plain: true, changed: soon => { if (about.changed) about.changed(soon); else about.later = true } }), lines = () => ({ size, opens: how.opens, says: says.lines({ opens: how.opens }) })
    const at = sizeFor(new TextEncoder().encode(keyPart).length + locked.payload.length)
    const again = async (design, { signal, progress } = {}) => new File([await makePicture({ keyPart, payload: locked.payload, card: pictureCard({ width: at.width, look: design.look, ...lines() }), art: design.art(), signal, progress })], NAME, { type: 'image/png' })
    return { png: await again(DESIGNS[0], { signal: view.signal, progress: view.made }), get alt() { return `The picture to send. ${pictureAlt(lines())}` }, again, key, unsigned, gone, says: Object.assign(about, { node: says.node }) }
}

/** make() and after(), and what send.js keeps of it: { heading, close, feed }. */
export async function sent({ send, file, how, view, box, look, again, called }) {
    const made = await make({ send, file, how, view }), shown = await after({ box, file, how, made, look, again, called })
    return { ...shown, feed() {} }
}

/** A small drawing of a design, for its button: the ground of the card, and below it the drawing itself. */
function small(design) {
    const c = h('canvas', { width: '96', height: '136', 'aria-hidden': 'true' }), x = c.getContext('2d'), top = 36, rows = 100, paint = design.art()(96 * 4, rows * 4), one = new Float32Array(96 * 4 * 3), dots = x.createImageData(96, rows)
    x.fillStyle = CARDS[design.look].ground; x.fillRect(0, 0, 96, top); x.fillStyle = CARDS[design.look].band; x.fillRect(8, 24, 80, 6); x.fillStyle = CARDS[design.look].ink; x.fillRect(8, 10, 46, 6)
    for (let y = 0; y < rows; y++) { paint(y * 4 + 2, one); for (let i = 0; i < 96; i++) for (let k = 0; k < 4; k++) dots.data[(y * 96 + i) * 4 + k] = k === 3 ? 255 : one[(i * 4 + 2) * 3 + k] }
    x.putImageData(dots, 0, top); return c
}
/** A person's own photo as the design. Only its dots are used, at most 1600 wide or high, and made smaller while it is read, because a photo of 48 megapixels would take 190 MB (security round 89): nothing that is hidden in the file comes along. */
async function ownPhoto(file) {
    const size = (await import('../secret/picture.mjs')).sizeOf(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer())), most = size && Math.max(size.width, size.height) > 1600 && { [size.width > size.height ? 'resizeWidth' : 'resizeHeight']: 1600, resizeQuality: 'high' }
    const b = await (most ? createImageBitmap(file, most) : createImageBitmap(file)), k = Math.min(1, 1600 / Math.max(b.width, b.height)), width = Math.max(1, Math.round(b.width * k)), height = Math.max(1, Math.round(b.height * k)), c = Object.assign(document.createElement('canvas'), { width, height }), x = c.getContext('2d')
    x.fillStyle = '#fff'; x.fillRect(0, 0, width, height); x.drawImage(b, 0, 0, width, height); b.close(); const rgba = x.getImageData(0, 0, width, height).data; c.width = c.height = 0
    return { id: 'photo', name: 'Your own photo', look: 'night', art: () => photo({ width, height, rgba }) }
}
/** "Another design": one button for each, and one for an own photo. use(design): draws it, and gives false when it could not. */
function designs(use) {
    const says = h('p', { class: 'progress', role: 'status', id: 'design-says' }), pick = h('input', { type: 'file', accept: 'image/*', id: 'design-photo', class: 'hidden' }), all = []
    const press = async (b, get) => {
        for (const x of all) x.disabled = true; says.textContent = 'Drawing it again…'
        try { const d = await get(); if (d) { await use(d); for (const x of all) x.setAttribute('aria-pressed', String(x === b)); says.textContent = `Now with this design: ${d.name}. The file, and what opens it, are the same.` } } catch { says.textContent = 'That did not work, so the picture is as it was. Choose another one.' }
        for (const x of all) x.disabled = false; b.focus({ preventScroll: true })
    }
    for (const d of DESIGNS) { const b = h('button', { type: 'button', class: 'design', 'aria-pressed': String(d === DESIGNS[0]), 'data-design': d.id }, small(d), h('span', {}, d.name)); b.addEventListener('click', () => press(b, () => d)); all.push(b) }
    const own = h('button', { type: 'button', class: 'design', 'aria-pressed': 'false', 'data-design': 'photo' }, h('span', { class: 'design-own', 'aria-hidden': 'true' }, '+'), h('span', {}, 'Your own photo')); all.push(own)
    own.addEventListener('click', () => pick.click()); pick.addEventListener('change', () => { const f = pick.files[0]; pick.value = ''; if (f) press(own, () => ownPhoto(f)) })
    return h('details', { class: 'more', id: 'designs' }, h('summary', {}, 'Another design'), h('div', {}, h('div', { class: 'designs' }, ...all), pick, h('p', { class: 'muted' }, 'With your own photo: everybody who sees the picture sees that photo.'), says))
}

/** The page after. box: where it goes. look: the small picture of the file, or nothing. again: the row with "Send another". called: what it is, when it is words with files (#844), and not one file. Gives { heading, close }. */
export async function after({ box, file, how, made, look, again, called = { name: file.name, one: true } }) {
    await styled()
    let url = URL.createObjectURL(made.png); const canCopy = !!(navigator.clipboard?.write && window.ClipboardItem), canShare = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [made.png] })
    const did = h('p', { class: 'progress', role: 'status', id: 'give-says' }), heading = h('h2', { tabindex: '-1' })
    const steps = giveSteps((n, by) => {
        heading.textContent = n === 3 ? 'Done. Now it is their turn' : n === 1 ? made.key ? 'Now give them the two pictures' : 'Now give them the picture' : made.key ? 'Now send the key picture in another chat' : by === 'copy' ? 'Now paste it in your e-mail' : 'Now send it, as a file'
        sentOne.classList.toggle('hidden', n === 3); turn.classList.toggle('hidden', n !== 3)
    }), given = by => { if (steps.now === 1) steps.to(by === 'share' && !made.key ? 3 : 2, by) }
    const sentOne = sentIt(() => {
        if (made.key && !(taken && keyTaken)) return
        steps.to(3); heading.focus({ preventScroll: true })
    }), turn = h('p', { id: 'their-turn', class: 'hidden' }, 'This page does not learn when they open it. Ask them, in the chat.')
    /** The picture is with the person now: only then is the file more than on this page. For take.js, whose tool lets go of its film at that word. */
    const handed = () => {
        if (made.key) pairActions()
        if (taken && keyTaken) document.dispatchEvent(new CustomEvent('send-given', { detail: file }))
    }
    let taken = false; const where = whereItIs()
    async function give(by) {
        try {
            if (by === 'save') saveAs(made.png, NAME, 'image/png'); else if (by === 'copy') await navigator.clipboard.write([new ClipboardItem({ 'image/png': made.png })]); else await navigator.share({ files: [made.png] })
            taken = true; where.say(by === 'save' && NAME); handed(); made.gone?.(); status(did, { save: 'Picture saved. Send it as a file, in any chat or e-mail.', copy: 'Picture copied. Paste it in an e-mail. For a chat, save it, and send it as a file.', share: 'Picture shared. Look in the chat: if it went as a photo, your file is not in it any more. Save it, and send it as a file.' }[by], 'ok'); given(by)
        } catch (e) { status(did, e.name === 'AbortError' ? 'Nothing was shared.' : `Not ${by === 'copy' ? 'copied' : 'shared'}. Save the picture, and send it as a file.`, 'error') }
    }
    const shown = h('img', { src: url, alt: made.alt, id: 'file-picture', class: 'file-picture' }), note = h('p', { class: 'muted', id: 'picture-note' }), sized = () => { note.textContent = `The picture is ${bytesLabel(made.png.size)}. A chat that makes pictures smaller, or turns them into photos, loses the file. Nothing left this browser: no server has the file or its key.` }
    let design = DESIGNS[0], drawing = 0, soon = 0
    /** Drawn again, with another design or other words. Until it is there nothing can be taken: the picture of before may have a name on it that was just taken off. */
    const redraw = async (d = design) => {
        const mine = ++drawing, takes = () => box.querySelectorAll('#give-save, #give-copy, #give-share'); clearTimeout(soon); for (const b of takes()) b.disabled = true; shown.classList.add('making')
        try { const png = await made.again(d); if (mine !== drawing) return; design = d; made.png = png; const old = url; shown.src = chat.img.src = url = URL.createObjectURL(png); URL.revokeObjectURL(old); shown.alt = made.alt; taken = false; sized(); status(did, ''); if (steps.now !== 1) steps.to(1) } finally { if (mine === drawing) { for (const b of takes()) b.disabled = false; shown.classList.remove('making') } }
    }
    const other = made.again && designs(redraw)
    if (made.says) made.says.changed = now => { if (now) return void redraw().catch(() => {}); drawing++; for (const b of box.querySelectorAll('#give-save, #give-copy, #give-share')) b.disabled = true; clearTimeout(soon); soon = setTimeout(() => redraw().catch(() => {}), 700) }          // while a title is typed, only the last one is drawn
    sized()
    const buttons = row(button('Save the picture', () => give('save'), '', { id: 'give-save' })), asFile = h('p', { class: 'as-file', id: 'as-file' }, h('strong', {}, 'Send it as a file, not as a photo.'), ' A photo is made smaller, and then your file is gone. In a chat, look for "Document" or "File" where you attach something.')
    // Many chats make a photo of a picture that is pasted or shared, and then the file in it is gone. So these two do not stand beside Save
    const others = (canCopy || canShare) && h('details', { class: 'more', id: 'other-ways' }, h('summary', {}, 'Copy or share it, for an e-mail'), h('div', {}, h('p', {}, 'Not for a chat: many chats make a photo of a picture that is pasted or shared, and then the file in it is gone.'),
        row(canCopy && button('Copy the picture', () => give('copy'), 'secondary', { id: 'give-copy' }), canShare && button('Share the picture', () => give('share'), 'secondary', { id: 'give-share' }))))
    let keyTaken = !made.key; const keyUrl = made.key && URL.createObjectURL(made.key.file)
    const keyBox = made.key ? h('figure', { class: 'pair-one', id: 'pair-key' }, h('img', { src: keyUrl, alt: made.key.alt ?? '', width: '600', height: '750' }), h('figcaption', {}, h('b', {}, '2. In another chat:'), ' the key picture. It survives a photo.'),
        row(button('Save the key picture', () => {
            saveAs(made.key.file, made.key.file.name, 'image/png')
            keyTaken = true
            handed(); status(did, '')
            if (!taken) {
                steps.to(1)
                buttons.querySelector('#give-save').focus()
            }
        }, '', { id: 'save-pair-key' }))) : ''
    function pairActions() {
        const done = sentOne.querySelector('#i-sent-it')
        done.disabled = !(taken && keyTaken)
        done.classList.toggle('secondary', done.disabled)
        keyBox.querySelector('#save-pair-key').classList.toggle('secondary', keyTaken)
        buttons.querySelector('#give-save').classList.toggle('secondary', taken)
    }
    if (made.key) pairActions()
    const who = made.key ? h('p', { class: 'sg-warn', id: 'pair-who' }, h('strong', {}, '1. In one chat: this picture, as a file.'), ' 2. In another chat: the key picture. Each alone opens nothing. Whoever has both can open the file, so never send them together.') : how.opens === 'open' ? h('p', { class: 'sg-warn', id: 'anyone' }, h('strong', {}, 'Anyone who has this picture can open the file, for ever.'), ' It cannot be ended or taken back. Give it only to the right person.') : whoLine(how, 'picture')
    const message = friendMessage(made.key ? `I sent you a file in two pictures, in two different chats. Save both, then open them here: ${location.origin}/open/\nPlease do not pass them on.` : `${called.one ? 'I sent you a file in a picture.' : 'I sent you something in a picture.'} Save the picture, then open it here: ${location.origin}/open/\n${how.opens === 'passphrase' ? 'It asks for a passphrase. I will tell you that another way.' : how.opens === 'person' ? 'Only your own key opens it.' : 'Please do not pass the picture on.'}`)
    const chat = inChat(url, NAME), yours = fileBox(file, [['Where it is', 'In the picture, encrypted'], ['Size', bytesLabel(file.size)]], note)
    if (made.key) { steps.fill(1, 'Save this picture, for one chat', shown, made.says?.node, buttons, asFile, did, others); steps.fill(2, 'Send the key picture in another chat', where.node, keyBox, message, sentOne) }
    else { steps.fill(1, 'Save the picture', shown, made.says?.node, buttons, asFile, did, others); steps.fill(2, 'Send it as a file, not as a photo', where.node, chat.node, h('p', { id: 'as-document' }, 'Attach it with "Document" or "File", and not with "Photo".'), message, sentOne) }
    steps.fill(3, 'They open it', theirPage(look, called.name), h('p', { id: 'opens-at' }, !called.one ? 'They give the picture to the page Open, in the browser that has their key. All of it opens there.' : how.opens === 'person' ? 'They give the picture to the page Open, in the browser that has their key. The file opens there.' : 'They give the picture to the page Open, and the file opens there. They need no account.'), turn)
    box.replaceChildren(h('div', { class: 'sent-top' }, look || '', h('div', {}, heading, h('p', { id: 'sent-name' }, h('strong', {}, called.name), ' ', h('span', {}, !called.one ? 'are encrypted, and in this picture.' : 'is encrypted, and in this picture.')))),
        steps.node, again, h('div', { class: 'after-two' }, h('section', { class: 'after-box', id: 'result-main' }, h('h3', {}, 'Who can open it'), who, other || ''), yours.node))
    if (made.unsigned) box.prepend(h('p', { class: 'sg-warn', id: 'sent-unsigned' }, made.unsigned))          // signed was meant, and could not be: said, never a guess (#882)
    steps.to(1); if (made.says?.later) made.says.changed(true)          // the length of a film came while the picture was made
    askFirst(heading, () => taken && keyTaken)          // a picture that nobody took is nowhere else
    return { heading, close() { clearTimeout(soon); drawing++; yours.close(); URL.revokeObjectURL(url); if (keyUrl) URL.revokeObjectURL(keyUrl) } }
}

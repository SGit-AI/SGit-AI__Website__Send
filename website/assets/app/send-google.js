/* send-google.js: "In your own Google Drive" on /send/. What the page shows for it, and the whole send: lock the file
 * here, save it in the person's Drive, share it, and say where it is. How its key is handed over is chosen after that: hand-over.js. No access token of ours, and no request to us.
 * send.js calls show() from its draw(), and send() when the person sends. Who can open it is lock.js's answer, as for every place. */
import { openUrl, accountNow } from './api.js'
import { $, h, bytesLabel, button as makeButton, status } from './ui.js'
import { orStop } from './wire.js'
import { lockFile, lockedHow } from './lock.js'
import * as google from './google.js'

/** again(...what): shows this in place of the result, with the box for the next file under it. */
export function googleWay({ send, cfg, el, allHere, again, redraw = () => {} }) {
    const radio = $('input[name=where][value=google]')
    const box = $('#google-options'), button = $('#google-sign-in'), out = $('#google-sign-out'), says = $('#google-says'), to = $('#google-me')
    if (google.canSend()) { $('#google-coming').remove(); $('#try-google').classList.remove('hidden') } else if (document.documentElement.dataset.inside) $('#google-coming').textContent = 'not inside another app'

    /** Signed in: "Drive connected" at the top of the box, with its menu, drive-menu.js, only while Google is switched on. "Sign in" is in the bar of every page. */
    const as = $('#signed-as'), back = () => $('nav.site .sign').focus(); let menu = null
    function drawTop() {
        const on = google.isSignedIn(), can = google.canSend()
        if (!can || !on) as.classList.add('hidden')
        if (!on) { as.open = false; to.classList.add('hidden'); return }
        menu ??= allHere('app/drive-menu.js').then(() => import('./drive-menu.js')).then(m => m.driveMenu({ google, as, to, other, leave: async () => { await leave(); back() }, said: (t, k) => { redraw(); draw(t, k); back() } })); menu.then(show => { as.classList.toggle('hidden', !can || !google.isSignedIn()); show() }).catch(() => { menu = null })          // seen once its look is here, send-file.css
    }
    document.addEventListener('click', e => { if (as.open && !as.contains(e.target)) as.open = false })          // as every menu: a press beside it, or Escape, closes it
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && as.open) { as.open = false; as.querySelector('summary').focus() } })
    function draw(text, kind = '') {
        const on = google.isSignedIn()
        drawTop()
        button.classList.toggle('hidden', on)
        out.classList.toggle('hidden', !on)
        status(says, text ?? '', kind)
    }

    async function signIn(another = false) {
        if (navigator.onLine === false) {          // with no connection the window shows only an error of the browser, and this page would wait for it with no end (a walk of 31 December, offline just before the press)
            const filed = !!el.picked?.textContent.trim()          // "Another account" and the box's own button can be pressed with no file chosen: then there is no file to speak of
            const e = Object.assign(new Error(filed ? 'There is no connection now. Your file is still here: connect again, and press once more.' : 'There is no connection now. Connect again, and press once more.'), { why: 'offline' }); draw(e.message, 'error'); throw e
        }
        draw('Waiting for the Google window…')
        try { await google.signIn({ another, onClosed: () => draw('The Google window looks closed. If you closed it, sign in again. If it is still open, carry on there.') }); draw(undefined, 'ok'); redraw() }
        catch (e) { if (e.why !== 'again') { draw(e.message, 'error'); throw e } }
    }
    /** Another account: Google asks which one. Until it answers, and when it does not, the one from before stays. */
    async function other() {
        const was = google.whoAmI().catch(() => ({}))          // not waited for here: Safari blocks a window that does not open straight from the press
        try { await signIn(true) } catch { return as.querySelector('summary').focus() }
        const { email: before } = await was, now = (await google.whoAmI().catch(() => ({}))).email; as.querySelector('summary').focus()
        if (now && google.isSignedIn()) draw(now === before ? 'It is the same account as before.' : `Your files go to ${now} now.`, 'ok')          // the other account is only forgotten here, never ended at Google (#511)
    }
    async function leave() { google.signOut(); redraw(); draw('Disconnected here: nothing changed on your other devices or in Drive. The sign-in ends at Google within the hour. On a shared computer, sign out of Google too.') }
    button.addEventListener('click', () => signIn().catch(() => {}))
    out.addEventListener('click', leave)

    /** What the preview of a large file is, and the way to send without it (#840, security). */
    const LARGE = 8 * 1024 * 1024, wants = h('input', { type: 'checkbox', id: 'with-preview', checked: true, 'aria-describedby': 'preview-says' })          // LARGE: as FROM in preview.mjs, which does not load with the page
    const offer = h('div', { id: 'preview-offer', class: 'hidden' }, h('p', {}, h('label', {}, wants, ' With a small preview')), h('p', { id: 'preview-says', class: 'muted' }, 'They see a small picture of it, its name, its size and its length before they download it. The preview is encrypted like the file, and Google cannot read it.'))
    box.append(offer)
    /** on: this place is chosen. one: there is one file, or none yet. size: of that file. */
    function show({ on, one, size = 0 }) {
        offer.classList.toggle('hidden', size < LARGE)
        radio.disabled = !one || !google.canSend()
        box.classList.toggle('hidden', !on)
        if (on) draw()
    }

    /** view: what the box shows while it is sent, and its Cancel, see watch() in send.js. */
    async function sendIt(file, how, view) {
        if (file.size > google.MAX_BYTES) throw new Error(`This way takes files of up to ${bytesLabel(google.MAX_BYTES)} for now, and this one is ${bytesLabel(file.size)}.`)
        if (!google.isSignedIn()) { draw(); throw new Error('Sign in with Google first.') }
        const { signal } = view
        const locked = await orStop(signal, lockFile(send, file, how, { onProgress: view.step }))
        view.bytes(0, locked.payload.length)
        const ahead = beside(file, locked.keyString)          // the preview of a large file goes at the same time (#840)
        let sent; try { sent = await google.put(locked.payload, { signal, onProgress: view.bytes }) } catch (e) { dropLater(ahead); throw e }
        const { fileId, name } = sent
        view.step('complete')
        try { await google.share(fileId, () => view.bytes(1, 1, 'google')) } catch (e) {
            dropLater(ahead); if (signal.aborted) await google.undo(fileId, name)
            const { binned } = await google.remove(fileId).catch(() => ({}))
            throw new Error(`${e.message} ${binned ? 'We put the encrypted file in the bin of your Drive.' : `The encrypted file is still in your Drive, as "${name}". Nobody else has a link to it.`}`)
        }
        if (signal.aborted) { dropLater(ahead); await google.undo(fileId, name) }
        const previewId = await pointed(fileId, ahead)
        if (signal.aborted) { dropLater(ahead); await google.undo(fileId, name) }
        view.last()          // from here on it is sent, and "Take it back" is the way
        const address = `g.${fileId}`, label = how => `${file.name}${lockedHow(how)} (in your Google Drive)`
        // The keyring has the address and the key as it was handed over: hand-over.js changes both when the person chooses another way.
        const entry = cfg.ring.add({ kind: send.KEYRING_KINDS.TRANSFER, label: label(how), value: `${address}/${locked.keyPart ?? ""}`, where: 'google-drive', fileId, ...previewId && { previewId }, link: google.googleLink({ openUrl: openUrl(), fileId }), size: file.size })
        import('./files-count.js').then(m => m.countSent({ files: [file], bytes: file.size, way: 'drive' })).catch(() => {}); import('./credit.mjs').then(m => m.note('drive')).catch(() => {})      // number, size step, type and way, apart (Issues__Send #853); nothing about the account
        status(el.prog, `Saved: ${bytesLabel(locked.payload.length)}, encrypted, in your own Google Drive. We never had it.`, 'ok')
        return { address, place: 'google', until: 'It works until the sender takes it back', note: 'It works until you take it back. This way has no end date and no limit on downloads.', locked, entry, label, back: takeBack({ file, name, fileId, entry, previewId }) }
    }
    /** The preview of a large file, in the same Drive: its id, or null. It never stops the sending: without it the file opens as before. Not for a file whose key is cut in two pictures or words to say: they have no key as text. */
    async function beside(file, keyString) {
        let id = null
        try {
            if (file.size < LARGE || !keyString || !wants.checked) return null
            await allHere('app/preview.mjs'); const P = await import('./preview.mjs'); if (file.size < P.FROM) return null
            id = (await google.put(await P.lock(send, await P.make(file), keyString), { preview: true })).fileId; await google.share(id); return id
        } catch { if (id) google.undo(id, '').catch(() => {}); return null }
    }
    const SOON = 8000, dropLater = ahead => { ahead.then(id => id && google.undo(id, '')).catch(() => {}) }          // when the large file is not sent after all: for good, as the file itself, so that "Nothing was saved in your Drive" is so
    /** The large file says where its preview is. When it does not come soon after the file, the file goes without it. */
    async function pointed(fileId, ahead) {
        const id = await Promise.race([ahead, new Promise(ok => setTimeout(ok, SOON, undefined))])
        if (id) try { await google.pointToPreview(fileId, id); return id } catch { /* then without */ }
        if (id !== null) dropLater(ahead); return null
    }

    /** The button that takes it back, for the page after the sending. */
    function takeBack({ file, name, fileId, entry, previewId }) {
        const back = makeButton('Take it back', null, 'secondary', { id: 'take-back' }), tells = h('p', { id: 'take-back-says', class: 'progress', role: 'status' })
        back.addEventListener('click', async () => {
            if (navigator.onLine === false) return status(tells, 'There is no connection now. Nothing was taken back yet: connect again, and press once more.', 'error')          // the Google window would show only an error of the browser, and this would wait for it (#1225)
            back.disabled = true
            try {
                if (!google.isSignedIn()) { status(tells, 'Sign in with Google once more, in the small window.'); await google.signIn({ onClosed: () => { back.disabled = false } }) }
                back.disabled = true
                status(tells, 'Taking it back…')
                const { binned, gone } = await google.remove(fileId); if (previewId) await google.remove(previewId)
                cfg.ring.update(entry.id, { label: `${file.name} (taken back)`, revoked: new Date().toISOString(), link: null })
                const head = h('h2', { id: 'taken-back', tabindex: '-1' }, 'Taken back')
                again(
                    head,
                    h('p', {}, `What you gave out for ${file.name} does not open any more. ${gone ? 'The encrypted file was not in your Drive any more.' : binned ? 'The encrypted file is in the bin of your Google Drive.' : `We could not put the encrypted file in the bin. It is still in your Drive, as ${name}, and it is not shared.`}`),
                    h('p', { class: 'muted' }, 'Google can take a moment to stop everywhere.'))
                draw(); head.scrollIntoView({ block: 'center' }); head.focus({ preventScroll: true })         // the page became shorter, and a phone stayed below it (#1324)
            } catch (e) { if (e.why !== 'again') { status(tells, e.message, 'error'); back.disabled = false; draw() } }
        })
        return [h('p', {}, 'This stops the sharing and puts the encrypted file in the bin of your Drive. It cannot undo a copy that somebody already has.'),
            h('p', {}, back), tells,
            h('p', { class: 'muted' }, 'Do you want to do it later? Open your Google Drive, find ', h('span', { class: 'mono' }, name), ', stop sharing it, and delete it. It is in ', h('a', { href: '/sent/' }, 'the list of what you sent'), ', on this device.')]
    }
    drawTop()      // "Sign in" is in the bar from the start
    const me = accountNow(); if (me?.drive && me.storage.getItem('send.sgit.ai.in-step')) import('./drive-step.mjs').then(m => m.follow({ google, place: el.result })).catch(() => {})          // its persona in Drive, in step by itself (#866)
    const anew = () => { redraw(); draw() }; google.ready.then(() => { if (google.isSignedIn()) anew() }); google.onChange(anew)          // a sign-in that this browser kept, and another tab that signed in or out (#658)
    return { MOST: google.MAX_BYTES, radio, show, send: sendIt, canSend: google.canSend, signedIn: google.isSignedIn, along: google.along, signIn }
}

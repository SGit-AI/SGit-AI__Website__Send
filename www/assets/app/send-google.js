/* send-google.js: "In your own Google Drive" on /send/. What the page shows for it, and the whole send: lock the file
 * here, save it in the person's Drive, share it, and say where it is. How its key is handed over is chosen after that: hand-over.js. No access token of ours, and no request to us.
 * send.js calls show() from its draw(), and send() when the person sends. Who can open it is lock.js's answer, as for every place. */
import { openUrl } from './api.js'
import { $, h, bytesLabel, button as makeButton, status } from './ui.js'
import { orStop } from './wire.js'
import { lockFile, lockedHow } from './lock.js'
import * as google from './google.js'
import { count as tally, sizeBand } from '../obs/count.js'

/** again(...what): shows this in place of the result, with the box for the next file under it. */
export function googleWay({ send, cfg, el, again, redraw = () => {} }) {
    const radio = $('input[name=where][value=google]')
    const box = $('#google-options'), button = $('#google-sign-in'), out = $('#google-sign-out'), says = $('#google-says'), card = $('#google-me')
    if (google.canSend()) { $('#google-coming').remove(); $('#try-google').classList.remove('hidden') } else if (document.documentElement.dataset.inside) $('#google-coming').textContent = 'not inside another app'

    /** Signed in: photo, name and e-mail, from this page's memory. If the photo or the call fails, the first letter, and the sending goes on. */
    let shown = '', me = null
    async function showMe() {
        const on = google.isSignedIn(); card.classList.toggle('hidden', !on); if (!on) { shown = ''; return }
        if (shown) return; shown = 'asking'
        const who = me = await google.whoAmI().catch(() => ({ name: '', email: '', photo: '' })), canvas = $('#google-photo'), x = canvas.getContext('2d')
        $('#google-name').textContent = who.name || 'Signed in with Google'; $('#google-mail').textContent = who.email; shown = 'yes'
        const photo = await google.photoOf(who.photo)
        x.clearRect(0, 0, canvas.width, canvas.height)
        if (photo) x.drawImage(photo, 0, 0, canvas.width, canvas.height)
        else { x.fillStyle = getComputedStyle(card).getPropertyValue('--sg-accent') || 'teal'; x.fillRect(0, 0, 96, 96); x.fillStyle = '#fff'; x.font = '600 48px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((who.name || who.email || 'G').slice(0, 1).toUpperCase(), 48, 52) }
    }
    /** "Sign in" at the top of the box: Google first, and an access key. Signed in, who it is, and Sign out. All of it only while Google is switched on. */
    const top = $('#sign-in'), as = $('#signed-as')
    function drawTop(who) {
        const on = google.isSignedIn(), can = google.canSend()
        top.classList.toggle('hidden', on); as.classList.toggle('hidden', !can || !on); $('#sign-in-google').classList.toggle('hidden', !can)      // "Sign in" is there from the start; Google in it only while it is switched on
        if (who) { $('#signed-name').textContent = who.name || who.email || 'Signed in with Google'; const from = $('#google-photo'), to = $('#signed-photo'); to.getContext('2d').drawImage(from, 0, 0, to.width, to.height) }
    }
    $('#sign-in-google').addEventListener('click', () => { top.open = false; signIn().catch(() => {}) })
    $('#signed-out').addEventListener('click', () => out.click())
    document.addEventListener('click', e => { if (top.open && !top.contains(e.target)) top.open = false })      // as every menu: a press beside it, or Escape, closes it
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && top.open) { top.open = false; top.querySelector('summary').focus() } })
    function draw(text, kind = '') {
        const on = google.isSignedIn()
        showMe().then(() => drawTop(on && shown === 'yes' ? me : null)); drawTop()
        button.classList.toggle('hidden', on)
        out.classList.toggle('hidden', !on)
        status(says, text ?? '', kind)
    }

    async function signIn() {
        draw('Waiting for the Google window…')
        try { await google.signIn({ onClosed: () => draw('The Google window looks closed. If you closed it, sign in again. If it is still open, carry on there.') }); draw(undefined, 'ok'); redraw() }
        catch (e) { if (e.why !== 'again') { draw(e.message, 'error'); throw e } }
    }
    button.addEventListener('click', () => signIn().catch(() => {}))
    out.addEventListener('click', async () => {
        const ended = await google.signOut()
        redraw(); draw(ended ? 'Signed out. The sign-in has ended at Google too.' : 'Signed out here. Google did not confirm it, so the sign-in ends there by itself within the hour.')      // the box first, then what Google said
    })

    /** on: this place is chosen. one: there is one file, or none yet. */
    function show({ on, one }) {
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
        const { fileId, name } = await google.put(locked.payload, { signal, onProgress: view.bytes })
        view.step('complete')
        try { await google.share(fileId) } catch (e) {
            if (signal.aborted) await google.undo(fileId, name)
            const { binned } = await google.remove(fileId).catch(() => ({}))
            throw new Error(`${e.message} ${binned ? 'We put the encrypted file in the bin of your Drive.' : `The encrypted file is still in your Drive, as "${name}". Nobody else has a link to it.`}`)
        }
        if (signal.aborted) await google.undo(fileId, name)
        view.last()          // from here on it is sent, and "Take it back" is the way
        const address = `g.${fileId}`, label = how => `${file.name}${lockedHow(how)} (in your Google Drive)`
        // The keyring has the address and the key as it was handed over: hand-over.js changes both when the person chooses another way.
        const entry = cfg.ring.add({ kind: send.KEYRING_KINDS.TRANSFER, label: label(how), value: `${address}/${locked.keyPart}`, where: 'google-drive', fileId, link: google.googleLink({ openUrl: openUrl(), fileId }), size: file.size })
        tally('file.sent', sizeBand(file.size))      // as the two other ways: one step and its size band, nothing about Google or the account (issue 385)
        status(el.prog, `Saved: ${bytesLabel(locked.payload.length)}, encrypted, in your own Google Drive. We never had it.`, 'ok')
        return { address, place: 'google', until: 'It works until the sender takes it back', note: 'It works until you take it back. This way has no end date and no limit on downloads.', locked, entry, label, back: takeBack({ file, name, fileId, entry }) }
    }

    /** The button that takes it back, for the page after the sending. */
    function takeBack({ file, name, fileId, entry }) {
        const back = makeButton('Take it back', null, 'secondary', { id: 'take-back' }), tells = h('p', { id: 'take-back-says', class: 'progress', role: 'status' })
        back.addEventListener('click', async () => {
            back.disabled = true
            try {
                if (!google.isSignedIn()) { status(tells, 'Sign in with Google once more, in the small window.'); await google.signIn({ onClosed: () => { back.disabled = false } }) }
                back.disabled = true
                status(tells, 'Taking it back…')
                const { binned, gone } = await google.remove(fileId)
                cfg.ring.update(entry.id, { label: `${file.name} (taken back)`, revoked: new Date().toISOString(), link: null })
                again(
                    h('h2', {}, 'Taken back'),
                    h('p', {}, `What you gave out for ${file.name} does not open any more. ${gone ? 'The encrypted file was not in your Drive any more.' : binned ? 'The encrypted file is in the bin of your Google Drive.' : `We could not put the encrypted file in the bin. It is still in your Drive, as ${name}, and it is not shared.`}`),
                    h('p', { class: 'muted' }, 'Google can take a moment to stop everywhere.'))
                draw()
            } catch (e) { if (e.why !== 'again') { status(tells, e.message, 'error'); back.disabled = false; draw() } }
        })
        return [h('p', {}, 'This stops the sharing and puts the encrypted file in the bin of your Drive. It cannot undo a copy that somebody already has.'),
            h('p', {}, back), tells,
            h('p', { class: 'muted' }, 'Do you want to do it later? Open your Google Drive, find ', h('span', { class: 'mono' }, name), ', stop sharing it, and delete it. The address and the key are kept in ', h('a', { href: '/keys/' }, 'your keys'), ' on this device.')]
    }
    drawTop()      // "Sign in" is in the bar from the start
    return { MOST: google.MAX_BYTES, radio, show, send: sendIt, canSend: google.canSend, signedIn: google.isSignedIn, signIn }
}

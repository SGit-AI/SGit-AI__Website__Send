/* send-google.js: "In your own Google Drive" on /send/. What the page shows for it, and the whole send: lock the file
 * here, save it in the person's Drive, share it, and build the link. No access token of ours, and no request to us.
 * send.js calls show() from its draw(), and send() when the person sends. Who can open it is lock.js's answer, as for every place. */
import { openUrl } from './api.js'
import { $, h, bytesLabel, button as makeButton, status } from './ui.js'
import { lockFile, lockedHow } from './lock.js'
import * as google from './google.js'
import { count as tally, sizeBand } from '../obs/count.js'

export function googleWay({ send, cfg, el, showResult, redraw = () => {} }) {
    const radio = $('input[name=where][value=google]')
    const box = $('#google-options'), button = $('#google-sign-in'), out = $('#google-sign-out'), stop = $('#google-stop'), says = $('#google-says'), card = $('#google-me')
    let stopper = null
    if (google.canSend()) { $('#google-coming').remove(); $('#try-google').classList.remove('hidden') }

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
        out.classList.toggle('hidden', !on || !!stopper)
        stop.classList.toggle('hidden', !stopper)
        status(says, text ?? (on ? '' : 'Google opens in a small window. We keep the sign-in only while this page is open.'), kind)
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
    stop.addEventListener('click', () => stopper && stopper.abort())

    /** on: this place is chosen. one: there is one file, or none yet. */
    function show({ on, one }) {
        radio.disabled = !one || !google.canSend()
        box.classList.toggle('hidden', !on)
        if (on && !stopper) draw()
    }

    async function sendIt(file, how, hand) {
        if (file.size > google.MAX_BYTES) throw new Error(`This way takes files of up to ${bytesLabel(google.MAX_BYTES)} for now, and this one is ${bytesLabel(file.size)}.`)
        if (!google.isSignedIn()) { draw(); button.focus(); throw new Error('Sign in with Google first.') }
        stopper = new AbortController(); draw()
        try {
            status(el.prog, 'Encrypting the file in this browser…')
            const locked = await lockFile(send, file, how)
            const { fileId, name } = await google.put(locked.payload, { signal: stopper.signal, onProgress: (n, all, lost) => status(el.prog, lost ? 'The connection was lost. Carrying on from where it stopped…' : `Saving the encrypted file in your Drive: ${Math.floor(100 * n / all)}%`) })
            stopper = null; draw()
            status(el.prog, 'Letting anyone with the link fetch the encrypted file…')
            try { await google.share(fileId) } catch (e) {
                const { binned } = await google.remove(fileId).catch(() => ({}))
                throw new Error(`${e.message} ${binned ? 'We put the encrypted file in the bin of your Drive.' : `The encrypted file is still in your Drive, as "${name}". Nobody else has a link to it.`}`)
            }
            done({ file, name, fileId, key: locked.keyPart, how, hand, size: locked.payload.length })
        } finally { stopper = null; draw() }
    }

    /** key: what the link may carry, the key itself or the locked one. */
    function done({ file, name, fileId, key, how, hand, size }) {
        const openUrlHere = openUrl(), whole = google.googleLink({ openUrl: openUrlHere, fileId, key }), apart = hand === 'link-only'
        const link = apart ? google.googleLink({ openUrl: openUrlHere, fileId }) : whole
        const entry = cfg.ring.add({ kind: send.KEYRING_KINDS.TRANSFER, label: `${file.name}${lockedHow(how)} (in your Google Drive)`, value: `g.${fileId}/${key}`, where: 'google-drive', fileId, link, size: file.size })
        tally('file.sent', sizeBand(file.size))      // as the two other ways: one step and its size band, nothing about Google or the account (issue 385)
        status(el.prog, `Saved: ${bytesLabel(size)}, encrypted, in your own Google Drive. We never had it.`, 'ok')
        showResult({ link, how, keyLine: apart ? key : '', title: `${file.name} is ready to hand over`, note: 'It works until you take it back. This way has no end date and no limit on downloads.' })
        const back = makeButton('Take it back', null, 'secondary', { id: 'take-back' }), tells = h('p', { id: 'take-back-says', class: 'progress', role: 'status' })
        $('#again').parentElement.before(h('details', { class: 'take-back' }, h('summary', {}, 'Take it back, now or later'),      // behind one line, after the QR code (issue 385)
            h('p', {}, 'This stops the sharing and puts the encrypted file in the bin of your Drive. It cannot undo a copy that somebody already has.'),
            h('p', {}, back), tells,
            h('p', { class: 'muted' }, 'Do you want to do it later? Open your Google Drive, find ', h('span', { class: 'mono' }, name), ', stop sharing it, and delete it. The link and the key are kept in ', h('a', { href: '/keys/' }, 'your keys'), ' on this device.')))
        back.addEventListener('click', async () => {
            back.disabled = true
            try {
                if (!google.isSignedIn()) { status(tells, 'Sign in with Google once more, in the small window.'); await google.signIn({ onClosed: () => { back.disabled = false } }) }
                back.disabled = true
                status(tells, 'Taking it back…')
                const { binned, gone } = await google.remove(fileId)
                cfg.ring.update(entry.id, { label: `${file.name} (taken back)`, revoked: new Date().toISOString(), link: null })
                el.result.replaceChildren(
                    h('h2', {}, 'Taken back'),
                    h('p', {}, `The link to ${file.name} does not open any more. ${gone ? 'The encrypted file was not in your Drive any more.' : binned ? 'The encrypted file is in the bin of your Google Drive.' : `We could not put the encrypted file in the bin. It is still in your Drive, as ${name}, and it is not shared.`}`),
                    h('p', { class: 'muted' }, 'Google can take a moment to stop everywhere.'))
                status(el.prog, ''); el.go.disabled = false; document.getElementById('send-form').classList.remove('hidden'); draw()      // the form comes back under it (#385)
            } catch (e) { if (e.why !== 'again') { status(tells, e.message, 'error'); back.disabled = false; draw() } }
        })
    }
    drawTop()      // "Sign in" is in the bar from the start
    return { MOST: google.MAX_BYTES, radio, show, send: sendIt, canSend: google.canSend, signedIn: google.isSignedIn, signIn }
}

/* send-google.js: "In your own Google Drive" on /send/. What the page shows for it, and the whole send: lock the file
 * here, save it in the person's Drive, share it, and build the link. No access token of ours, and no request to us.
 * send.js calls show() from its draw(), and send() when the person sends. Who can open it is lock.js's answer, as for every place. */
import { openUrl } from './api.js'
import { $, h, bytesLabel, button as makeButton, status } from './ui.js'
import { lockFile, lockedHow } from './lock.js'
import * as google from './google.js'

export function googleWay({ send, cfg, el, showResult }) {
    const radio = $('input[name=where][value=google]'), friendly = $('input[name=how][value=friendly]')
    const box = $('#google-options'), button = $('#google-sign-in'), out = $('#google-sign-out'), stop = $('#google-stop'), says = $('#google-says')
    let stopper = null
    if (google.configured()) { $('#google-coming').remove(); $('#try-google').classList.remove('hidden') }

    function draw(text, kind = '') {
        const on = google.isSignedIn()
        button.classList.toggle('hidden', on)
        out.classList.toggle('hidden', !on || !!stopper)
        stop.classList.toggle('hidden', !stopper)
        status(says, text ?? (on ? 'You are signed in with Google, for this page only.' : 'Google opens in a small window. We keep the sign-in only while this page is open.'), kind)
    }

    async function signIn() {
        draw('Waiting for the Google window…')
        try { await google.signIn({ onClosed: () => draw('The Google window looks closed. If you closed it, sign in again. If it is still open, carry on there.') }); draw(undefined, 'ok') }
        catch (e) { if (e.why !== 'again') { draw(e.message, 'error'); throw e } }
    }
    button.addEventListener('click', () => signIn().catch(() => {}))
    out.addEventListener('click', async () => {
        const ended = await google.signOut()
        draw(ended ? 'Signed out. The sign-in has ended at Google too.' : 'Signed out here. Google did not confirm it, so the sign-in ends there by itself within the hour.')
    })
    stop.addEventListener('click', () => stopper && stopper.abort())

    /** on: this place is chosen. one: there is one file, or none yet. The words to say aloud make a link on our server, so they are not for here. */
    function show({ on, one }) {
        radio.disabled = !one || !google.configured()
        box.classList.toggle('hidden', !on)
        if (on && friendly.checked) $('input[name=how][value=link]').checked = true
        friendly.disabled = on
        if (on && !stopper) draw()
    }

    async function sendIt(file, how, hand) {
        if (file.size > google.MAX_BYTES) throw new Error(`This way takes files of up to ${bytesLabel(google.MAX_BYTES)} for now, and this one is ${bytesLabel(file.size)}.`)
        if (!google.isSignedIn()) { draw(); $('#more').open = true; button.focus(); throw new Error('Sign in with Google first, under "More choices".') }
        stopper = new AbortController(); draw()
        try {
            status(el.prog, 'Locking the file in this browser…')
            const locked = await lockFile(send, file, how)
            const { fileId, name } = await google.put(locked.payload, { signal: stopper.signal, onProgress: (n, all, lost) => status(el.prog, lost ? 'The connection was lost. Carrying on from where it stopped…' : `Saving the locked file in your Drive: ${Math.floor(100 * n / all)}%`) })
            stopper = null; draw()
            status(el.prog, 'Letting anyone with the link fetch the locked file…')
            try { await google.share(fileId) } catch (e) {
                const { binned } = await google.remove(fileId).catch(() => ({}))
                throw new Error(`${e.message} ${binned ? 'We put the locked file in the bin of your Drive.' : `The locked file is still in your Drive, as "${name}". Nobody else has a link to it.`}`)
            }
            done({ file, name, fileId, key: locked.keyPart, how, hand, size: locked.payload.length })
        } finally { stopper = null; draw() }
    }

    /** key: what the link may carry, the key itself or the locked one. */
    function done({ file, name, fileId, key, how, hand, size }) {
        const openUrlHere = openUrl(), whole = google.googleLink({ openUrl: openUrlHere, fileId, key }), apart = hand === 'link-only'
        const link = apart ? google.googleLink({ openUrl: openUrlHere, fileId }) : whole
        const entry = cfg.ring.add({ kind: send.KEYRING_KINDS.TRANSFER, label: `${file.name}${lockedHow(how)} (in your Google Drive)`, value: `g.${fileId}/${key}`, where: 'google-drive', fileId, link, size: file.size })
        status(el.prog, `Saved: ${bytesLabel(size)}, locked, in your own Google Drive. We never had it.`, 'ok')
        showResult({ link, how, keyLine: apart ? key : '', title: `${file.name} is ready to hand over`, note: 'It works until you take it back. This way has no end date and no limit on downloads.' })
        const back = makeButton('Take it back', null, 'secondary', { id: 'take-back' }), tells = h('p', { id: 'take-back-says', class: 'progress', role: 'status' })
        $('#result-main').append(
            h('p', {}, h('strong', {}, 'Take it back')),
            h('p', {}, 'This stops the sharing and puts the locked file in the bin of your Drive. It cannot undo a copy that somebody already has.'),
            h('p', {}, back), tells,
            h('p', { class: 'muted' }, 'Do you want to do it later? Open your Google Drive, find ', h('span', { class: 'mono' }, name), ', stop sharing it, and delete it. The link and the key are kept in ', h('a', { href: '/keys/' }, 'your keys'), ' on this device.'))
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
                    h('p', {}, `The link to ${file.name} does not open any more. ${gone ? 'The locked file was not in your Drive any more.' : binned ? 'The locked file is in the bin of your Google Drive.' : `We could not put the locked file in the bin. It is still in your Drive, as ${name}, and it is not shared.`}`),
                    h('p', { class: 'muted' }, 'Google can take a moment to stop everywhere.'))
                status(el.prog, ''); el.go.disabled = false; draw()
            } catch (e) { if (e.why !== 'again') { status(tells, e.message, 'error'); back.disabled = false; draw() } }
        })
    }
    return { radio, show, send: sendIt }
}

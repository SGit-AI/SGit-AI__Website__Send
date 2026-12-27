/* picture.js: what is in a picture that somebody gives to one of our pages (issues 209 and 222).
 *
 * Nothing is uploaded and nothing is kept here: the picture is read in this browser. The home page and /send/ only want to know
 * what kind of picture it is, with look and glance. They open no secret and hand nothing over: the person goes on to the page
 * that opens it, and gives the picture once more there. /open/, and the pages that take a key, read the bytes with inPicture. The
 * one exception is a public key, which is not secret. A private key in a picture is dropped here, and nobody gets it. */
import { h, button, row } from './ui.js'
import { leaveNote, small, AGAIN } from '../secret/pass-on.mjs'

const IMAGE = /\.(png|jpe?g|webp|gif|heic|heif|avif|svg|tiff?|bmp)$/i
export const isPicture = file => file.type ? file.type.startsWith('image/') : IMAGE.test(file.name || '')

/** What the reader could not do, in words. Everything else it says means that it found nothing of ours. */
const UNSURE = {
    EDAMAGED: 'There may be a code in this picture, but we could not read it.',
    ENEWER: 'This picture was made with a newer version of our page. Load this page again, and try once more.',
    ETWO: 'There is more than one card in this picture. Tap one of them first, so that you see it alone, and take the screenshot then.',
    EMORE: 'There may be more than one code in this picture. Tap one of the pictures first, so that you see it alone, and take the screenshot then.',
    ESLOW: 'It took too long to look for a secret in this picture.',
    ELARGE: 'This picture is too large for us to look for a secret in it.',
    ELOAD: 'A part of this page did not arrive, so we could not look for every kind of secret in this picture. Load the page again.',
    EKIND: 'We cannot look for a secret in this kind of picture.',
    EBROKEN: 'This picture is not complete, so we could not look for a secret in it.',
}

/** { ours: true, kind, forOne } for a secret, { ours: true, kind, key } for a public key, { ours: true, kind, sealed } for a locked access key and for the key of a file, { ours: true, kind } for a private one,
 *  or { ours: false, text } with a sentence for the person. It never throws. */
export async function look(file) {
    try {
        return { ours: true, ...kindOf(await inPicture(file)) }
    } catch (e) {
        return { ours: false, text: unread(e) }
    }
}
/** The same for a photo that somebody only wants to send: a short look at a small copy, and null unless one of ours was really read. */
export async function glance(file) {
    try {
        return kindOf(await inPicture(file, { brief: true }))
    } catch { return null }
}
/** All that these two take from the reader. The low half of the first byte of a secret says how it opens, and 3 is for one person. */
const kindOf = ({ kind, text, bytes, sealed, card, letter }) => kind === 'public-key' ? { kind, key: text } : kind === 'access-key' || kind === 'file' ? { kind, sealed } : kind === 'card' || kind === 'answer' ? { kind, card } : kind === 'letter' ? { kind, letter } : { kind, forOne: kind === 'secret' && (bytes[0] & 15) === 3, ...kind === 'secret' && { bytes } }      // the encrypted bytes, for the note to the page that opens them (issue 385)
/** Why nothing was read, for the person. nothing: what we looked for. */
export const unread = (e, nothing = 'no secret') => UNSURE[e.code] || (/^E/.test(e.code || '') ? `This is not one of our pictures: we found ${nothing} in it.` : 'We could not look for a secret in this picture.')

/** What is in one of our pictures: { bytes, kind, text or sealed }, see ../secret/carry.mjs. It throws an error with a code when there is nothing. */
export async function inPicture(file, { brief = false } = {}) {
    const [{ loadPicture }, { readPicture }, { whatIs }] = await Promise.all([import('../secret/picture.mjs'), import('../secret/kinds/index.mjs'), import('../secret/carry.mjs')])
    const picture = await loadPicture(file, brief ? { longest: 1600 } : {})
    try { const bytes = await readPicture(picture, undefined, { brief }); return { bytes, ...whatIs(bytes) } } finally { picture.close() }
}

/** What to say about one of our pictures, and the main button for it: [text, action]. */
export const about = (found, ours = OURS) => found.kind === 'public-key' ? [PUBLIC, TO_CONTACTS] : found.kind === 'private-key' ? [PRIVATE, TO_AGENTS] : found.kind === 'access-key' ? [ACCESS, TO_SETTINGS] : found.kind === 'file' ? [FILE, TO_OPEN] : found.kind === 'card' || found.kind === 'answer' ? [SWAP, ['Go to the home page', () => { location.href = '/' }]] : [ours, found.forOne ? TO_OPEN : TO_SECRET]
const PUBLIC = 'This is the picture of a public key. With it you can encrypt something for its owner. Give it once more to the page of your contacts: this page did not keep it.'
const PRIVATE = 'This is the picture of a PRIVATE key. We did not keep it. If it is the key of a test agent, it belongs with the prompt on the page of the test agents. Any other private key is only for its owner: show it to nobody.'
const ACCESS = 'This is an access key for sending files, encrypted in a picture. Settings opens it, and asks before it keeps anything. Give it the picture once more there: this page did not keep it.', TO_SETTINGS = ['Go to Settings', () => { location.href = '/settings/' }]
const FILE = 'This is one of our pictures. It opens a file that somebody sent. Give it once more to the page that opens files: this page did not keep it, and did not ask for the file.'
const TO_CONTACTS = ['Go to your contacts', () => { location.href = '/contacts/' }], TO_AGENTS = ['Go to the test agents', () => { location.href = '/test-agents/' }], TO_OPEN = ['Go to the page that opens it', () => { location.href = '/open/' }]
const SWAP = 'This is a key card, or the answer to one. Drop it in the box at the top of the home page.'
const OURS = 'This is one of our pictures, with a secret in it. It opens on a page of its own, which keeps nothing. Give it the picture once more there: this page did not keep it, and does not pass it on.'
const TO_SECRET = ['Go to the page that opens it', () => { leaveNote('', AGAIN); location.href = '/secret/' }]

/** One of our pictures with a secret in it goes on to the page that opens it, at once, with a small copy of the picture for that page to show (issue 406). As a note in this tab, read once and for a
 *  minute, and never in an address. false: this browser keeps no notes, so the person gives it once more there. file: the picture, or nothing. sealed: the encrypted text, or found.bytes.
 *  as: 'file' for the picture of a file, with found.sealed. That one opens on /open/, because /secret/ can fetch nothing (issue 418). */
export async function passOn(sealed, file, as) {
    if (typeof sealed !== 'string') sealed = 's.' + btoa(String.fromCharCode(...sealed)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    let one = false, copy; try { one = (atob(sealed.slice(2, 6).replace(/-/g, '+').replace(/_/g, '/')).charCodeAt(0) & 15) === 3 } catch { /* the page there says what is wrong */ }
    if (file) try { const { loadPicture } = await import('../secret/picture.mjs'), picture = await loadPicture(file, { longest: 900 }), canvas = document.createElement('canvas'); picture.show(canvas, 900); picture.close(); copy = small(canvas) } catch { /* then without it */ }
    if (!leaveNote(sealed, as ?? (one ? 'person' : file ? 'picture' : 'text'), copy)) return false
    location.href = as || one ? '/open/' : '/secret/'; return true
}
/** Asks in `box` what to do with a picture. actions: [label, what to do]. The first is the main button. */
export const ask = (box, text, actions) => box.replaceChildren(h('p', {}, text), ...(actions.length ? [row(...actions.map(([label, act], i) => button(label, act, i ? 'secondary' : '')))] : []))

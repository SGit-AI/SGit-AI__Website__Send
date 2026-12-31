/* picture.js: what is in a picture that somebody gives to one of our pages (issues 209 and 222).
 *
 * Nothing is uploaded or kept: the picture is read in this browser. look and glance, for the home page and /send/, only say what kind it is, and open no secret.
 * /open/, and the pages that take a key, read the bytes with inPicture. A public key is not secret and goes on; a private one is dropped here. */
import { h, button, row } from './ui.js'
import { leaveNote, small, AGAIN } from '../secret/pass-on.mjs'

const IMAGE = /\.(png|jpe?g|webp|gif|heic|heif|avif|svg|tiff?|bmp)$/i
export const isPicture = file => file.type ? file.type.startsWith('image/') : IMAGE.test(file.name || '')

/** { ours: true, kind, forOne } for a secret, { ours: true, kind, key } for a public key, { ours: true, kind, sealed } for a locked access key and for the key of a file, { ours: true, kind } for a private one,
 *  or { ours: false, text } with a sentence for the person. It never throws. */
export async function look(file) {
    try {
        return { ours: true, ...kindOf(await inPicture(file)) }
    } catch (e) {
        return { ours: false, text: await import('./picture-wrong.js').then(m => m.unread(e), () => 'We could not look for a secret in this picture.') }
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

/** What is in one of our pictures: { bytes, kind, text or sealed }, see ../secret/carry.mjs. It throws an error with a code when there is nothing. */
export async function inPicture(file, { brief = false } = {}) {
    const [{ loadPicture }, { readPicture }, { whatIs }] = await Promise.all([import('../secret/picture.mjs'), import('../secret/kinds/index.mjs'), import('../secret/carry.mjs')])
    const picture = await loadPicture(file, brief ? { longest: 1600 } : {})
    try { const bytes = await readPicture(picture, undefined, { brief }); return { bytes, ...whatIs(bytes) } } catch (e) { throw /^E(NONE|DAMAGED|MORE)$/.test(e.code) && Math.max(picture.width, picture.height) < 500 ? { code: 'ESMALL' } : e } finally { picture.close() }
}

/** What to say about one of our pictures, and the main button for it: [text, action]. */
export const about = (found, ours = OURS) => found.kind === 'public-key' ? [PUBLIC, TO_CONTACTS] : found.kind === 'private-key' ? [PRIVATE, TO_AGENTS] : found.kind === 'access-key' ? [ACCESS, TO_SETTINGS] : found.kind === 'file' ? [FILE, TO_OPEN] : found.kind === 'part' || found.kind === 'key' ? [HALF, TO_OPEN] : found.kind === 'card' || found.kind === 'answer' ? [SWAP, ['Go to the home page', () => { location.href = '/' }]] : [ours, found.forOne ? TO_OPEN : TO_SECRET]
const PUBLIC = 'This is the picture of a public key. With it you can encrypt something for its owner. Give it once more to the page of your contacts: this page did not keep it.'
const PRIVATE = 'This is the picture of a PRIVATE key. We did not keep it. If it is the key of a test agent, it belongs with the prompt on the page of the test agents. Any other private key is only for its owner: show it to nobody.'
const ACCESS = 'This is an access key for sending files, encrypted in a picture. Settings opens it, and asks before it keeps anything. Give it the picture once more there: this page did not keep it.', TO_SETTINGS = ['Go to Settings', () => { location.href = '/settings/' }]
const FILE = 'This is one of our pictures. It opens a file that somebody sent. Give it once more to the page that opens files: this page did not keep it, and did not ask for the file.'
const TO_CONTACTS = ['Go to your contacts', () => { location.href = '/contacts/' }], TO_AGENTS = ['Go to the test agents', () => { location.href = '/test-agents/' }], TO_OPEN = ['Go to the page that opens it', () => { location.href = '/open/' }]
const HALF = 'This is one of two pictures. Give both to the page that opens pictures: it puts them together. This page did not keep it.'          // a half of a pair (#522), of any kind: /open/ knows what is inside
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

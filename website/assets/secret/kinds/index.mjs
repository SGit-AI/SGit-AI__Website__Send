/* kinds/index.mjs: the kinds of code that a picture can carry. To add one, write a module and add it to KINDS.
 *
 * A kind is an object:
 *
 *   id, name   a short name for us, such as 'qr', and the words on the button of the sender
 *   shape      'drawn': the drawing is the code, see drawn.mjs. 'plain': a code with no drawing, on the card of card.mjs
 *   draw(ctx, bytes, box)    only for a plain one: draws the bytes on a 2D canvas, inside box = { x, y, width, height }.
 *                            It throws when the bytes do not fit. It may be async
 *   read(picture, { quick, brief }) gives a list of Uint8Arrays: every code of this kind that it can read, or an empty list.
 *                            It may be async. picture = { width, height, pixels(longest) }, and pixels(longest) gives
 *                            a new ImageData whose longest side is at most `longest`. It is never made larger
 *                            quick: another kind was read already, so do not look in the largest size for a second code
 *                            brief: somebody only sends a photo, so look for a moment, and in no large size
 *                            When it reads none, it can throw an error with a code from PROBLEMS below
 *   softer(picture)          only when no kind read anything, and never when brief: one more look, at a softened copy. A list, as read gives
 *
 *   ready()                only when reading needs something large: gets it. read waits for it, and a page can ask for it early
 *
 * The bytes are those of the Send API's send-secret.js, for every kind. So the passphrase, the end date and the checksum work the same.
 * All the kinds are tried when a picture is opened. The first in the list is chosen when the sender chooses nothing.
 */
import drawn from './drawn.mjs'
import strip from './strip.mjs'
import qr from './qr.mjs'

export const KINDS = [drawn, strip, qr]
/** All that reading needs is here, or an error with the code ELOAD. */
export const allHere = () => Promise.all(KINDS.map(k => k.ready?.()))
/** For a page that reads pictures: once it stands there, all of it comes, so that it is here too when somebody turns off the internet to check us. */
export const getSoon = () => requestAnimationFrame(() => setTimeout(() => allHere().catch(() => {})))

/** The first of these that a kind reports is what we tell the person:
 *  made by a newer page, it took too long to look, several codes at once, there but not readable, a part of our own code did not arrive, and a code that is not ours.
 *  Too long comes before what another kind says: that kind did not look for this code, and the QR reader can take a few marks
 *  of the drawing on a card for the corners of a QR code. */
const PROBLEMS = ['ENEWER', 'ESLOW', 'EMORE', 'EDAMAGED', 'ELOAD', 'EFOREIGN']

/** The bytes in a picture, or an error with a code: one of PROBLEMS, ENONE, or ETWO when it holds two different secrets. */
export async function readPicture(picture, kinds = KINDS, { brief = false } = {}) {
    const read = [], codes = new Set(); let whole = false          // whole: the four corners of one card were there, and what is between them was not read. So it is that card, covered or changed, and not several codes (#542)
    for (const kind of kinds) {
        if (brief) { if (read.length) break; await new Promise(ok => setTimeout(ok)) }          // the page can draw and listen in between
        try { read.push(...await kind.read(picture, { quick: read.length > 0, brief })) } catch (e) { codes.add(e.code); whole ||= kind.id === 'drawn' && e.code === 'EDAMAGED' }
    }
    if (!read.length && !brief && [...codes].every(c => c === 'EDAMAGED' || c === 'EMORE')) for (const kind of kinds) if (kind.softer) { await new Promise(ok => setTimeout(ok)); read.push(...kind.softer(picture)) }          // not when a code said more than "not readable": too long, newer, not ours, or a reader that did not arrive
    const same = b => b.length === read[0].length && b.every((v, i) => v === read[0][i])
    const one = read.length > 0 && read.every(same), blind = codes.has('ELOAD')          // blind: a reader did not arrive, so nobody looked for a second secret. The same picture must not give another answer on another day
    if (one && !blind) return read[0]
    const code = one ? 'ELOAD' : read.length ? 'ETWO' : PROBLEMS.find(c => codes.has(c) && !(whole && c === 'EMORE')) ?? 'ENONE'
    throw Object.assign(new Error('No secret was read from this picture.'), { code })
}

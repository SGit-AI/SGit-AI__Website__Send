/* message-card.mjs: the picture of a secret from /send/ and /secret/, where the drawing is the message (issues 300 and 336). It is for whoever has it, with a
 * passphrase, or for one person.
 *
 *   bytes      the sealed secret
 *   opens      'person', and then print is the fingerprint of their key, and name the name of a test agent, or ''. Or 'passphrase', or 'open'
 *   title      the large words, from templates.mjs. Without it: what goes with `opens`
 *   until      a line of text, see carry.mjs
 *   artwork    { drawing, mood, address } from drawn/pick.mjs. Nothing chosen: Saturn. address: with a QR code of the address where it opens
 *
 * On a page in another language the words are in that language (own, in drawn/engine.mjs), but for a card of the card creator (theirs): a person chose its language and wrote its title.
 * The words are in one place, cardWords(), for the picture and for somebody who cannot see it. The sender's own name for a contact is never on it. */
import { drawCard, drawing, own } from './drawn/engine.mjs'
import { DRAWINGS } from './drawn/index.mjs'

/** Which page of ours opens it. The words and the QR code say the same. */
const PLACE = 'open'

/** All that the card says, in the order in which it is read. alarm: it is not only for one person. mono: the note is a fingerprint. */
export function cardWords({ opens = 'person', print = '', name = '', title, who: said, alarm: alarmed, how, says, until }) {
    const person = opens === 'person', words = opens === 'passphrase'
    return {
        title: title ?? (person ? 'An encrypted message' : words ? 'A secret with a passphrase' : 'A secret for you'),
        who: said ?? (name ? `For ${name}, a test agent. Everybody can open it.` : person ? 'For one person. Only their key opens it.' : words ? 'It asks for the words. The sender has them.' : 'Whoever has this can read it.'),
        alarm: alarmed ?? (!!name || opens === 'open'),
        how: how ?? `Save this picture, then open it at send.sgit.ai/${PLACE}/`, says,          // "save" first: whoever gets only the picture, without the line beside it, has nothing to press and has to find it again (Issues__Send #1127). says: in place of the drawing's own lines about where its marks are (a key of a pair)
        note: person ? `Encrypted for the key ${print}` : 'Not sure who sent you this? Call them first.', mono: person,
        until: `${until.replace(/\.$/, '')}. Beta.`,
    }
}
/** The words as they stand on the picture: with the lines about where the marks are, and in the language of the page. */
const said = what => { const at = what.artwork?.drawing ?? 0, { says } = DRAWINGS[at] ?? at, w = cardWords(what), all = { ...w, says: w.says ?? says }; return what.theirs ? all : own(all) }          // a drawing can be the object itself, as in engine.mjs
/** The same for somebody who cannot see it, with the drawing, and where in it the message is. */
export function cardAlt(what) {
    const { title, who, how, note, until, says } = said(what), at = what.artwork?.drawing ?? 0, { alt } = DRAWINGS[at] ?? at
    return `The picture to send: a card with a drawing, ${alt}. It says: ${title}. ${who} ${says.join(' ')} ${how}${what.artwork?.address ? '. The QR code holds only that address.' : '.'} ${note.replace(/\.?$/, '.')} ${until}`
}
const all = what => ({ bytes: what.bytes, words: said(what), ...what.artwork, address: what.artwork?.address && PLACE })
export const drawMessage = (canvas, what) => drawCard(canvas, all(what))
/** The same work in small pieces, see drawn/softly.mjs. */
export const messageDrawing = (canvas, what) => drawing(canvas, all(what))

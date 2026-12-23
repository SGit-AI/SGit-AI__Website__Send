/* message-card.mjs: the picture of a secret from /send/ and /secret/, where the drawing is the message (issues 300 and 336). It is for whoever has it, with a
 * passphrase, or for one person.
 *
 *   bytes      the sealed secret
 *   opens      'person', and then print is the fingerprint of their key, and name the name of a test agent, or ''. Or 'passphrase', or 'open'
 *   title      the large words, from templates.mjs. Without it: what goes with `opens`
 *   until      a line of text, see carry.mjs
 *   artwork    { drawing, mood } from drawn/pick.mjs. Nothing chosen: Saturn
 *
 * The words are in one place, cardWords(), for the picture and for somebody who cannot see it. The sender's own name for a contact is never on it. */
import { drawCard } from './drawn/engine.mjs'
import { DRAWINGS } from './drawn/index.mjs'

/** All that the card says, in the order in which it is read. alarm: it is not only for one person. mono: the note is a fingerprint. */
export function cardWords({ opens = 'person', print = '', name = '', title, until }) {
    const person = opens === 'person', words = opens === 'passphrase'
    return {
        title: title ?? (person ? 'An encrypted message' : words ? 'A secret with a passphrase' : 'A secret for you'),
        who: name ? `For ${name}, a test agent. Everybody can open it.` : person ? 'For one person. Only their key opens it.' : words ? 'It asks for the words. The sender has them.' : 'Whoever has this can read it.',
        alarm: !!name || opens === 'open',
        how: person ? 'Choose this picture at send.sgit.ai/open/' : 'Save this picture. Then choose it at send.sgit.ai/secret/',
        note: person ? `Locked for the key ${print}` : 'Not sure who sent you this? Call them first.', mono: person,
        until: `${until.replace(/\.$/, '')}. Beta.`,
    }
}
/** The same for somebody who cannot see it, with the drawing, and where in it the message is. */
export function cardAlt(what) {
    const { title, who, how, note, until } = cardWords(what), { alt, says } = DRAWINGS[what.artwork?.drawing ?? 0]
    return `The picture to send: a card with a drawing, ${alt}. It says: ${title}. ${who} ${says.join(' ')} ${how} ${note.replace(/\.?$/, '.')} ${until}`
}
export const drawMessage = (canvas, what) => drawCard(canvas, { bytes: what.bytes, words: cardWords(what), ...what.artwork })

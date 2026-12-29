/* secret/message-card.mjs, with its comments: website/assets/secret/message-card.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { drawCard, drawing, own } from './drawn/engine.mjs'
import { DRAWINGS } from './drawn/index.mjs'

const PLACE = 'open'

export function cardWords({ opens = 'person', print = '', name = '', title, who: said, alarm: alarmed, how, says, until }) {
    const person = opens === 'person', words = opens === 'passphrase'
    return {
        title: title ?? (person ? 'An encrypted message' : words ? 'A secret with a passphrase' : 'A secret for you'),
        who: said ?? (name ? `For ${name}, a test agent. Everybody can open it.` : person ? 'For one person. Only their key opens it.' : words ? 'It asks for the words. The sender has them.' : 'Whoever has this can read it.'),
        alarm: alarmed ?? (!!name || opens === 'open'),
        how: how ?? `Open this picture at send.sgit.ai/${PLACE}/`, says,          // says: in place of the drawing's own lines about where its marks are (a key of a pair)
        note: person ? `Encrypted for the key ${print}` : 'Not sure who sent you this? Call them first.', mono: person,
        until: `${until.replace(/\.$/, '')}. Beta.`,
    }
}
const said = what => { const at = what.artwork?.drawing ?? 0, { says } = DRAWINGS[at] ?? at, w = cardWords(what), all = { ...w, says: w.says ?? says }; return what.theirs ? all : own(all) }          // a drawing can be the object itself, as in engine.mjs
export function cardAlt(what) {
    const { title, who, how, note, until, says } = said(what), at = what.artwork?.drawing ?? 0, { alt } = DRAWINGS[at] ?? at
    return `The picture to send: a card with a drawing, ${alt}. It says: ${title}. ${who} ${says.join(' ')} ${how}${what.artwork?.address ? '. The QR code holds only that address.' : '.'} ${note.replace(/\.?$/, '.')} ${until}`
}
const all = what => ({ bytes: what.bytes, words: said(what), ...what.artwork, address: what.artwork?.address && PLACE })
export const drawMessage = (canvas, what) => drawCard(canvas, all(what))
export const messageDrawing = (canvas, what) => drawing(canvas, all(what))

/* file-card.mjs: the key of a file that was sent, as a picture (issue 418): the words on it, and what is encrypted in it.
 *
 * In the picture stand the letters "file." and then a sealed secret, as send-secret.js makes it: for whoever has it, with a passphrase, or for one person. So a page knows what it has
 * before it opens anything. Inside, with the template name "file", are three lines: the version of this format, where the file is, and its key.
 *
 *   where   way A, one picture: the address of the encrypted file, "g." and its id in Google Drive, or the id of a transfer at Send. It is what stands after the # of a link
 *           way B, a link and a picture: "for." and four letters that belong to that address, see belongs(). The address itself is only in the link
 *
 * The four letters are 16 bits of SHA-256: enough to say "this is the key of another file" before anything is asked for, and too few to find the address again, also for the
 * short id of a transfer, where some thousand million ids fit the same four letters. So the picture of way B alone opens nothing.
 * The name of the file and a look at it are never on the picture: its size is, and where it is. */
import { drawing, own } from './drawn/engine.mjs'
import { DRAWINGS } from './drawn/index.mjs'
import { FILE, withMark } from './carry.mjs'

export const TEMPLATE = 'file', VERSION = '1'
const ADDRESS = /^(g\.[A-Za-z0-9_-]{20,80}|[a-z0-9]{8,32})$/i, PART = /^for\.[0-9a-f]{4}$/, KEY = /^[A-Za-z0-9_-]{43}$/
/** where = IN: the file is in this very picture, and the key part of the picture is this sealed secret, with the record of the signed file (#882). Only signed. */
export const IN = 'in.'
const fail = code => { throw Object.assign(new Error('This is not the key of a file that our page can take.'), { code }) }

/** What the picture of way B says about its file. address: as in the link, "g.…" or the id of a transfer. */
export async function belongs(address) {
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`send.sgit.ai file ${address}`)))
    return 'for.' + [...sum.subarray(0, 2)].map(b => b.toString(16).padStart(2, '0')).join('')
}
/** What is encrypted in the picture. where: the address, or what belongs() gave. */
export const SIGNED_VERSION = '2', WITH_CARD = '3'
/** Version 2 adds a fourth line, the record of a signed file in base64url (issue 410, ../app/signed.js). Without a record it stays version 1, which the pages of today open.
 *  Version 3 adds a fifth, the key card of whoever signed, base64url: only to an agent of ours, so that it can answer (Issues__Send #963). It counts only when the record is signed by that same card. */
export const pack = ({ where, key, record = null, card = null }) => (record ? [card ? WITH_CARD : SIGNED_VERSION, where, key, record, ...card ? [card] : []] : [VERSION, where, key]).join('\n')
/** { address, key } or { part, key } from an opened secret, or an error: EFILE when it is not one of these, EFILENEW when a newer page made it. It comes from a stranger, so only the plain form of each line is taken, and no address of a server. */
export function unpack({ text, template }) {
    if (template !== TEMPLATE) fail('EFILE')
    const [version, where = '', key = '', ...more] = text.split('\n'), along = version === WITH_CARD, signed = version === SIGNED_VERSION || along, record = signed ? more.shift() ?? '' : null, card = along ? more.shift() ?? '' : null
    if (version !== VERSION && !signed) fail(/^\d{1,3}$/.test(version) ? 'EFILENEW' : 'EFILE')
    if (more.length || !KEY.test(key) || signed && !/^[\w-]{100,1200}$/.test(record) || along && (where !== IN || !/^[\w-]{700,1500}$/.test(card))) fail('EFILE')
    if (where === IN) { if (!signed) fail('EFILE'); return { inPicture: true, key, record, ...card && { card } } }
    if (PART.test(where)) return { part: where, key, record }
    if (!ADDRESS.test(where)) fail('EFILE')
    return { address: where, key, record }
}
/** The bytes for the picture, from the sealed secret. */
export const toCard = sealed => withMark(FILE, sealed)

/** All that the card says, in the order in which it is read. size: in words. place: 'google' or 'send'. until: a line of text. part: it is the picture of way B. */
export function cardWords({ opens, print = '', name = '', size, place, until, part }) {
    const person = opens === 'person', words = opens === 'passphrase', at = place === 'google' ? 'Encrypted, in the Google Drive of the sender.' : 'Encrypted, at Send.'
    return {
        title: part ? `The key to a file, ${size}` : `A file for you, ${size}`,
        who: name ? `For ${name}, a test agent. Everybody can open it.` : person ? 'For one person. Only their key opens it.' : words ? 'It asks for the words. The sender has them.' : part ? 'It opens the file for whoever also has the link.' : 'Whoever has this picture can open the file.',
        alarm: !!name || opens === 'open',
        how: part ? 'Click the link that you got. Then drop this picture there.' : 'Save this picture, then open it at send.sgit.ai',
        note: part ? 'The link has to start with https://send.sgit.ai/' : person ? `Encrypted for the key ${print}` : at, mono: person && !part,          // with the slash: a link to send.sgit.ai.example.com is not ours (#722)
        until: `${part && person ? `Encrypted for the key ${print}. ` : person || part ? `${at} ` : ''}${until.replace(/\.$/, '')}. Beta.`,
    }
}
/** The words as they stand on the picture, in the language of the page. */
const said = what => own({ says: DRAWINGS[what.artwork?.drawing ?? 0].says, ...cardWords(what) })
/** The same for somebody who cannot see it, with the drawing. */
export function cardAlt(what) {
    const { title, who, how, note, until, says } = said(what), { alt } = DRAWINGS[what.artwork?.drawing ?? 0]
    return `The picture to send: a card with a drawing, ${alt}. It says: ${title}. ${who} ${says.join(' ')} ${how.replace(/\.?$/, '.')} ${what.artwork?.address ? 'The QR code holds only the address of that page. ' : ''}${note.replace(/\.?$/, '.')} ${until}`
}
export const fileDrawing = (canvas, what) => drawing(canvas, { bytes: what.bytes, words: said(what), drawing: what.artwork?.drawing, mood: what.artwork?.mood, address: what.artwork?.address && 'open' })
/** What live.mjs needs to make this card. more: the words of cardWords, and name, the name of the saved picture. id: all of it, so that the card is made again when one of these changes. */
export const cardFor = ({ name, ...more }) => ({ id: JSON.stringify(more), name, until: more.until, mark: toCard, drawing: (canvas, all) => fileDrawing(canvas, { ...all, ...more }), alt: all => cardAlt({ ...all, ...more }) })

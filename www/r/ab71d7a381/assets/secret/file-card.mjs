/* secret/file-card.mjs, with its comments: website/assets/secret/file-card.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { drawing, own } from './drawn/engine.mjs'
import { DRAWINGS } from './drawn/index.mjs'
import { FILE, withMark } from './carry.mjs'

export const TEMPLATE = 'file', VERSION = '1'
const ADDRESS = /^(g\.[A-Za-z0-9_-]{20,80}|[a-z0-9]{8,32})$/i, PART = /^for\.[0-9a-f]{4}$/, KEY = /^[A-Za-z0-9_-]{43}$/
export const IN = 'in.'
const fail = code => { throw Object.assign(new Error('This is not the key of a file that our page can take.'), { code }) }

export async function belongs(address) {
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`send.sgit.ai file ${address}`)))
    return 'for.' + [...sum.subarray(0, 2)].map(b => b.toString(16).padStart(2, '0')).join('')
}
export const SIGNED_VERSION = '2', WITH_CARD = '3'
export const pack = ({ where, key, record = null, card = null }) => (record ? [card ? WITH_CARD : SIGNED_VERSION, where, key, record, ...card ? [card] : []] : [VERSION, where, key]).join('\n')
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
export const toCard = sealed => withMark(FILE, sealed)

export function cardWords({ opens, print = '', name = '', size, place, until, part }) {
    const person = opens === 'person', words = opens === 'passphrase', at = place === 'google' ? 'Encrypted, in the Google Drive of the sender.' : 'Encrypted, at Send.'
    return {
        title: part ? `The key to a file, ${size}` : `A file for you, ${size}`,
        who: name ? `For ${name}, a test agent. Everybody can open it.` : person ? 'For one person. Only their key opens it.' : words ? 'It asks for the words. The sender has them.' : part ? 'It opens the file for whoever also has the link.' : 'Whoever has this picture can open the file.',
        alarm: !!name || opens === 'open',
        how: part ? 'Click the link that you got. Then drop this picture there.' : 'Open this picture at send.sgit.ai',
        note: part ? 'The link has to start with https://send.sgit.ai/' : person ? `Encrypted for the key ${print}` : at, mono: person && !part,          // with the slash: a link to send.sgit.ai.example.com is not ours (#722)
        until: `${part && person ? `Encrypted for the key ${print}. ` : person || part ? `${at} ` : ''}${until.replace(/\.$/, '')}. Beta.`,
    }
}
const said = what => own({ says: DRAWINGS[what.artwork?.drawing ?? 0].says, ...cardWords(what) })
export function cardAlt(what) {
    const { title, who, how, note, until, says } = said(what), { alt } = DRAWINGS[what.artwork?.drawing ?? 0]
    return `The picture to send: a card with a drawing, ${alt}. It says: ${title}. ${who} ${says.join(' ')} ${how.replace(/\.?$/, '.')} ${what.artwork?.address ? 'The QR code holds only the address of that page. ' : ''}${note.replace(/\.?$/, '.')} ${until}`
}
export const fileDrawing = (canvas, what) => drawing(canvas, { bytes: what.bytes, words: said(what), drawing: what.artwork?.drawing, mood: what.artwork?.mood, address: what.artwork?.address && 'open' })
export const cardFor = ({ name, ...more }) => ({ id: JSON.stringify(more), name, until: more.until, mark: toCard, drawing: (canvas, all) => fileDrawing(canvas, { ...all, ...more }), alt: all => cardAlt({ ...all, ...more }) })

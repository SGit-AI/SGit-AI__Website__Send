/* access-card.mjs: an access key as a picture (issue 343): the words on it, the drawing, and what is locked in it.
 *
 * In the picture stand the letters "access." and then a sealed secret, as send-secret.js makes it, for one person (or, made before #522 step 5, with a passphrase). Or it is the data half of
 * a pair (pair.mjs, inner "access."), whose key is a second picture. So a page knows what it has
 * before it opens anything. Inside, with the template name "access-key", are three lines: the version of this format, the server, and the key. The name of the person, the line
 * of the maker and the end date are only words on the picture. The access key itself is in nothing that a person can read: not on the card, not in the words for a screen reader. */
import { drawCard } from './drawn/engine.mjs'
import { ACCESS_DRAWING } from './drawn/index.mjs'
import { ACCESS, withMark } from './carry.mjs'

export const TEMPLATE = 'access-key', VERSION = '1', FILE = 'send-access-key.png'
const fail = code => { throw Object.assign(new Error('This is not an access key that our page can take.'), { code }) }

/** What is locked in the picture. */
export const pack = ({ server, key }) => [VERSION, server, key].join('\n')
/** { server, key } from an opened secret, or an error: ECARD when it is no access key, ECARDNEW when a newer page made it. Everything in it comes from a stranger, so only the plain form of each is taken. */
export function unpack({ text, template }) {
    if (template !== TEMPLATE) fail('ECARD')
    const [version, server = '', key = '', ...more] = text.split('\n')
    if (version !== VERSION) fail(/^\d{1,3}$/.test(version) ? 'ECARDNEW' : 'ECARD')
    let address; try { address = new URL(server) } catch { fail('ECARD') }
    if (more.length || server.length > 200 || !/^https?:$/.test(address.protocol) || address.username || address.password || address.search || address.hash || !/^[\w-]{1,200}$/.test(key)) fail('ECARD')
    return { server, key }
}
/** The bytes for the picture, from the sealed secret. */
export const toCard = sealed => withMark(ACCESS, sealed)

/** All that the card says, in the order in which it is read. */
export const cardWords = ({ name, line, opens, until }) => ({
    title: 'An access key for sending files', who: `For ${name}. ${opens === 'person' ? 'Only their own key opens it.' : opens === 'pair' ? 'It opens only together with its key picture.' : 'It asks for the words.'}`, how: opens === 'pair' ? 'Save both pictures. Then give both to send.sgit.ai/open/' : 'Save this picture. Then choose it at send.sgit.ai/send/',
    note: line || 'Not sure who sent you this? Call them first.', until: `${until.replace(/\.$/, '')}. Beta.`,
})
/** The same for somebody who cannot see it. */
export function cardAlt(what) {
    const { title, who, how, note, until } = cardWords(what), { alt, says } = ACCESS_DRAWING
    return `The picture to send: a card with a drawing, ${alt}. It says: ${title}. ${who} ${says.join(' ')} ${how} ${note.replace(/[.?!]?$/, m => m || '.')} ${until}`
}
export const drawAccess = (canvas, what) => drawCard(canvas, { bytes: what.bytes, words: cardWords(what), drawing: ACCESS_DRAWING, mood: what.artwork?.mood })

/* secret/access-card.mjs, with its comments: website/assets/secret/access-card.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { drawCard } from './drawn/engine.mjs'
import { ACCESS_DRAWING } from './drawn/index.mjs'
import { ACCESS, withMark } from './carry.mjs'

export const TEMPLATE = 'access-key', VERSION = '1', FILE = 'send-access-key.png'
const fail = code => { throw Object.assign(new Error('This is not an access key that our page can take.'), { code }) }

export const pack = ({ server, key }) => [VERSION, server, key].join('\n')
export function unpack({ text, template }) {
    if (template !== TEMPLATE) fail('ECARD')
    const [version, server = '', key = '', ...more] = text.split('\n')
    if (version !== VERSION) fail(/^\d{1,3}$/.test(version) ? 'ECARDNEW' : 'ECARD')
    let address; try { address = new URL(server) } catch { fail('ECARD') }
    if (more.length || server.length > 200 || !/^https?:$/.test(address.protocol) || address.username || address.password || address.search || address.hash || !/^[\w-]{1,200}$/.test(key)) fail('ECARD')
    return { server, key }
}
export const toCard = sealed => withMark(ACCESS, sealed)

export const cardWords = ({ name, line, opens, until }) => ({
    title: 'An access key for sending files', who: `For ${name}. ${opens === 'person' ? 'Only their own key opens it.' : opens === 'pair' ? 'It opens only together with its key picture.' : 'It asks for the words.'}`, how: opens === 'pair' ? 'Save both pictures. Then give both to send.sgit.ai/open/' : 'Save this picture. Then choose it at send.sgit.ai/send/',
    note: line || 'Not sure who sent you this? Call them first.', until: `${until.replace(/\.$/, '')}. Beta.`,
})
export function cardAlt(what) {
    const { title, who, how, note, until } = cardWords(what), { alt, says } = ACCESS_DRAWING
    return `The picture to send: a card with a drawing, ${alt}. It says: ${title}. ${who} ${says.join(' ')} ${how} ${note.replace(/[.?!]?$/, m => m || '.')} ${until}`
}
export const drawAccess = (canvas, what) => drawCard(canvas, { bytes: what.bytes, words: cardWords(what), drawing: ACCESS_DRAWING, mood: what.artwork?.mood })

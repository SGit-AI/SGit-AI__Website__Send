/* ask/tools.mjs, with its comments: website/assets/ask/tools.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { ANSWERS } from './answers.mjs'
export const VERSION = 1

export const PAGES = {
    '/': { en: 'Home', pt: 'Início' }, '/send/': { en: 'Send', pt: 'Enviar' }, '/sent/': { en: 'What you sent', pt: 'O que enviaste' }, '/open/': { en: 'Open', pt: 'Abrir', one: true }, '/keys/': { en: 'Keys', pt: 'Chaves' }, '/vaults/': { en: 'Vaults', pt: 'Cofres' },
    '/settings/': { en: 'Settings', pt: 'Definições' }, '/learn/': { en: 'How it works', pt: 'Como funciona' }, '/learn/security/': { en: 'Security', pt: 'Segurança' }, '/learn/problems/': { en: 'When something goes wrong', pt: 'Quando alguma coisa corre mal' },
    '/learn/google-drive/': { en: 'Google Drive', pt: 'Google Drive' }, '/use/pricing/': { en: 'Prices', pt: 'Preços' }, '/use/credit/': { en: 'The number at the top', pt: 'O número no topo' }, '/use/with-your-agent/': { en: 'With your agent', pt: 'Com o teu agente' },
    '/answers/': { en: 'Short answers', pt: 'Respostas curtas' }, '/about/privacy/': { en: 'What this site counts', pt: 'O que este site conta (em inglês)', one: true }, '/secret/share/': { en: 'A secret as a picture', pt: 'Um segredo como imagem', closed: true, one: true },
    '/use-cases/send-a-password/': { en: 'Send a password', pt: 'Enviar uma palavra-passe', closed: true }, '/tools/photo-data/': { en: 'What a photo says', pt: 'O que uma fotografia diz', closed: true }, '/contacts/': { en: 'Contacts', pt: 'Contactos', closed: true },
}
export const PLACES = {
    '/send/': { 'choose-a-file': { at: '#drop', en: 'the box for a file', pt: 'a caixa para um ficheiro' }, 'type-a-secret': { at: '#or-type', en: 'the box for a secret', pt: 'a caixa para um segredo' } },
    '/sent/': { 'two-ways': { at: '#two-things', en: 'forget it here, or stop it for everybody', pt: 'esquecer aqui, ou parar para toda a gente' }, 'not-here': { at: '#not-here', en: 'what is not in the list', pt: 'o que não está na lista' } },
}
export const DID = { nothing: { en: 'Nothing was made on this page yet', pt: 'Ainda nada foi feito nesta página' }, unsent: { en: 'Something here is not sent yet', pt: 'Há aqui alguma coisa que ainda não foi enviada' } }

const NONE = { en: 'nothing', pt: 'nada' }
export const TOOLS = [
    { name: 'docs.search', kind: 'read', input: { words: 'text' }, leaves: NONE, says: { en: 'Looked in the pages of Send', pt: 'Procurou nas páginas do Send' } },
    { name: 'docs.read', kind: 'read', input: { answer: ANSWERS.map(a => a.id) }, leaves: NONE, says: { en: 'Read what our page says', pt: 'Leu o que diz a nossa página' } },
    { name: 'page.look', kind: 'read', input: {}, leaves: NONE, says: { en: 'Looked at this page', pt: 'Viu esta página' } },
    { name: 'page.show', kind: 'undo', input: { place: 'place' }, pages: Object.keys(PLACES), leaves: NONE, says: { en: 'Showed where it is', pt: 'Mostrou onde está' } },
    { name: 'page.go', kind: 'press', input: { page: Object.keys(PAGES) }, leaves: NONE, says: { en: 'Opened another page', pt: 'Abriu outra página' } },
    { name: 'debug.read', kind: 'read', input: {}, leaves: NONE, says: { en: 'Read what the Timeline wrote down', pt: 'Leu o que a Linha do tempo registou' } },
]
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k)

export function may(call, { page, off = [], pressed = false } = {}) {
    const tool = TOOLS.find(t => t.name === call?.name); if (!tool) return { no: 'unknown' }
    if (off.includes(tool.name)) return { no: 'off' }
    if (!own(PAGES, page) || PAGES[page].closed || tool.pages && !tool.pages.includes(page)) return { no: 'page' }
    const given = call.input ?? {}, wanted = Object.keys(tool.input); if (typeof given !== 'object' || Array.isArray(given) || Object.keys(given).length !== wanted.length) return { no: 'input' }
    for (const k of wanted) {
        const rule = tool.input[k], v = Object.hasOwn(given, k) ? given[k] : undefined; if (typeof v !== 'string') return { no: 'input' }
        if (rule === 'text' ? !v.trim() || v.length > 300 : rule === 'place' ? !own(PLACES[page], v) : !rule.includes(v)) return { no: 'input' }
    }
    return tool.kind === 'press' && !pressed ? { no: 'press', tool } : { tool }
}
export const listed = (page, off = []) => !own(PAGES, page) || PAGES[page].closed ? [] : TOOLS.filter(t => !off.includes(t.name) && (!t.pages || t.pages.includes(page)))
export function typed(text) {
    const m = /^\/([a-z]+\.[a-z]+)(?:\s+([^]*))?$/.exec(text.trim()); if (!m) return null
    const tool = TOOLS.find(t => t.name === m[1]), key = tool && Object.keys(tool.input)[0], rest = (m[2] ?? '').trim(); return { name: m[1], input: key ? { [key]: rest } : rest ? { rest } : {} }
}
export const pageOf = path => { const p = path.replace(/^\/pt(?=\/)/, '').replace(/index\.html$/, ''); return own(PAGES, p) && !PAGES[p].closed ? p : null }
export const address = (page, lang) => lang === 'pt' && !PAGES[page].one ? '/pt' + page : page

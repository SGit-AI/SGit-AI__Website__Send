/* tools.mjs: the tools of Ask Send as data (Issues__Send #933, #951, step 1): the panel, the page beside it, the tests, and later a model read this one list.
 *
 * kind: read (it runs), undo (it runs, and can be undone), press (the person presses, each time: none yet). Another page opens by itself when nothing is unsent (Dinis, 30 December 2026). leaves: what goes out of the browser. In step 1 nothing does.
 * The page asks may() again before each call: a tool that is off, or that is not for this page, is refused there, and not only hidden in the panel.
 * What the page answers is always made of this list: an entry of PLACES or DID, never what stands on the page, a file, a name or what somebody typed (cl-1.security.semgrep, 30 December 2026). */
import { ANSWERS } from './answers.mjs'
export const VERSION = 1

/** The pages that the panel can lead to: every address has to be there in both languages, but for `one`, which has one address for both. `closed` has to agree with website/data/page-kinds.json (tests/test_ask.mjs). On a closed page there is no panel. */
export const PAGES = {
    '/': { en: 'Home', pt: 'Início' }, '/send/': { en: 'Send', pt: 'Enviar' }, '/sent/': { en: 'What you sent', pt: 'O que enviaste' }, '/open/': { en: 'Open', pt: 'Abrir', one: true }, '/keys/': { en: 'Keys', pt: 'Chaves' }, '/vaults/': { en: 'Vaults', pt: 'Cofres' },
    '/settings/': { en: 'Settings', pt: 'Definições' }, '/learn/': { en: 'How it works', pt: 'Como funciona' }, '/learn/security/': { en: 'Security', pt: 'Segurança' }, '/learn/problems/': { en: 'When something goes wrong', pt: 'Quando alguma coisa corre mal' },
    '/learn/google-drive/': { en: 'Google Drive', pt: 'Google Drive' }, '/use/pricing/': { en: 'Prices', pt: 'Preços' }, '/use/credit/': { en: 'The number at the top', pt: 'O número no topo' }, '/use/with-your-agent/': { en: 'With your agent', pt: 'Com o teu agente' },
    '/answers/': { en: 'Short answers', pt: 'Respostas curtas' }, '/about/privacy/': { en: 'What this site counts', pt: 'O que este site conta (em inglês)', one: true }, '/secret/share/': { en: 'A secret as a picture', pt: 'Um segredo como imagem', closed: true, one: true },
    '/use-cases/send-a-password/': { en: 'Send a password', pt: 'Enviar uma palavra-passe', closed: true }, '/tools/photo-data/': { en: 'What a photo says', pt: 'O que uma fotografia diz', closed: true }, '/contacts/': { en: 'Contacts', pt: 'Contactos', closed: true },
}
/** Parts of a page that can be shown, by a name of ours. `at` is for the page alone. */
export const PLACES = {
    '/send/': { 'choose-a-file': { at: '#drop', en: 'the box for a file', pt: 'a caixa para um ficheiro' }, 'type-a-secret': { at: '#or-type', en: 'the box for a secret', pt: 'a caixa para um segredo' } },
    '/sent/': { 'two-ways': { at: '#two-things', en: 'forget it here, or stop it for everybody', pt: 'esquecer aqui, ou parar para toda a gente' }, 'not-here': { at: '#not-here', en: 'what is not in the list', pt: 'o que não está na lista' } },
}
/** What was done on this page a moment ago. The page sends one of these words, and nothing else. */
export const DID = { nothing: { en: 'Nothing was made on this page yet', pt: 'Ainda nada foi feito nesta página' }, unsent: { en: 'Something here is not sent yet', pt: 'Há aqui alguma coisa que ainda não foi enviada' } }

const NONE = { en: 'nothing', pt: 'nada' }
export const TOOLS = [
    { name: 'docs.search', kind: 'read', input: { words: 'text' }, leaves: NONE, says: { en: 'Looked in the pages of Send', pt: 'Procurou nas páginas do Send' } },
    { name: 'docs.read', kind: 'read', input: { answer: ANSWERS.map(a => a.id) }, leaves: NONE, says: { en: 'Read what our page says', pt: 'Leu o que diz a nossa página' } },
    { name: 'page.look', kind: 'read', input: {}, leaves: NONE, says: { en: 'Looked at this page', pt: 'Viu esta página' } },
    { name: 'page.show', kind: 'undo', input: { place: 'place' }, pages: Object.keys(PLACES), leaves: NONE, says: { en: 'Showed where it is', pt: 'Mostrou onde está' } },
    { name: 'page.go', kind: 'undo', input: { page: Object.keys(PAGES) }, leaves: NONE, says: { en: 'Opened another page', pt: 'Abriu outra página' } },
    { name: 'debug.read', kind: 'read', input: {}, leaves: NONE, says: { en: 'Read what the Timeline wrote down', pt: 'Leu o que a Linha do tempo registou' } },
]
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k)

/** May this call run on this page? { tool } or { no: 'unknown' | 'off' | 'page' | 'input' | 'press' }. `off`: the names that are switched off. `pressed`: a person pressed for exactly this. */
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
/** What this page offers, for the panel, and later for a model: a tool that is off is not in it at all. */
export const listed = (page, off = []) => !own(PAGES, page) || PAGES[page].closed ? [] : TOOLS.filter(t => !off.includes(t.name) && (!t.pages || t.pages.includes(page)))
/** "/docs.search photo" as a call, or null when it is a question. A tool with one input takes the rest of the line. */
export function typed(text) {
    const m = /^\/([a-z]+\.[a-z]+)(?:\s+([^]*))?$/.exec(text.trim()); if (!m) return null
    const tool = TOOLS.find(t => t.name === m[1]), key = tool && Object.keys(tool.input)[0], rest = (m[2] ?? '').trim(); return { name: m[1], input: key ? { [key]: rest } : rest ? { rest } : {} }
}
/** The path that a browser is on, as a page of the list, or null: "/pt/sent/" is "/sent/". */
export const pageOf = path => { const p = path.replace(/^\/pt(?=\/)/, '').replace(/index\.html$/, ''); return own(PAGES, p) && !PAGES[p].closed ? p : null }
/** The address of a page in a language. */
export const address = (page, lang) => lang === 'pt' && !PAGES[page].one ? '/pt' + page : page

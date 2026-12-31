/* tools.mjs: the tools of Ask Send as data (Issues__Send #933, #951, step 1): the panel, the page beside it, the tests, and later a model read this one list.
 *
 * kind: read (it runs), undo (it runs, and can be undone), press (the person presses, each time: none yet). Another page opens by itself when nothing is unsent (Dinis, 30 December 2026). leaves: what goes out of the browser. In step 1 nothing does.
 * The page asks may() again before each call: a tool that is off, or that is not for this page, is refused there, and not only hidden in the panel.
 * What the page answers is always made of this list: an entry of PLACES or DID, never what stands on the page, a file, a name or what somebody typed (cl-1.security.semgrep, 30 December 2026). */
import { ANSWERS } from './answers.mjs'
import { w } from './words.mjs'
export const VERSION = 1
/** Can the panel, or a tool of it, reach anything outside this browser: a model, a search on a server, a sign-in? The day it can, this is true, and tests/test_ask.mjs is red until it is. */
export const REACHES = false

/** The pages that the panel can lead to: every address has to be there in both languages, but for `one`, which has one address for both. `closed` has to agree with website/data/page-kinds.json (tests/test_ask.mjs). On a closed page there is no panel.
 * `holds`: there can be a field on it for a key, a passphrase or the words of a backup. A panel of this address that reached anything would not stand there: see REACHES.
 * `never`: nor is there Ask Send with a model, which stands at an address of its own (mayAsk). On the others that hold one it may, because it reads nothing of this page (cl-1.security.semgrep, 30 December 2026). So have /for/msps/, which has a form, and /learn/letters/, whose policy does not name that frame. */
export const PAGES = {
    '/': { ...w('Home'), holds: true }, '/send/': { ...w('Send'), holds: true }, '/sent/': w('What you sent'), '/open/': { ...w('Open'), one: true, holds: true }, '/keys/': { ...w('Keys'), holds: true, never: true }, '/vaults/': w('Vaults'),
    '/settings/': { ...w('Settings'), holds: true, never: true }, '/learn/': w('How it works'), '/learn/security/': w('Security'), '/learn/problems/': w('When something goes wrong'),
    '/learn/google-drive/': w('Google Drive'), '/use/pricing/': w('Prices'), '/use/credit/': w('The number at the top'), '/use/with-your-agent/': w('With your agent'),
    '/answers/': w('Short answers'), '/about/privacy/': { ...w('What this site counts'), one: true }, '/secret/share/': { ...w('A secret as a picture'), closed: true, one: true },
    '/learn/start/': w('Your first five minutes'),
    '/learn/ask-send/': w('How Ask Send works'),
    '/learn/what-a-letter-proves/': w('What a letter is and what it proves'),
    '/learn/letters/': { ...w('Put a message in a card'), never: true },
    '/learn/qr-codes/': w('QR codes and friendly tokens'),
    '/learn/vaults-and-keys/': w('Vaults and keys'),
    '/use-cases/': w('Use cases'),
    '/use/': w('Examples of code'),
    '/use/agents/': w('How agents hand over results'),
    '/use/phone/': w('An icon on your phone'),
    '/use/chat-licence/': w('A licence for an AI chat'),
    '/for/': w('Who it is for, by group'),
    '/for/handing-over-logins/': w('Handing over logins'),
    '/for/ai-agents/': w('People who work with AI agents'),
    '/answers/password-on-whatsapp/': w('Password safety in messages'),
    '/answers/photos-without-losing-quality/': w('Photos without losing quality'),
    '/answers/can-google-read-my-drive/': w('What Google can read in Drive'),
    '/answers/send-an-api-key/': w('Send an API key to a developer'),
    '/answers/photo-location/': w('Remove the location from a photo'),
    '/for/msps/': { ...w('For MSPs'), never: true },
    '/use-cases/ask-for-a-secret/': { ...w('Ask for a secret'), closed: true }, '/use-cases/send-a-password/': { ...w('Send a password'), closed: true }, '/tools/photo-data/': { ...w('What a photo says'), closed: true }, '/contacts/': { ...w('Contacts'), closed: true },
}
/** Parts of a page that can be shown, by a name of ours. `at` is for the page alone. */
export const PLACES = {
    '/send/': { 'choose-a-file': { at: '#drop', ...w('the box for a file') }, 'type-a-secret': { at: '#or-type', ...w('the box for a secret') } },
    '/sent/': { 'two-ways': { at: '#two-things', ...w('forget it here, or stop it for everybody') }, 'not-here': { at: '#not-here', ...w('what is not in the list') } },
}
/** What was done on this page a moment ago. The page sends one of these words, and nothing else. */
export const DID = { nothing: w('Nothing was made on this page yet'), unsent: w('Something here is not sent yet') }

const NONE = w('nothing')
/** cmd: its short name, that one types after a "/"; the long one works too. does: what the tool is, in the list where one tries it; says: the step, when it was done. eg: an example of the words it needs; the others have a list to choose from. */
export const TOOLS = [
    { name: 'docs.search', cmd: 'search', kind: 'read', input: { words: 'text' }, leaves: NONE, says: w('Looked in the pages of Send'), does: w('Look in the pages of Send'), eg: 'photo' },
    { name: 'docs.read', cmd: 'answer', kind: 'read', input: { answer: ANSWERS.map(a => a.id) }, leaves: NONE, says: w('Read what our page says'), does: w('Read a ready answer') },
    { name: 'page.look', cmd: 'look', kind: 'read', input: {}, leaves: NONE, says: w('Looked at this page'), does: w('Look at this page') },
    { name: 'page.show', cmd: 'show', kind: 'undo', input: { place: 'place' }, pages: Object.keys(PLACES), leaves: NONE, says: w('Showed where it is'), does: w('Show where something is') },
    { name: 'page.go', cmd: 'go', kind: 'undo', input: { page: Object.keys(PAGES) }, leaves: NONE, says: w('Opened another page'), does: w('Open another page') },
    { name: 'debug.read', cmd: 'timeline', kind: 'read', input: {}, leaves: NONE, says: w('Read what the Timeline wrote down'), does: w('See what the Timeline wrote down') },
]
/** What a model may ask for, and no more. Five read; two act on what the person sees, and can be undone: another page opens, a place is marked (Dinis, 31 December 2026: "also be able to open pages (and control the site) from the llm"). Nothing here sends, deletes, signs or changes a setting. It asks for them at ask.send.sgit.ai, and model.mjs answers: modelMay(). */
export const MODEL = [
    TOOLS.find(t => t.name === 'docs.search'), { name: 'docs.page', kind: 'read', input: { page: Object.keys(PAGES), about: 'text' }, leaves: w('the text of this page of ours'), says: w('Read one of our pages'), does: w('Read a page of Send') }, ...['page.look', 'page.show', 'page.go'].map(n => TOOLS.find(t => t.name === n)),
    // by cg-2.send.conductor and cl-1.send.dev-ops (#1051): the questions that stand on this page, and our own notes on each version. Public words of ours, and nothing of the person
    { name: 'help.choices', kind: 'read', input: {}, leaves: w('the questions that stand on this page'), says: w('Looked what one can ask here'), does: w('See what one can ask on this page') },
    { name: 'versions.read', kind: 'read', input: { since: 'text' }, leaves: w('what we wrote about our versions'), says: w('Read what changed in Send'), does: w('See what changed, since a version or a day, or about a word') },
]
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k)
/** Is there no panel on this page? */
const none = (page, reaches) => !own(PAGES, page) || !!PAGES[page].closed || reaches && !!PAGES[page].holds

/** May this call run on this page? { tool } or { no: 'unknown' | 'off' | 'page' | 'input' | 'press' }. `off`: the names that are switched off. `pressed`: a person pressed for exactly this. */
export function may(call, { page, off = [], pressed = false, reaches = REACHES, tools = TOOLS } = {}) {
    const tool = tools.find(t => t.name === call?.name); if (!tool) return { no: 'unknown' }
    if (off.includes(tool.name)) return { no: 'off' }
    if (none(page, reaches) || tool.pages && !tool.pages.includes(page)) return { no: 'page' }
    const given = call.input ?? {}, wanted = Object.keys(tool.input); if (typeof given !== 'object' || Array.isArray(given) || Object.keys(given).length !== wanted.length) return { no: 'input' }
    for (const k of wanted) {
        const rule = tool.input[k], v = Object.hasOwn(given, k) ? given[k] : undefined; if (typeof v !== 'string') return { no: 'input' }
        if (rule === 'text' ? !v.trim() || v.length > 300 : rule === 'place' ? !own(PLACES[page], v) : !rule.includes(v)) return { no: 'input' }
    }
    return tool.kind === 'press' && !pressed ? { no: 'press', tool } : { tool }
}
/** May Ask Send with a model stand on this page? */
export const mayAsk = page => own(PAGES, page) && !PAGES[page].closed && !PAGES[page].never
/** May a model ask for this, on this page, by itself? As may(), and another page only where it can stand too: a closed page, Keys and Settings open when the person presses the button, and not otherwise. */
export const modelMay = (call, { page, off }) => { const r = may(call, { page, off, tools: MODEL }); return r.no ? r : call.name === 'page.go' && !mayAsk(call.input.page) ? { no: 'press' } : r }
/** The tools of a model on this page, with what it can choose from. */
export const forModel = (page, off, lang) => MODEL.filter(t => !off.includes(t.name) && (!t.pages || t.pages.includes(page))).map(t => ({ name: t.name, about: t.says[lang], does: t.does[lang], input: t.name === 'page.go' ? { page: Object.keys(PAGES).filter(mayAsk) } : t.name === 'page.show' ? { place: Object.keys(PLACES[page]) } : t.input, ...t.name === 'docs.page' && { names: Object.fromEntries(Object.keys(PAGES).map(p => [p, PAGES[p][lang]])) } }))
/** What this page offers, for the panel, and later for a model: a tool that is off is not in it at all. */
export const listed = (page, off = [], reaches = REACHES) => none(page, reaches) ? [] : TOOLS.filter(t => !off.includes(t.name) && (!t.pages || t.pages.includes(page)))
/** "/search photo", or "/docs.search photo", as a call, or null when it is a question. A tool with one input takes the rest of the line. */
export function typed(text) {
    const m = /^\/([a-z]+(?:\.[a-z]+)?)(?:\s+([^]*))?$/.exec(text.trim()); if (!m) return null
    const tool = TOOLS.find(t => t.name === m[1] || t.cmd === m[1]), key = tool && Object.keys(tool.input)[0], rest = (m[2] ?? '').trim(); return { name: tool?.name ?? m[1], input: key ? { [key]: rest } : rest ? { rest } : {} }
}
/** What a tool that has a list of its own to choose from offers: [{ key, says }], or null when it takes words, or nothing. */
export const offers = (tool, page, lang) => { const k = Object.keys(tool.input)[0], rule = tool.input[k]; return !k || rule === 'text' ? null : rule === 'place' ? Object.entries(PLACES[page] ?? {}).map(([key, x]) => ({ key, says: x[lang] })) : rule.map(key => ({ key, says: PAGES[key]?.[lang] ?? ANSWERS.find(a => a.id === key).q[lang] })) }
/** The path that a browser is on, as a page of the list, or null: "/pt/sent/" is "/sent/". */
export const pageOf = (path, reaches = REACHES) => { const p = path.replace(/^\/pt(?=\/)/, '').replace(/index\.html$/, ''); return none(p, reaches) ? null : p }
/** The address of a page in a language. */
export const address = (page, lang) => lang === 'pt' && !PAGES[page].one ? '/pt' + page : page

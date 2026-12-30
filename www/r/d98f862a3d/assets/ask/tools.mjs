/* ask/tools.mjs, with its comments: website/assets/ask/tools.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { ANSWERS } from './answers.mjs'
import { w } from './words.mjs'
export const VERSION = 1
export const REACHES = false

export const PAGES = {
    '/': { ...w('Home'), holds: true }, '/send/': { ...w('Send'), holds: true }, '/sent/': w('What you sent'), '/open/': { ...w('Open'), one: true, holds: true }, '/keys/': { ...w('Keys'), holds: true, never: true }, '/vaults/': w('Vaults'),
    '/settings/': { ...w('Settings'), holds: true, never: true }, '/learn/': w('How it works'), '/learn/security/': w('Security'), '/learn/problems/': w('When something goes wrong'),
    '/learn/google-drive/': w('Google Drive'), '/use/pricing/': w('Prices'), '/use/credit/': w('The number at the top'), '/use/with-your-agent/': w('With your agent'),
    '/answers/': w('Short answers'), '/about/privacy/': { ...w('What this site counts'), one: true }, '/secret/share/': { ...w('A secret as a picture'), closed: true, one: true },
    '/learn/start/': { ...w('Your first five minutes'), never: true },
    '/learn/what-a-letter-proves/': { ...w('What a letter is and what it proves'), never: true },
    '/learn/letters/': { ...w('Put a message in a card'), never: true },
    '/learn/qr-codes/': { ...w('QR codes and friendly tokens'), never: true },
    '/learn/vaults-and-keys/': { ...w('Vaults and keys'), never: true },
    '/use-cases/': { ...w('Use cases'), never: true },
    '/use/': { ...w('Examples of code'), never: true },
    '/use/agents/': { ...w('How agents hand over results'), never: true },
    '/use/phone/': { ...w('An icon on your phone'), never: true },
    '/use/chat-licence/': { ...w('A licence for an AI chat'), never: true },
    '/for/': { ...w('Who it is for, by group'), never: true },
    '/for/handing-over-logins/': { ...w('Handing over logins'), never: true },
    '/for/ai-agents/': { ...w('People who work with AI agents'), never: true },
    '/answers/password-on-whatsapp/': { ...w('Password safety in messages'), never: true },
    '/answers/photos-without-losing-quality/': { ...w('Photos without losing quality'), never: true },
    '/answers/can-google-read-my-drive/': { ...w('What Google can read in Drive'), never: true },
    '/answers/send-an-api-key/': { ...w('Send an API key to a developer'), never: true },
    '/answers/photo-location/': { ...w('Remove the location from a photo'), never: true },
    '/for/msps/': { ...w('For MSPs'), never: true },
    '/use-cases/ask-for-a-secret/': { ...w('Ask for a secret'), closed: true }, '/use-cases/send-a-password/': { ...w('Send a password'), closed: true }, '/tools/photo-data/': { ...w('What a photo says'), closed: true }, '/contacts/': { ...w('Contacts'), closed: true },
}
export const PLACES = {
    '/send/': { 'choose-a-file': { at: '#drop', ...w('the box for a file') }, 'type-a-secret': { at: '#or-type', ...w('the box for a secret') } },
    '/sent/': { 'two-ways': { at: '#two-things', ...w('forget it here, or stop it for everybody') }, 'not-here': { at: '#not-here', ...w('what is not in the list') } },
}
export const DID = { nothing: w('Nothing was made on this page yet'), unsent: w('Something here is not sent yet') }

const NONE = w('nothing')
export const TOOLS = [
    { name: 'docs.search', kind: 'read', input: { words: 'text' }, leaves: NONE, says: w('Looked in the pages of Send') },
    { name: 'docs.read', kind: 'read', input: { answer: ANSWERS.map(a => a.id) }, leaves: NONE, says: w('Read what our page says') },
    { name: 'page.look', kind: 'read', input: {}, leaves: NONE, says: w('Looked at this page') },
    { name: 'page.show', kind: 'undo', input: { place: 'place' }, pages: Object.keys(PLACES), leaves: NONE, says: w('Showed where it is') },
    { name: 'page.go', kind: 'undo', input: { page: Object.keys(PAGES) }, leaves: NONE, says: w('Opened another page') },
    { name: 'debug.read', kind: 'read', input: {}, leaves: NONE, says: w('Read what the Timeline wrote down') },
]
export const MODEL = [
    TOOLS.find(t => t.name === 'docs.search'), { name: 'docs.page', kind: 'read', input: { page: Object.keys(PAGES) }, leaves: w('the text of this page of ours'), says: w('Read one of our pages') }, TOOLS.find(t => t.name === 'page.look'),
]
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k)
const none = (page, reaches) => !own(PAGES, page) || !!PAGES[page].closed || reaches && !!PAGES[page].holds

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
export const mayAsk = page => own(PAGES, page) && !PAGES[page].closed && !PAGES[page].never
export const listed = (page, off = [], reaches = REACHES) => none(page, reaches) ? [] : TOOLS.filter(t => !off.includes(t.name) && (!t.pages || t.pages.includes(page)))
export function typed(text) {
    const m = /^\/([a-z]+\.[a-z]+)(?:\s+([^]*))?$/.exec(text.trim()); if (!m) return null
    const tool = TOOLS.find(t => t.name === m[1]), key = tool && Object.keys(tool.input)[0], rest = (m[2] ?? '').trim(); return { name: m[1], input: key ? { [key]: rest } : rest ? { rest } : {} }
}
export const pageOf = (path, reaches = REACHES) => { const p = path.replace(/^\/pt(?=\/)/, '').replace(/index\.html$/, ''); return none(p, reaches) ? null : p }
export const address = (page, lang) => lang === 'pt' && !PAGES[page].one ? '/pt' + page : page

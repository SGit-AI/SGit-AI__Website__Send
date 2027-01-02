/* cards-kept.mjs: what this browser keeps of cards with a key inside (Issues__Send #1103), under the names of the persona, or of this browser when there is none. It goes with the persona, and with "Remove everything".
 *   sent   the number of each card that went out with my key, and when: never its words, and not for whom. The newest 50
 *   back   the answers as they came, and when. They are encrypted, but the key for them is in this same browser. The newest 20
 * Call it after loadApi(): only then is the persona of this tab known. */
import { accountNow } from './api.js'
export const SENT = 'send.sgit.ai.cards-sent', BACK = 'send.sgit.ai.cards-back'
const place = () => accountNow()?.storage ?? localStorage
function read(name) { try { const all = JSON.parse(place().getItem(name)); return Array.isArray(all) ? all.filter(x => x && typeof x === 'object' && Number.isFinite(x.at)) : [] } catch { return [] } }
/** false: this browser has no room, or keeps nothing. */
function put(name, entry, same, most) { try { place().setItem(name, JSON.stringify([entry, ...read(name).filter(x => !same(x))].slice(0, most))); return true } catch { return false } }
/** number: base64url. */
export const sent = number => put(SENT, { n: number, at: Date.now() }, x => x.n === number, 50)
export const wasSent = number => read(SENT).some(x => x.n === number)
/** sealed: the encrypted text of an answer. The day on which it first came stays. */
export const keep = sealed => put(BACK, { s: sealed, at: read(BACK).find(x => x.s === sealed)?.at ?? Date.now() }, x => x.s === sealed, 20)
export const cameBack = () => read(BACK).filter(x => /^s\.[\w-]{1,8000}$/.test(x.s))
export const clear = () => { try { place().removeItem(BACK); return true } catch { return false } }

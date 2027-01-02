/* app/cards-kept.mjs, with its comments: website/assets/app/cards-kept.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { accountNow } from './api.js'
export const SENT = 'send.sgit.ai.cards-sent', BACK = 'send.sgit.ai.cards-back'
const place = () => accountNow()?.storage ?? localStorage
function read(name) { try { const all = JSON.parse(place().getItem(name)); return Array.isArray(all) ? all.filter(x => x && typeof x === 'object' && Number.isFinite(x.at)) : [] } catch { return [] } }
function put(name, entry, same, most) { try { place().setItem(name, JSON.stringify([entry, ...read(name).filter(x => !same(x))].slice(0, most))); return true } catch { return false } }
export const sent = number => put(SENT, { n: number, at: Date.now() }, x => x.n === number, 50)
export const wasSent = number => read(SENT).some(x => x.n === number)
export const keep = sealed => put(BACK, { s: sealed, at: read(BACK).find(x => x.s === sealed)?.at ?? Date.now() }, x => x.s === sealed, 20)
export const cameBack = () => read(BACK).filter(x => /^s\.[\w-]{1,8000}$/.test(x.s))
export const clear = () => { try { place().removeItem(BACK); return true } catch { return false } }

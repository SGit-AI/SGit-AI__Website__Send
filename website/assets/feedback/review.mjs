/* review.mjs: the band of Messages while somebody walks a workflow of /admin/review/ (Issues__Send #1045, drawn by cl-1.send.design). The page Review keeps { step, at, said } under KEY, and no word:
 * which step it is comes from there, and only by its id; title, page and agent come from review-steps.js, which the build makes from review.json. Here `said` is written: 'fine', or 'said' once the
 * server has a message; and `begun`, that a step has words that were not sent. A step is good for an hour after the last thing that was done with it. */
import { STEPS } from './review-steps.js'
export const KEY = 'send.sgit.ai.review', HOUR = 3_600_000
const read = () => { try { const r = JSON.parse(localStorage.getItem(KEY)); return r && typeof r === 'object' && !Array.isArray(r) ? r : {} } catch { return {} } }, write = r => { try { localStorage.setItem(KEY, JSON.stringify(r)) } catch { /* the band goes, and the words stay */ } }
export const stepOf = id => typeof id === 'string' && Object.hasOwn(STEPS, id) ? { ...STEPS[id], step: id } : null
export const all = flow => Object.keys(STEPS).filter(id => id.startsWith(flow + '/')).map(stepOf)
export const pathOf = s => s.page.split(/[?#]/)[0]
/** The step that is on now, or null. */
export const now = () => { const { step, at } = read(), s = stepOf(step); return s && at <= Date.now() + 60_000 && at > Date.now() - HOUR ? s : null }
export const how = id => { const s = read().said; return s && Object.hasOwn(s, id) ? s[id] : null }
export const say = (id, what) => { const r = read(), said = { ...r.said }; if (what) said[id] = what; else delete said[id]; write({ ...r, said, ...r.step === id ? { at: Date.now() } : {} }) }
/** Words in the box of a step that were not sent: that there are some, never which. */
export const begin = (id, yes) => { const r = read(), begun = { ...r.begun }; if (!!begun[id] === yes) return; if (yes) begun[id] = true; else delete begun[id]; write({ ...r, begun }) }
export const to = id => write({ ...read(), step: id, at: Date.now() })
export const end = () => { const { step, at, ...r } = read(); write(r) }
export const beside = (s, by) => stepOf(`${s.step.split('/')[0]}/${s.n + by}`)

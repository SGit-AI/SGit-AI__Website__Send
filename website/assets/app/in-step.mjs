/* in-step.mjs: a persona in Google Drive that is kept in step by itself, the part that any page may read (Issues__Send #866, step 2). It loads nothing of Google: /login/ shows it, and the closed pages may.
 * The switch is the person's own, for each persona, in its own storage. It is offered to nobody yet: GOOGLE.inStep in google-config.js, or a browser that was opened at /login/drive/?try=in-step.
 *
 *   isOn(account) turn(account, on)     the switch
 *   lastStep(account)                   -> { at, sum, who } of the last time it was in step, or null
 *   stateOf(account)                    -> a sum of what goes into the file: contacts, what was sent, the other keys, what was removed, the name and the look. It says only if something is new
 *   isAhead(account)                    -> true when something here is not in Drive yet */
import { GOOGLE } from './google-config.js'
import { RING, REMOVED, STEP, STEPPED } from './accounts.mjs'
import { contactsIn } from './identity-store.mjs'

const TRY = 'send.sgit.ai.try-in-step'
try { if (/^(?:\/[a-z]{2})?\/login\/drive\/$/.test(location.pathname) && new URLSearchParams(location.search).get('try') === 'in-step') { localStorage.setItem(TRY, 'yes'); history.replaceState(null, '', location.pathname) } } catch { /* no storage: then not here */ }
export const offered = () => { try { return GOOGLE.identities === true && (GOOGLE.inStep === true || localStorage.getItem(TRY) === 'yes') } catch { return false } }
export const isOn = a => offered() && !!a?.drive && a.ends !== 'tab' && a.storage.getItem(STEP) === 'yes'
export function turn(a, on) { if (on) a.storage.setItem(STEP, 'yes'); else { a.storage.removeItem(STEP); a.storage.removeItem(STEPPED) } }
export const lastStep = a => { try { const l = JSON.parse(a.storage.getItem(STEPPED)); return l && typeof l.at === 'string' ? l : null } catch { return null } }
export const whoIs = a => JSON.stringify([a.name, a.look ?? null])
export async function stateOf(a) {
    const people = (await contactsIn(a.keys)).sort((x, y) => x.fingerprint < y.fingerprint ? -1 : 1), text = JSON.stringify([a.storage.getItem(RING), a.storage.getItem(REMOVED), people, whoIs(a)])
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('')
}
export const isAhead = async a => lastStep(a)?.sum !== await stateOf(a)

/* account.mjs: the account of "just this browser" (Issues__Send #507). Made in one press, with nothing asked for. It lives in this
 * browser only, in the place of places.mjs, and Send keeps no list of accounts: nobody at Send can see one, or bring one back.
 *
 *   make({ ends, now })          -> an account: { id, made, ends: 'tab' | 'day' | 'never', until }
 *   load({ place, tab, now })    -> { account, ended }    ended: the account whose day was over, now removed
 *   keep(account, { place, tab }) and end({ place, tab })
 * 'tab': kept in this tab only (sessionStorage), and gone when the tab closes. 'day': gone on the first visit after a day. 'never':
 * until the person removes it, or the browser is cleared.
 * The account holds everything that this address keeps (send.sgit.ai keeps nothing but Send): its end removes all of it. The end of a
 * day is also written in localStorage (UNTIL_KEY), so that nav.js, on every page, can end it before the page's own code runs. */
import { newId } from './places.mjs'

export const NAME = 'account.json', TAB_KEY = 'send.sgit.ai.account.tab', UNTIL_KEY = 'send.sgit.ai.account.until', ENDED_KEY = 'send.sgit.ai.account.ended', DAY = 86400e3
export const ENDS = ['tab', 'day', 'never']
const bytes = a => new TextEncoder().encode(JSON.stringify(a))

export function make({ ends = 'day', now = Date.now() } = {}) {
    if (!ENDS.includes(ends)) throw new TypeError("ends is 'tab', 'day' or 'never'")
    return { v: 1, id: newId(), made: new Date(now).toISOString(), ends, until: ends === 'day' ? new Date(now + DAY).toISOString() : null }
}

const sane = a => a && a.v === 1 && typeof a.id === 'string' && ENDS.includes(a.ends) && !Number.isNaN(Date.parse(a.made)) ? a : null

export async function load({ place, tab = globalThis.sessionStorage, now = Date.now() }) {
    let inTab = null; try { inTab = sane(JSON.parse(tab?.getItem(TAB_KEY) ?? 'null')) } catch { /* not ours */ }
    if (inTab) return { account: inTab, ended: null }
    const got = await place.read(NAME), a = got && (() => { try { return sane(JSON.parse(new TextDecoder().decode(got.bytes))) } catch { return null } })()
    if (!a) return { account: null, ended: null }
    if (a.ends === 'day' && Date.parse(a.until) <= now) { await place.remove(NAME, { ifVersion: got.version }); return { account: null, ended: a } }
    return { account: a, ended: null }
}

export async function keep(account, { place, tab = globalThis.sessionStorage }) {
    if (account.ends === 'tab') { tab.setItem(TAB_KEY, JSON.stringify(account)); await place.remove(NAME, { ifVersion: '*' }); return }
    tab?.removeItem(TAB_KEY); await place.write(NAME, bytes(account), { ifVersion: '*' })
    if (account.ends === 'day') globalThis.localStorage?.setItem(UNTIL_KEY, account.until); else globalThis.localStorage?.removeItem(UNTIL_KEY)
}

/** The account that nav.js ended, once: then it is forgotten. */
export function endedBefore(storage = globalThis.localStorage) { const at = storage?.getItem(ENDED_KEY); if (at) storage.removeItem(ENDED_KEY); return at && !Number.isNaN(Date.parse(at)) ? at : null }

export async function end({ place, tab = globalThis.sessionStorage }) { tab?.removeItem(TAB_KEY); await place.remove(NAME, { ifVersion: '*' }) }

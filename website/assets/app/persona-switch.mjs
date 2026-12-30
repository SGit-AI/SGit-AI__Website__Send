/* persona-switch.mjs: what stands behind the chip of the persona in the bar (Issues__Send #665). openPersonas(anchor) reads the personas of this browser
 * at the press, and gives them to the menu of cl-1.send.design (persona-menu.mjs). The list is only in the menu, and is gone from the page when it closes
 * (security, plan of #665). It protects against a shared screen, and not against a fault in a page of this address, which can read all of its storage.
 *
 *   openPersonas(anchor, { area })   area: the address of the user area in the language of the page
 *   press(anchor)                    the same from the bar, with its CSS. On every page, the closed ones as /secret/ too: a press asks for the list, and
 *                                    before it nothing is loaded or read (security, 28 December 2026)
 *   half()                           what is half done on this page, as one sentence, from globalThis.sendHalf(), or '' */
import { list, current, use, leave, startNext, setLook } from './accounts.mjs'
import { openMenu } from './persona-menu.mjs'
import { sure } from './ui.js'
import { tidyLook, openLook, letters, wear } from './persona-look.mjs'

const LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''
export const half = () => { try { const s = globalThis.sendHalf?.(); return typeof s === 'string' ? s : '' } catch { return '' } }          // a page that holds something unsent says so (plan of #665, 12)

/** The personas, as the menu takes them: [{ id, name, look, kept, alone }]. Read now, and kept by nobody. */
function personas(here) {
    const all = list().map(a => ({ id: a.id, name: a.name || 'Without a name', look: tidyLook(a.look), kept: a.drive ? 'In this browser and in your Google Drive' : a.ends === 'day' ? 'In this browser, for one day' : 'In this browser', alone: false, who: a.drive?.who ?? '' }))
    return here?.ends === 'tab' ? [{ id: here.id, name: here.name || 'Without a name', look: tidyLook(here.look), kept: 'Only in this tab', alone: true }, ...all] : all
}

/** The press on the name in the bar (nav.js): persona.css first, and only one menu, also when one presses twice while it loads. */
let dressed = null, busy = false
export async function press(anchor) {
    if (busy) return; busy = true
    try {
        await (dressed ??= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/assets/persona.css', onload: ok, onerror: no }))))
        return openPersonas(anchor)
    } finally { busy = false }
}

export function openPersonas(anchor, { area = `${LANG}/login/` } = {}) {
    const here = current(), away = () => location.assign(`${area}?new`)
    return openMenu({ anchor, personas: personas(here), current: here?.id ?? null, half: half(), area, on: {
        change: id => { use(id); location.reload() },          // this tab, on the same page; the other tabs stay who they are
        newTab: id => { startNext(id); open(location.origin + location.pathname, '_blank', 'noopener') },          // the same page and nothing after it: a key or a link in the address stays here (security); the new tab begins with it
        fresh: () => here?.ends === 'tab' ? open(`${area}?new`, '_blank', 'noopener') : away(),          // a persona of one tab is never ended by a press here
        file: () => here?.ends === 'tab' ? open(`${area}?new=file`, '_blank', 'noopener') : location.assign(`${area}?new=file`),
        look: () => { if (!here) return; openLook({ persona: { name: here.name, look: here.look }, change: look => { const tidy = tidyLook(look); setLook(here.id, tidy, letters(here.name)); wear(tidy) } }) },
        signOut: () => { if (!here) return; if (here.ends === 'tab' && !sure('Signing out ends this tab\'s persona and its key, for good.')) return; leave(here.id); location.reload() },          // a persona of one tab ends with it: asked first
    } })
}

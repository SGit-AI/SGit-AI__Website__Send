/* app/persona-switch.mjs, with its comments: website/assets/app/persona-switch.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { list, current, use, leave, startNext, setLook } from './accounts.mjs'
import { openMenu } from './persona-menu.mjs'
import { sure } from './ui.js'
import { tidyLook, openLook, letters, wear } from './persona-look.mjs'

const LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''
export const half = () => { try { const s = globalThis.sendHalf?.(); return typeof s === 'string' ? s : '' } catch { return '' } }          // a page that holds something unsent says so (plan of #665, 12)

function personas(here) {
    const all = list().map(a => ({ id: a.id, name: a.name || 'Without a name', look: tidyLook(a.look), kept: a.drive ? 'In this browser and in your Google Drive' : a.ends === 'day' ? 'In this browser, for one day' : 'In this browser', alone: false }))
    return here?.ends === 'tab' ? [{ id: here.id, name: here.name || 'Without a name', look: tidyLook(here.look), kept: 'Only in this tab', alone: true }, ...all] : all
}

let dressed = null, busy = false
export async function press(anchor) {
    if (busy) return; busy = true
    try {
<<<<<<< HEAD
<<<<<<<< HEAD:www/r/876ae0d61e/assets/app/persona-switch.mjs
        await (dressed ??= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/876ae0d61e/assets/persona.css', onload: ok, onerror: no }))))
========
        await (dressed ??= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/789bdc0289/assets/persona.css', onload: ok, onerror: no }))))
>>>>>>>> o/dwb:www/r/789bdc0289/assets/app/persona-switch.mjs
=======
        await (dressed ??= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/876ae0d61e/assets/persona.css', onload: ok, onerror: no }))))
>>>>>>> 3e0e9d42e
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

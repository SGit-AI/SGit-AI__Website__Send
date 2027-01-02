/* app/persona-switch.mjs, with its comments: website/assets/app/persona-switch.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { list, current, use, leave, startNext, setLook } from './accounts.mjs'
import { openMenu } from './persona-menu.mjs'
import { sure } from './ui.js'
import { tidyLook, openLook, letters, wear } from './persona-look.mjs'

const LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''
export const half = () => { try { const s = globalThis.sendHalf?.(); return typeof s === 'string' ? s : '' } catch { return '' } }

function personas(here) {
    const all = list().map(a => ({ id: a.id, name: a.name || 'Without a name', look: tidyLook(a.look), kept: a.drive ? 'In this browser and in your Google Drive' : a.ends === 'day' ? 'In this browser, for one day' : 'In this browser', alone: false, who: a.drive?.who ?? '' }))
    return here?.ends === 'tab' ? [{ id: here.id, name: here.name || 'Without a name', look: tidyLook(here.look), kept: 'Only in this tab', alone: true }, ...all] : all
}

let dressed = null, busy = false
export async function press(anchor) {
    if (busy) return; busy = true
    try {
        await (dressed ??= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/r/b0429605a7/assets/persona.css', onload: ok, onerror: no }))))
        return openPersonas(anchor)
    } finally { busy = false }
}

const before = async () => { try { return await (await import('./first-persona.mjs')).oldHere() } catch { return false } }

export async function openPersonas(anchor, { area = `${LANG}/login/` } = {}) {
    const here = current(), away = () => location.assign(`${area}?new`), cr = document.querySelector('a.cr')
    const back = !here && (anchor.hasAttribute('data-back') || await before())
    return openMenu({ anchor, personas: personas(here), current: here?.id ?? null, half: half(), area, back, used: cr && { left: [...cr.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join('').trim(), href: cr.getAttribute('href') }, views: !!document.querySelector('[data-theme-pick]'), on: {
        change: id => { use(id); location.reload() },
        newTab: id => { startNext(id); open(location.origin + location.pathname, '_blank', 'noopener') },
        fresh: () => here?.ends === 'tab' ? open(`${area}?new`, '_blank', 'noopener') : away(),
        file: () => here?.ends === 'tab' ? open(`${area}?new=file`, '_blank', 'noopener') : location.assign(`${area}?new=file`),
        look: () => { if (!here) return; openLook({ persona: { name: here.name, look: here.look }, change: look => { const tidy = tidyLook(look); setLook(here.id, tidy, letters(here.name)); wear(tidy) } }) },
        signOut: () => { if (!here) return; if (here.ends === 'tab' && !sure('Signing out ends this tab\'s persona and its key, for good.')) return; leave(here.id); location.reload() },
    } })
}

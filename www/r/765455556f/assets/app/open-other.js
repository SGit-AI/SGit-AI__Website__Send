/* app/open-other.js, with its comments: website/assets/app/open-other.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'
import { list, current, use, startNext } from './accounts.mjs'
import { holdsKey, OLD } from './identity-store.mjs'

export async function keyHere(to) { for (const name of [`send.sgit.ai.keys.${current()?.id}`, OLD, ...list().filter(a => a.ends !== 'tab').map(a => `send.sgit.ai.keys.${a.id}`)]) if (to && await holdsKey(name, to)) return true; return false }

export async function otherPersona({ box, to, pass = null }) {
    const here = current(); let whose = null
    for (const a of list()) if (a.id !== here?.id && a.ends !== 'tab' && await holdsKey(`send.sgit.ai.keys.${a.id}`, to)) { whose = a; break }
    if (!whose) return false
    const name = whose.name || 'Without a name', alone = here?.ends === 'tab'
    const go = () => {          // a persona of one tab ends when its tab takes another, so that one keeps its tab (accounts.mjs, use)
        if (alone) { startNext(whose.id); return open(location.origin + location.pathname, '_blank', 'noopener') }
        pass?.(); use(whose.id); location.reload()
    }
    box.replaceChildren(h('div', { class: 'sg-note', id: 'other-persona' },
        h('p', {}, h('strong', {}, here ? `This is for ${name}, another persona of this browser.` : `This is for ${name}, a persona of this browser.`)),
        h('p', {}, alone ? 'It opens in a new tab, because the persona of this tab would end with the change. Give the picture again there.' : pass ? 'Go on as this persona, and it opens. Your other tabs stay as they are.' : 'Go on as this persona. If it does not open by itself then, give the picture again. Your other tabs stay as they are.'),
        h('p', { class: 'row-actions' }, h('button', { class: 'btn', type: 'button', id: 'go-on-as', onclick: go }, `Go on as ${name}`))))
    return true
}

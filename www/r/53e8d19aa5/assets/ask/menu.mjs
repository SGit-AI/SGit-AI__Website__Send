/* ask/menu.mjs, with its comments: website/assets/ask/menu.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { listed, offers, mayAsk } from './tools.mjs'
import { w } from './words.mjs'
export const MODEL_ROW = { cmd: 'model', does: w('Ask a language model (LLM)') }

export function rows(text, { page, off, lang }) {
    const all = [...mayAsk(page) ? [MODEL_ROW] : [], ...listed(page, off)], low = s => s.toLowerCase(), m = /^\/([a-z.]*)(\s+)?(.*)$/i.exec(text); if (!m) return null
    const [, name, gap, rest] = m, t = all.find(t => t.cmd === low(name) || t.name === low(name))
    if (gap === undefined) { if (rest) return null; const n = low(name), fits = all.filter(t => t.cmd.startsWith(n) || t.name?.startsWith(n)); return fits.map(t => ({ cmd: t.cmd, code: `/${t.cmd}`, says: t.does[lang], tool: t })) }
    const list = t?.input && offers(t, page, lang); if (!list) return null
    const r = low(rest.trim()), at = o => o.key === r ? 0 : low(o.says).startsWith(r) ? 1 : 2
    return list.filter(o => low(o.key).includes(r) || low(o.says).includes(r)).sort((a, b) => at(a) - at(b)).map(o => ({ cmd: t.cmd, key: o.key, code: o.key, says: o.says, tool: t }))
}

export function menu(box, { name, about, take }) {
    const list = Object.assign(document.createElement('ul'), { className: 'menu', id: 'menu', hidden: true }); list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', name)
    for (const [k, v] of Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-controls': 'menu', 'aria-expanded': 'false' })) box.setAttribute(k, v)
    let now = [], at = 0          // at: -1 while nothing is chosen: an Enter on "/" alone chooses nothing, and never opens a model by itself (cl-1.send.qa)
    const mark = i => { at = i; [...list.children].forEach((li, j) => li.setAttribute('aria-selected', j === i)); if (i < 0) return box.removeAttribute('aria-activedescendant'); box.setAttribute('aria-activedescendant', `m${i}`); list.children[i].scrollIntoView({ block: 'nearest' }) }
    const close = () => { now = []; list.hidden = true; list.replaceChildren(); box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant') }
    const open = () => {
        now = rows(box.value, about()) ?? []; if (!now.length) return close()
        list.replaceChildren(...now.map((r, i) => { const li = document.createElement('li'), code = Object.assign(document.createElement('code'), { textContent: r.code }); li.id = `m${i}`; li.setAttribute('role', 'option'); li.append(code, Object.assign(document.createElement('span'), { textContent: r.says })); li.onpointerdown = e => e.preventDefault(); li.onclick = () => { close(); take(r) }; return li }))
        list.hidden = false; box.setAttribute('aria-expanded', 'true'); mark(box.value.trim() === '/' ? -1 : 0)
    }
    const key = e => {
        if (!now.length || e.isComposing) return false
        const move = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (move) mark(at < 0 ? move > 0 ? 0 : now.length - 1 : (at + move + now.length) % now.length)
        else if (e.key === 'Enter' || e.key === 'Tab' && !e.shiftKey) { if (at < 0) { if (e.key === 'Tab') return false; e.preventDefault(); return true } const r = now[at]; close(); take(r) } else if (e.key === 'Escape') { close(); e.stopPropagation() } else return false
        e.preventDefault(); return true
    }
    box.addEventListener('input', open); box.addEventListener('blur', close)
    return { list, open, close, key }
}

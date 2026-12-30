/* persona-menu.mjs: the menu at the top right that says who one is in this tab, and changes it (Issues__Send #665, as Dinis chose it on 28 December
 * 2026). It reads and keeps nothing: the caller gives what there is, and one function for each press.
 *
 *   openMenu({ anchor, personas, current, half, area, on })
 *     anchor      the button that opens it: the menu stands under it on a wide screen, and comes from below on a phone
 *     personas    [{ id, name, look, kept, alone, who }]. who: the Google account that it is kept in, as short as accounts.mjs keeps it (#937). kept: a few words on where it is kept. alone: it ends with its tab, so no other tab can have it
 *     current     the id of the one of this tab, or null
 *     half        what is half done on this page, as one sentence, or ''. Then the menu asks before it changes anything
 *     area        the address of the user area
 *     on          { change(id), newTab(id), fresh(), file(), look(), signOut() }. The menu is closed before one of them is called */
import { h, button } from './ui.js'
import { icon } from './icons.mjs'
import { mark, show, shut } from './persona-look.mjs'

const NONE = 'Without a name'          // what the caller says when a persona has no name: words of ours, so they are translated
const MANY = 7          // from here on there is a field to find one
export function openMenu({ anchor, personas, current = null, half = '', area = '/login/', on }) {
    const go = (name, ...a) => { shut(box); on[name](...a) }
    /** Something half done: the first way out loses nothing. */
    const guard = (to, act) => () => {
        if (!half) return act()
        const first = to && !to.alone && button(`Open ${to.name} in a new tab`, () => go('newTab', to.id), '', { id: 'persona-new-tab' }), stay = button('Stay as I am', () => shut(box), first ? 'secondary' : '', { id: 'persona-stay' })
        const let1 = button(to ? `Be ${to.name} here, and let go of it` : 'Go on, and let go of it', () => { half = ''; act() }, 'secondary', { id: 'persona-let-go' })
        inside.replaceChildren(h('h2', { id: 'persona-title' }, 'You have something half done'), h('p', {}, half, ' ', 'A change here lets go of it.'), h('div', { class: 'persona-ways' }, first || '', let1, stay)); (first || stay).focus()
    }
    const one = p => h('li', { ...(p.id === current ? { class: 'here' } : {}) },
        h(p.id === current ? 'a' : 'button', { class: 'persona-one', 'data-persona-id': p.id, ...(p.id === current ? { 'aria-current': 'true', href: area, onclick: e => { if (new URL(area, location.href).pathname === location.pathname) { e.preventDefault(); shut(box) } } } : { type: 'button', onclick: guard(p, () => go('change', p.id)) }) },          // one's own name leads to one's own area (Dinis, 30 December 2026)
            mark(p.name === NONE ? { ...p, name: '' } : p), h('span', {}, h('b', p.name === NONE ? {} : { translate: 'no' }, p.name), ' ', h('small', {}, p.id === current ? 'You, in this tab' : p.kept), p.who ? h('small', { class: 'persona-who', translate: 'no' }, h('img', { src: '/assets/google/drive.png', alt: 'Google Drive', width: '18', height: '18' }), p.who) : ''), p.id === current ? icon('check') : ''),
        p.alone ? '' : h('button', { type: 'button', class: 'persona-tab', 'aria-label': `Open ${p.name} in a new tab`, title: 'Open in a new tab', onclick: () => go('newTab', p.id) }, icon('tab')))
    const does = (id, draw, words, act) => h('li', {}, h('button', { type: 'button', class: 'persona-do', id, onclick: act }, icon(draw), h('span', {}, words)))
    const sorted = [...personas].sort((a, b) => (b.id === current) - (a.id === current)), list = h('ul', { class: 'persona-list' }), none = h('p', { class: 'persona-note', role: 'status' })
    const fill = (text = '') => { const some = sorted.filter(p => p.name.toLocaleLowerCase().includes(text.trim().toLocaleLowerCase())); list.replaceChildren(...some.map(one)); none.textContent = some.length || !personas.length ? '' : 'None with that name.' }
    fill()
    const inside = h('div', { class: 'persona-in' }, h('h2', { id: 'persona-title' }, personas.length ? 'Who are you in this tab?' : 'No persona in this browser yet'),
        personas.length > MANY && h('label', { class: 'persona-find' }, icon('find'), h('input', { type: 'search', 'aria-label': 'Find a persona', placeholder: 'Find one', autocomplete: 'off', oninput: e => fill(e.target.value) })),
        personas.length ? list : '', none, personas.length > 1 && personas.some(p => !p.alone) && h('p', { class: 'persona-note', id: 'persona-next' }, 'A new tab starts as the persona you used last.'),          // security, point 4 of the plan of #665
        h('ul', { class: 'persona-does' }, does('persona-fresh', 'plus', 'A new persona', guard(null, () => go('fresh'))), does('persona-file', 'open', 'Bring one in from a file', guard(null, () => go('file')))),
        current != null && h('ul', { class: 'persona-does' }, does('persona-look', 'look', 'Colour and look', () => go('look')), h('li', {}, h('a', { class: 'persona-do', id: 'persona-area', href: area }, icon('people'), h('span', {}, 'User area'))),
            ...[['key', '/keys/', 'Your key, and the keyring'], ['people', '/contacts/', 'Your contacts'], ['file', '/sent/', 'What you sent']].map(([draw, href, words]) => h('li', {}, h('a', { class: 'persona-do', href: area.replace(/login\/$/, '') + href.slice(1) }, icon(draw), h('span', {}, words)))),
            does('persona-out', 'leave', 'Sign out of this tab', guard(null, () => go('signOut')))))
    const box = h('dialog', { class: 'persona-box persona-menu', 'aria-labelledby': 'persona-title' }, inside)
    box.addEventListener('keydown', e => {          // the arrows go through the list, as in the menus of a computer; Tab works too
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || e.target.matches('input')) return
        const all = [...box.querySelectorAll('.persona-one, .persona-do, .persona-ways .btn')], at = all.indexOf(e.target.closest('li')?.querySelector('.persona-one, .persona-do') ?? e.target); if (!all.length) return
        e.preventDefault(); all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus()
    })
    const place = () => { const r = anchor.getBoundingClientRect(); box.style.setProperty('--persona-top', `${Math.round(r.bottom + 8)}px`); box.style.setProperty('--persona-right', `${Math.max(12, Math.round(document.documentElement.clientWidth - r.right))}px`) }
    place(); addEventListener('resize', place)
    anchor.focus(); anchor.setAttribute('aria-expanded', 'true'); show(box, () => { removeEventListener('resize', place); anchor.setAttribute('aria-expanded', 'false') }); (box.querySelector('[aria-current]') ?? box.querySelector('.persona-one, .persona-do')).focus()
    return box
}

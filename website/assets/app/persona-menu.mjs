/* persona-menu.mjs: the menu of "You", at the top right of every page (Issues__Send #665, and #1331 as Dinis said yes to it on 1 January 2027). The same lines
 * in the same order, before and after there is a persona: who one is, one's own things, and then the personas. It reads and keeps nothing: the caller gives what there is, and one function for each press.
 *
 *   openMenu({ anchor, personas, current, half, area, back, used, views, on })
 *     anchor      the button that opens it: the menu stands under it on a wide screen, and comes from below on a phone
 *     personas    [{ id, name, look, kept, alone, who }]. who: the Google account that it is kept in, as short as accounts.mjs keeps it (#937). kept: a few words on where it is kept. alone: it ends with its tab, so no other tab can have it
 *     current     the id of the one of this tab, or null
 *     half        what is half done on this page, as one sentence, or ''. Then the menu asks before it changes anything
 *     area        the address of the user area
 *     back        keys or contacts from before are here, and no persona: then the menu begins with it
 *     used        { left, href }: the amount that is left, and its page. None: the line is not there (a closed page, and the page that opens)
 *     views       light, dark and the designs can be chosen on this page
 *     on          { change(id), newTab(id), fresh(), file(), look(), signOut() }. The menu is closed before one of them is called */
import { h, button } from './ui.js'
import { icon } from './icons.mjs'
import { mark, show, shut } from './persona-look.mjs'

const NONE = 'Without a name'          // what the caller says when a persona has no name: words of ours, so they are translated
const MANY = 7          // from here on there is a field to find one
export function openMenu({ anchor, personas, current = null, half = '', area = '/login/', back = false, used = null, views = false, on }) {
    const go = (name, ...a) => { shut(box); on[name](...a) }
    /** Something half done: the first way out loses nothing. */
    const guard = (to, act) => () => {
        if (!half) return act()
        const first = to && !to.alone && button(`Open ${to.name} in a new tab`, () => go('newTab', to.id), '', { id: 'persona-new-tab' }), stay = button('Stay as I am', () => shut(box), first ? 'secondary' : '', { id: 'persona-stay' })
        const let1 = button(to ? `Be ${to.name} here, and let go of it` : 'Go on, and let go of it', () => { half = ''; act() }, 'secondary', { id: 'persona-let-go' })
        inside.replaceChildren(h('h2', {}, 'You have something half done'), h('p', {}, half, ' ', 'A change here lets go of it.'), h('div', { class: 'persona-ways' }, first || '', let1, stay)); (first || stay).focus()
    }
    const root = area.replace(/login\/$/, ''), way = (id, draw, href, words, more = '') => h('li', {}, h('a', { class: 'persona-do', id, href }, icon(draw), h('span', {}, words), more))
    const one = p => h('li', { ...(p.id === current ? { class: 'here' } : {}) },
        h(p.id === current ? 'a' : 'button', { class: 'persona-one', 'data-persona-id': p.id, ...(p.id === current ? { 'aria-current': 'true', href: area, onclick: e => { if (new URL(area, location.href).pathname === location.pathname) { e.preventDefault(); shut(box) } } } : { type: 'button', onclick: guard(p, () => go('change', p.id)) }) },          // one's own name leads to one's own area (Dinis, 30 December 2026)
            mark(p.name === NONE ? { ...p, name: '' } : p), h('span', {}, h('b', p.name === NONE ? {} : { translate: 'no' }, p.name), ' ', h('small', {}, p.id === current ? 'Your page' : p.kept), p.who ? h('small', { class: 'persona-who', translate: 'no' }, h('img', { src: '/assets/google/drive.png', alt: 'Google Drive', width: '18', height: '18' }), p.who) : '')),
        p.alone ? '' : h('button', { type: 'button', class: 'persona-tab', 'aria-label': `Open ${p.name} in a new tab`, title: 'Open in a new tab', onclick: () => go('newTab', p.id) }, icon('tab')))
    const does = (id, draw, words, act) => h('li', {}, h('button', { type: 'button', class: 'persona-do', id, onclick: act }, icon(draw), h('span', {}, words)))
    const mine = personas.find(p => p.id === current), others = personas.filter(p => p !== mine), list = h('ul', { class: 'persona-list' }), none = h('p', { class: 'persona-note', role: 'status' })
    const fill = (text = '') => { const some = others.filter(p => p.name.toLocaleLowerCase().includes(text.trim().toLocaleLowerCase())); list.replaceChildren(...some.map(one)); none.textContent = some.length || !others.length ? '' : 'None with that name.' }
    fill()
    const nobody = () => h('li', { class: 'here' }, h('a', { class: 'persona-one', id: 'persona-none', href: area }, h('span', { class: 'persona-mark none' }, icon('you')), h('span', {}, h('b', {}, others.length ? 'Nobody in this tab' : 'No name yet'), ' ', h('small', {}, 'You need no account to send or to open.'))))
    const first = [
        back && h('div', { class: 'persona-back' }, h('p', {}, 'Welcome back. This browser has keys or contacts from before.'), h('a', { class: 'btn', id: 'persona-go-on', href: area }, 'Go on with them')),
        h('ul', { class: 'persona-me' }, mine ? one(mine) : nobody()),
        h('ul', { class: 'persona-does' }, way('persona-files', 'file', root + 'files/', 'Your files'), way('persona-people', 'people', root + 'contacts/', 'Your contacts'), way('persona-key', 'key', root + 'keys/', 'Your key'),
            used && way('persona-used', 'used', used.href, 'What you used', used.left ? h('small', {}, `Left: ${used.left}`) : ''), does('persona-views', 'look', 'Colours and settings', () => turn(second(), '#persona-first'))),
        h('div', { class: 'persona-does' }, others.length > MANY && h('label', { class: 'persona-find' }, icon('find'), h('input', { type: 'search', 'aria-label': 'Find a persona', placeholder: 'Find one', autocomplete: 'off', oninput: e => fill(e.target.value) })),
            others.length ? list : '', none, personas.length > 1 && personas.some(p => !p.alone) && h('p', { class: 'persona-note', id: 'persona-next' }, 'A new tab starts as the persona you used last.'),          // security, point 4 of the plan of #665
            h('ul', {}, does('persona-fresh', 'plus', 'A new persona', guard(null, () => go('fresh'))), does('persona-file', 'enter', 'Log in, from a file or Google Drive', guard(null, () => go('file'))), mine && does('persona-out', 'leave', 'Sign out of this tab', guard(null, () => go('signOut')))))]
    /** Colours and settings: in the menu itself, so that the first list stays short. A persona has its own look, with light and dark in it. */
    const second = () => {
        const now = document.documentElement.getAttribute('data-theme') === 'night' ? 'night' : 'day', pick = (value, words) => h('button', { type: 'button', 'data-theme-pick': value, 'aria-pressed': String(now === value) }, words)          // theme.js hears the press
        return [h('div', { class: 'persona-top' }, h('button', { type: 'button', class: 'persona-do', id: 'persona-first', onclick: () => turn(first, '#persona-views') }, icon('before'), h('span', {}, 'Colours and settings'))),
            !mine && views && h('div', { class: 'persona-theme', role: 'group', 'aria-label': 'Light or dark' }, pick('day', 'Light'), pick('night', 'Dark')),
            h('ul', { class: 'persona-does' }, mine && does('persona-look', 'look', 'Colour and look', () => go('look')), views && h('li', {}, h('a', { class: 'persona-do', id: 'persona-designs', href: '/designs/', 'data-designs': '', role: 'button', 'aria-haspopup': 'dialog', onclick: () => shut(box) }, icon('card'), h('span', {}, 'All designs'))),          // designs.js hears the press too, and opens them over the page
                way('persona-settings', 'key', root + 'settings/', 'Access key and server'))]
    }
    const turn = (what, to) => { inside.replaceChildren(...what.filter(Boolean)); box.scrollTop = 0; inside.querySelector(to)?.focus() }
    const inside = h('div', { class: 'persona-in' }, ...first)
    const box = h('dialog', { class: 'persona-box persona-menu', 'aria-label': 'You' }, inside)
    box.addEventListener('keydown', e => {          // the arrows go through the list, as in the menus of a computer; Tab works too
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || e.target.matches('input')) return
        const all = [...box.querySelectorAll('.persona-one, .persona-do, .persona-theme button, .persona-ways .btn, .persona-back .btn')], at = all.indexOf(e.target.closest('li')?.querySelector('.persona-one, .persona-do') ?? e.target); if (!all.length) return
        e.preventDefault(); all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus()
    })
    const place = () => { const r = anchor.getBoundingClientRect(); box.style.setProperty('--persona-top', `${Math.round(r.bottom + 8)}px`); box.style.setProperty('--persona-right', `${Math.max(12, Math.round(document.documentElement.clientWidth - r.right))}px`) }
    place(); addEventListener('resize', place)
    anchor.focus(); anchor.setAttribute('aria-expanded', 'true'); show(box, () => { removeEventListener('resize', place); anchor.setAttribute('aria-expanded', 'false') }); box.querySelector('.persona-back .btn, .persona-one').focus()
    return box
}

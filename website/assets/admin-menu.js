/* admin-menu.js: on a phone the menu of Admin is behind one button (Issues__Send #521). With no script it stays open. */
(() => {
    const nav = document.querySelector('.a-nav'), button = nav?.querySelector('.a-menu'); if (!button) return
    const set = open => { nav.classList.toggle('a-shut', !open); button.setAttribute('aria-expanded', String(open)) }
    button.hidden = false; set(false)
    button.addEventListener('click', () => set(nav.classList.contains('a-shut')))
    nav.addEventListener('keydown', e => { if (e.key === 'Escape' && button.offsetParent && !nav.classList.contains('a-shut')) { set(false); button.focus() } })
})()

/* 2.js: design 2. The steps work without it, in CSS alone. This does two things: the answer about a picture is always on
 * the screen, wherever the picture was dropped, and the link that skips to the page keeps the step that is open. */
const picture = document.getElementById('picture')

new MutationObserver(() => { if (picture.firstChild && location.hash !== '#got') location.hash = 'got' }).observe(picture, { childList: true })
addEventListener('hashchange', () => { if (location.hash !== '#got') picture.replaceChildren() })      // the next visit starts with the question

document.querySelector('.d-skip').addEventListener('click', event => {
    const open = document.querySelector('.s:target')
    if (open) { event.preventDefault(); open.focus() }
})

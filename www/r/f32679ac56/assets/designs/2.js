/* designs/2.js, with its comments: website/assets/designs/2.js of github.com/SGit-AI/SGit-AI__Website__Send */
const picture = document.getElementById('picture')

new MutationObserver(() => { if (picture.firstChild && location.hash !== '#got') location.hash = 'got' }).observe(picture, { childList: true })
addEventListener('hashchange', () => { if (location.hash !== '#got') picture.replaceChildren() })      // the next visit starts with the question

document.querySelector('.d-skip').addEventListener('click', event => {
    const open = document.querySelector('.s:target')
    if (open) { event.preventDefault(); open.focus() }
})

/* tools/start.mjs, with its comments: website/assets/tools/start.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const box = document.querySelector('[data-tool]')
const instead = (title, text) => { const h = document.createElement('h2'), p = document.createElement('p'); h.textContent = title; p.textContent = text; p.className = 't-msg'; box.replaceChildren(h, p); box.hidden = false }

if (window.top !== window.self) instead('Open this page on its own', 'This page is shown inside another page, so it does not work here. Open it in its own tab.')
else import(`./${box.dataset.tool}.mjs`).then(() => { box.hidden = false })
    .catch(() => instead('This page did not load', 'A part of its code did not arrive. Nothing was made, and nothing was sent. Load the page again.'))

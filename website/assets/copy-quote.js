/* copy-quote.js: a button under each text that a person gives to somebody else, on /use/with-your-agent/ (Issues__Send #713). It asks for nothing, and keeps nothing. */
/** What each button copies, for each part of the page in its order: four buttons with one name say nothing to somebody who only hears them (Issues__Send #764). */
const left = { 'to-you': ['Copy the password request'], 'to-read': ['Copy the picture question'], letters: ['Copy the key request', 'Copy the reply request'] }
let part = ''
for (const from of document.querySelectorAll('main h2, main blockquote')) {
    if (from.matches('h2')) { part = from.id; continue }
    const row = document.createElement('p'), button = document.createElement('button'), says = document.createElement('span'); row.className = 'row-actions'; button.type = 'button'; button.className = 'btn secondary'; button.textContent = left[part]?.shift() ?? 'Copy the words'; says.setAttribute('role', 'status'); says.className = 'muted'
    button.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(from.innerText.trim()); says.textContent = 'Copied' } catch { getSelection().selectAllChildren(from); says.textContent = 'Your browser did not let us copy. The text is selected: copy it from there.' }
    })
    row.append(button, ' ', says); from.after(row)
}

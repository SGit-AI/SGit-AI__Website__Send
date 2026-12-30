/* copy-quote.js, with its comments: website/assets/copy-quote.js of github.com/SGit-AI/SGit-AI__Website__Send */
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

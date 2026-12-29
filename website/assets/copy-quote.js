/* copy-quote.js: a button under each text that a person gives to somebody else, on /use/with-your-agent/ (Issues__Send #713). It asks for nothing, and keeps nothing. */
for (const from of document.querySelectorAll('main blockquote')) {
    const row = document.createElement('p'), button = document.createElement('button'), says = document.createElement('span'); row.className = 'row-actions'; button.type = 'button'; button.className = 'btn secondary'; button.textContent = 'Copy the words'; says.setAttribute('role', 'status'); says.className = 'muted'
    button.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(from.innerText.trim()); says.textContent = 'Copied' } catch { getSelection().selectAllChildren(from); says.textContent = 'Your browser did not let us copy. The text is selected: copy it from there.' }
    })
    row.append(button, ' ', says); from.after(row)
}

/* copy-prompt.js: one button on /admin/join/. It copies the raw markdown that is on the page already, and asks for nothing. */
const raw = document.getElementById('prompt-raw'), says = document.getElementById('copy-says')
document.getElementById('copy-prompt').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(raw.textContent); says.textContent = 'Copied. Paste it into the new session.' }
    catch (e) {
        raw.closest('details').open = true; getSelection().selectAllChildren(raw); raw.focus()
        says.textContent = 'Your browser did not let us copy. The text is selected below: copy it from there.'
    }
})

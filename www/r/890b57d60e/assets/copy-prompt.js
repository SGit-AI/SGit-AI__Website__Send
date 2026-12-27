/* copy-prompt.js, with its comments: website/assets/copy-prompt.js of github.com/SGit-AI/SGit-AI__Website__Send */
const raw = document.getElementById('prompt-raw'), says = document.getElementById('copy-says')
document.getElementById('copy-prompt').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(raw.textContent); says.textContent = 'Copied. Paste it into the new session.' }
    catch (e) {
        raw.closest('details').open = true; getSelection().selectAllChildren(raw); raw.focus()
        says.textContent = 'Your browser did not let us copy. The text is selected below: copy it from there.'
    }
})

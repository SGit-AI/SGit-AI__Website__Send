/* copy-text.js, with its comments: website/assets/copy-text.js of github.com/SGit-AI/SGit-AI__Website__Send */
const says = document.getElementById('copy-says')
for (const button of document.querySelectorAll('[data-copy]')) button.addEventListener('click', async () => {
    const from = document.getElementById(button.dataset.copy), was = button.textContent
    try {
        await navigator.clipboard.writeText(from.textContent)
        says.textContent = `Copied: ${from.getAttribute('aria-label')}.`; button.textContent = 'Copied'
        setTimeout(() => { button.textContent = was }, 1400)
    } catch (e) {
        const box = from.closest('details'); if (box) box.open = true
        getSelection().selectAllChildren(from); from.focus()
        says.textContent = 'Your browser did not let us copy. The text is selected: copy it from there.'
    }
})

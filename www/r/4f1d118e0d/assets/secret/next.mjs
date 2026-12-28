/* secret/next.mjs, with its comments: website/assets/secret/next.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
for (const id of ['next-made', 'next-opened']) document.getElementById(id)?.addEventListener('click', e => {
    try { sessionStorage.setItem('send.secret.done', e.currentTarget.dataset.done) } catch { }
    location.href = '/secret/done/'
})

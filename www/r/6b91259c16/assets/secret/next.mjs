// next.mjs (#206): these pages send nothing; the button leaves one word, made or opened, for /secret/done/ to count once. Nothing of the secret
for (const id of ['next-made', 'next-opened']) document.getElementById(id)?.addEventListener('click', e => {
    try { sessionStorage.setItem('send.secret.done', e.currentTarget.dataset.done) } catch { }
    location.href = '/secret/done/'
})

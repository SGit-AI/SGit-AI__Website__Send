/* next.mjs: the last links of /secret/. This page sends nothing and can send nothing; it leaves one word in this tab,
 * "made" or "opened", for /secret/done/, which counts it once and deletes it (Issues__Send #206). Nothing about the
 * secret goes in the word or the address. Its own module, so that it does not wait for the API to load. */
for (const id of ['next-made', 'next-opened']) document.getElementById(id)?.addEventListener('click', e => {
    try { sessionStorage.setItem('send.secret.done', e.currentTarget.dataset.done) } catch { }
})

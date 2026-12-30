/* app/letter-case.js, with its comments: website/assets/app/letter-case.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { loadApi } from './api.js'

const box = document.getElementById('letter-case'), start = document.getElementById('letter-start')
loadApi().catch(() => {})          // it comes at once, and a press before it is here waits for it: no press is lost (Issues__Send #534)
start.addEventListener('click', async () => {
    start.disabled = true; start.classList.add('going')
    const send = await loadApi().catch(() => null); if (!send) { start.disabled = false; start.classList.remove('going'); return }          // api.js said why
    try { await (await import('./swap.js')).showCard({ send, box }) } catch (e) { start.disabled = false; box.append(Object.assign(document.createElement('p'), { className: 'sg-warn', textContent: e.message })) }
    start.classList.remove('going')
})

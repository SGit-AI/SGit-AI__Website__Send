/* app/letter-case.js, with its comments: website/assets/app/letter-case.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { loadApi } from './api.js'

const box = document.getElementById('letter-case'), start = document.getElementById('letter-start'), send = await loadApi()
start.addEventListener('click', async () => {
    start.disabled = true
    try { await (await import('./swap.js')).showCard({ send, box }) } catch (e) { start.disabled = false; box.append(Object.assign(document.createElement('p'), { className: 'sg-warn', textContent: e.message })) }
})

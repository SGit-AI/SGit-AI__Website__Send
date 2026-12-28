/* letter-case.js: the box of /use-cases/write-to-each-other/ (Issues__Send #576 P1). "Make my card" opens the swap of the home page (swap.js) in place:
 * the name first, then the card to send. Letters are written from there and from the contacts; nothing is sent anywhere. */
import { loadApi } from './api.js'

const box = document.getElementById('letter-case'), start = document.getElementById('letter-start')
loadApi().catch(() => {})          // it comes at once, and a press before it is here waits for it: no press is lost (Issues__Send #534)
start.addEventListener('click', async () => {
    start.disabled = true; start.classList.add('going')
    const send = await loadApi().catch(() => null); if (!send) { start.disabled = false; start.classList.remove('going'); return }          // api.js said why
    try { await (await import('./swap.js')).showCard({ send, box }) } catch (e) { start.disabled = false; box.append(Object.assign(document.createElement('p'), { className: 'sg-warn', textContent: e.message })) }
    start.classList.remove('going')
})

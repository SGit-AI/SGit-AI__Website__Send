/* app/letter-case.js, with its comments: website/assets/app/letter-case.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { loadApi } from './api.js'
import { leaveNote } from '../secret/pass-on.mjs'

const box = document.getElementById('letter-case'), start = document.getElementById('letter-start'), write = document.getElementById('letter-new')
const writing = async () => { write.disabled = true; try { (await import('./letter-open.mjs')).writeOpenLetter(box) } catch { write.disabled = false } }
write.addEventListener('click', writing)
if ((() => { try { const back = sessionStorage.getItem('send.sgit.ai.letter-back'); sessionStorage.removeItem('send.sgit.ai.letter-back'); return !!back || !!sessionStorage.getItem('send.sgit.ai.letter-draft') } catch { return false } })()) writing()
loadApi().catch(() => {})
start.addEventListener('click', async () => {
    start.disabled = true; start.classList.add('going')
    const send = await loadApi().catch(() => null); if (!send) { start.disabled = false; start.classList.remove('going'); return }
    const sendTo = text => { if (leaveNote(text, 'to')) location.href = `${/^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''}/send/` }          // in the language of this page, as in contacts.js
    const given = async file => {
        const found = await (await import('./picture.js')).look(file); if (found.kind === 'letter') return { letter: found.letter }; if (found.kind !== 'card' && found.kind !== 'answer') return false
        await (await import('./swap.js'))[found.kind === 'card' ? 'cardGiven' : 'answerGiven']({ send, bytes: found.card, place: box, sendTo }); return true
    }
    document.addEventListener('paste', e => {
        const choose = box.querySelector('#swap-answer-file'), files = [...e.clipboardData?.files ?? []]; if (!choose || !files.length) return
        e.preventDefault(); const all = new DataTransfer(); for (const x of files) all.items.add(x); choose.files = all.files; choose.dispatchEvent(new Event('change'))
    })
    try { await (await import('./swap.js')).showCard({ send, box, given }) } catch (e) { start.disabled = false; box.append(Object.assign(document.createElement('p'), { className: 'sg-warn', textContent: e.message })) }
    start.classList.remove('going')
})

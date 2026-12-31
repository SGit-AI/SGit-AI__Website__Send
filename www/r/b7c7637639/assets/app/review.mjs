/* app/review.mjs, with its comments: website/assets/app/review.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const KEY = 'send.sgit.ai.review', LOOK = 'send.sgit.ai.messages-look', STEP = /^[a-z][a-z0-9-]{0,30}\/[1-9]\d?$/
const SAID = { fine: 'Good as it is', said: 'You said something' }
const read = key => { try { return JSON.parse(localStorage.getItem(key)) ?? {} } catch { return {} } }, write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* the step opens all the same */ } }
const talks = (() => { try { return window.top === window && !!localStorage.getItem('send.sgit.ai.feedback-on') } catch { return false } })()
document.getElementById('r-without').hidden = talks
function draw() {
    const { said, begun } = read(KEY), has = (o, step) => !!o && typeof o === 'object' && Object.hasOwn(o, step)
    for (const card of document.querySelectorAll('.r-card')) {
        const steps = [...card.querySelectorAll('li a')], go = card.querySelector('.r-go a'), draft = steps.find(a => has(begun, a.dataset.step) && begun[a.dataset.step] === true)
        const done = a => has(said, a.dataset.step) && Object.hasOwn(SAID, said[a.dataset.step]) ? SAID[said[a.dataset.step]] : '', next = steps.find(a => !done(a)), to = draft ?? next ?? steps[0]
        for (const a of steps) a.querySelector('.r-said').textContent = has(begun, a.dataset.step) && begun[a.dataset.step] === true ? 'Begun, not sent' : done(a)
        go.href = to.getAttribute('href'); go.dataset.step = to.dataset.step; go.textContent = draft ? 'Finish what you began' : !next ? 'Walk it again' : steps.some(done) ? 'Go on' : 'Start'
    }
}
document.addEventListener('click', e => {
    const a = e.target.closest('a[data-step]'); if (!a || !talks || !STEP.test(a.dataset.step)) return
    write(KEY, { ...read(KEY), step: a.dataset.step, at: Date.now() }); write(LOOK, { ...read(LOOK), open: true })
    if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.button)) try { sessionStorage.setItem('send.sgit.ai.review-tab', String(Date.now())) } catch { /* the next step opens a new tab */ }
})
addEventListener('storage', draw); addEventListener('pageshow', draw); draw()

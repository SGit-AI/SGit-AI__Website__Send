/* review.mjs: /admin/review/ (Issues__Send #1045). A press on a step goes to its real page, and tells Messages which step it is: the id of the workflow and the number, as "password/2",
 * and never a word of this page or of an address. Messages, which stands beside the page or in its own window, reads it there and knows the rest from review.json.
 * Kept in this browser: { step, at, said: { step: 'fine' or 'said' } }. Messages writes `said`, and what was said stays in Messages alone. */
export const KEY = 'send.sgit.ai.review', LOOK = 'send.sgit.ai.messages-look', STEP = /^[a-z][a-z0-9-]{0,30}\/[1-9]\d?$/
const SAID = { fine: 'Good as it is', said: 'You said something' }
const read = key => { try { return JSON.parse(localStorage.getItem(key)) ?? {} } catch { return {} } }, write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* the step opens all the same */ } }
const talks = (() => { try { return window.top === window && !!localStorage.getItem('send.sgit.ai.feedback-on') } catch { return false } })()
document.getElementById('r-without').hidden = talks
function draw() {
    const { said = {} } = read(KEY)
    for (const card of document.querySelectorAll('.r-card')) {
        const steps = [...card.querySelectorAll('li a')], go = card.querySelector('.r-go a'); let next = null
        for (const a of steps) { const how = Object.hasOwn(SAID, said?.[a.dataset.step]) ? SAID[said[a.dataset.step]] : ''; a.querySelector('.r-said').textContent = how; if (!how) next ??= a }
        const to = next ?? steps[0]; go.href = to.getAttribute('href'); go.dataset.step = to.dataset.step; go.textContent = !next ? 'Walk it again' : next === steps[0] ? 'Start' : 'Go on'
    }
}
document.addEventListener('click', e => {
    const a = e.target.closest('a[data-step]'); if (!a || !talks || !STEP.test(a.dataset.step)) return
    write(KEY, { ...read(KEY), step: a.dataset.step, at: Date.now() }); write(LOOK, { ...read(LOOK), open: true })          // the panel stands open on the page of the step
})
addEventListener('storage', draw); addEventListener('pageshow', draw); draw()

/* review.mjs: /admin/review/ (Issues__Send #1045). A press on a step goes to its real page, and tells Messages which step it is: the id of the workflow and the number, as "password/2",
 * and never a word of this page or of an address. Messages, which stands beside the page or in its own window, reads it there and knows the rest from review.json.
 * Kept in this browser: { step, at, said: { step: 'fine' or 'said' }, begun: { step: true } }. Messages writes `said` and `begun`, and the words themselves stay in Messages alone.
 * The large button leads to the first step where something was begun and not sent; then to the first one that nobody touched (the rule is by cg-2.send.conductor@dinis, #1044). */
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
    write(KEY, { ...read(KEY), step: a.dataset.step, at: Date.now() }); write(LOOK, { ...read(LOOK), open: true })          // the panel stands open on the page of the step
    if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.button)) try { sessionStorage.setItem('send.sgit.ai.review-tab', String(Date.now())) } catch { /* the next step opens a new tab */ }          // this tab is the one of the review: feedback/step-tab.mjs
})
addEventListener('storage', draw); addEventListener('pageshow', draw); draw()

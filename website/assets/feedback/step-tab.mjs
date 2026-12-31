/* step-tab.mjs: a review in one tab (Issues__Send #1045). Messages in a window of its own cannot lead the page beside it: that window knows nothing of the tab that opened it, on purpose, or it would begin with a
 * copy of its persona. So each step opened one more tab. Now the tab of the review goes to the next step by itself: Messages asks on a channel of this origin, the tab says that it is there, and gets the id of a
 * step, never an address: the page comes from our own list. A tab where somebody has begun something stays as it is, and a new one opens (cl-1.send.design). No word of a page or of a message goes over the channel.
 * Which tab it is stands in its own sessionStorage, for an hour, and until the review ends. button.mjs loads this only while a review is on. */
import * as R from './review.mjs'
export const MARK = 'send.sgit.ai.review-tab', CHANNEL = 'send.sgit.ai.review'
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''), flow = s => s.step.split('/')[0]

// ---------- in the tab ----------
export function stay() {
    const me = newId(), line = new BroadcastChannel(CHANNEL); let touched = false, asked = null
    const mark = () => { try { sessionStorage.setItem(MARK, String(Date.now())) } catch { /* a new tab opens, as before */ } }, forget = () => { try { sessionStorage.removeItem(MARK) } catch { /* nothing was kept */ } }
    const mine = () => { try { return Number(sessionStorage.getItem(MARK)) > Date.now() - R.HOUR } catch { return false } }
    for (const what of ['input', 'change', 'drop', 'paste']) addEventListener(what, () => { touched = true }, { capture: true, passive: true })
    /** Begun, on the careful side: anything typed, chosen, dropped or pasted since this listens, which is soon after the page loads, a file that is there, a field with the cursor in it that holds something else than
     *  the page put there, or a page that asks before it is left. Our pages fill fields by themselves, so a changed field alone says nothing. */
    const begun = () => { const e = new Event('beforeunload', { cancelable: true }), at = document.activeElement; dispatchEvent(e); return touched || e.defaultPrevented || typeof at?.defaultValue === 'string' && at.value !== at.defaultValue || [...document.querySelectorAll('input[type=file]')].some(f => f.files.length > 0) }
    /** A step on the page that is open here loads nothing, so what is begun does not matter then. */
    const stays = id => { const s = R.stepOf(id); return !s || R.pathOf(s) !== location.pathname && begun() }
    /** Only on a page of the review that is on: somebody who went elsewhere in this tab is left there. */
    const here = () => { const s = R.now(); if (!s) forget(); return !!s && mine() && R.all(flow(s)).some(x => R.pathOf(x) === location.pathname) }
    line.onmessage = ({ data }) => {
        if (data?.yours === me) mark()
        else if (typeof data?.ask === 'string' && here()) { asked = data.ask; line.postMessage({ here: asked, id: me, begun: stays(data.step) }) }
        else if (data?.go && data.go === asked && data.id === me) {
            const s = R.stepOf(data.step), on = R.now(); asked = null; if (!s || !on || flow(s) !== flow(on) || !here() || stays(s.step)) return          // the step that is kept can come to this tab a moment after the message: any step of the same review is good
            mark(); line.postMessage({ goes: data.go }); if (R.pathOf(s) !== location.pathname) location.assign(s.page)
        }
    }
    addEventListener('storage', () => { if (!R.now()) forget() })
    const s = R.now(); if (s && !mine() && R.pathOf(s) === location.pathname) line.postMessage({ ready: me, path: location.pathname })          // a window that has just opened this page says that it is the one
}

// ---------- in the window of Messages ----------
/** Leads the tab of the review to this step. 'goes', or 'begun' where it was left alone, or null where no tab says that it is there: one that sleeps, on a phone, or in another review. */
export function lead(s, wait = 400) {
    return new Promise(done => {
        const ask = newId(), line = new BroadcastChannel(CHANNEL); let left = null, told = false; const end = how => { clearTimeout(late); line.close(); done(how) }, late = setTimeout(() => end(left), wait)
        line.onmessage = ({ data }) => { if (data?.goes === ask) end('goes'); else if (data?.here === ask && data.begun !== false) left = 'begun'; else if (data?.here === ask && !told) { told = true; line.postMessage({ go: ask, id: data.id, step: s.step }) } }
        line.postMessage({ ask, step: s.step })
    })
}
/** The next tab that opens on this path is the one of the review. */
export function expect(path) {
    const line = new BroadcastChannel(CHANNEL); line.onmessage = ({ data }) => { if (typeof data?.ready !== 'string' || data.path !== path) return; line.postMessage({ yours: data.ready }); line.close() }; setTimeout(() => line.close(), 20_000)
}

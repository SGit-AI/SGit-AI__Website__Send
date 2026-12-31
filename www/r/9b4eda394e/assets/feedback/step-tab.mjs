/* feedback/step-tab.mjs, with its comments: website/assets/feedback/step-tab.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import * as R from './review.mjs'
export const MARK = 'send.sgit.ai.review-tab', CHANNEL = 'send.sgit.ai.review'
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''), flow = s => s.step.split('/')[0]

export function stay() {
    const me = newId(), line = new BroadcastChannel(CHANNEL); let touched = false, asked = null
    const mark = () => { try { sessionStorage.setItem(MARK, String(Date.now())) } catch { /* a new tab opens, as before */ } }, forget = () => { try { sessionStorage.removeItem(MARK) } catch { /* nothing was kept */ } }
    const mine = () => { try { return Number(sessionStorage.getItem(MARK)) > Date.now() - R.HOUR } catch { return false } }
    for (const what of ['input', 'change', 'drop', 'paste']) addEventListener(what, () => { touched = true }, { capture: true, passive: true })
    const begun = () => { const e = new Event('beforeunload', { cancelable: true }), at = document.activeElement; dispatchEvent(e); return touched || e.defaultPrevented || typeof at?.defaultValue === 'string' && at.value !== at.defaultValue || [...document.querySelectorAll('input[type=file]')].some(f => f.files.length > 0) }
    const stays = id => { const s = R.stepOf(id); return !s || R.pathOf(s) !== location.pathname && begun() }
    const here = () => { const s = R.now(); if (!s) forget(); return !!s && mine() && R.all(flow(s)).some(x => R.pathOf(x) === location.pathname) }
    line.onmessage = ({ data }) => {
        if (data?.yours === me) mark()
        else if (typeof data?.ask === 'string' && here()) { asked = data.ask; line.postMessage({ here: asked, id: me, begun: stays(data.step) }) }
        else if (data?.go && data.go === asked && data.id === me) {
            const s = R.stepOf(data.step), on = R.now(); asked = null; if (!s || !on || flow(s) !== flow(on) || !here() || stays(s.step)) return
            mark(); line.postMessage({ goes: data.go }); if (R.pathOf(s) !== location.pathname) location.assign(s.page)
        }
    }
    addEventListener('storage', () => { if (!R.now()) forget() })
    const s = R.now(); if (s && !mine() && R.pathOf(s) === location.pathname) line.postMessage({ ready: me, path: location.pathname })
}

export function lead(s, wait = 400) {
    return new Promise(done => {
        const ask = newId(), line = new BroadcastChannel(CHANNEL); let left = null, told = false; const end = how => { clearTimeout(late); line.close(); done(how) }, late = setTimeout(() => end(left), wait)
        line.onmessage = ({ data }) => { if (data?.goes === ask) end('goes'); else if (data?.here === ask && data.begun !== false) left = 'begun'; else if (data?.here === ask && !told) { told = true; line.postMessage({ go: ask, id: data.id, step: s.step }) } }
        line.postMessage({ ask, step: s.step })
    })
}
export function expect(path) {
    const line = new BroadcastChannel(CHANNEL); line.onmessage = ({ data }) => { if (typeof data?.ready !== 'string' || data.path !== path) return; line.postMessage({ yours: data.ready }); line.close() }; setTimeout(() => line.close(), 20_000)
}

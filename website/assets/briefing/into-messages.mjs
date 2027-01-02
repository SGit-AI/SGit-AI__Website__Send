/* into-messages.mjs: "Put them into Messages" below a debrief (Issues__Send #848; read by cl-1.security.semgrep, 31 December 2026). The answers come out of the frame as checked text (reply.mjs)
 * and go into the box of Messages beside the page, by the event of feedback/button.mjs. The person reads them there and presses Send: nothing goes by itself.
 * For whom and the title are ours, never the frame's or the picture's. That one of ours signed the picture is said by the frame alone, so it decides about the button and about nothing else here. */
import { loadApi, accountNow } from '../app/api.js'
import { h } from '../app/ui.js'
const TO = 'cl-1.send.design', TITLE = 'A debrief'
/** place: the box with the frame. Gives { onWords } for inFrame(), or {} where this persona has no Messages, this page may not show it, or the browser does not say whether somebody just pressed. */
export async function way(place) {
    const rule = document.querySelector('meta[http-equiv="Content-Security-Policy"]:not([content^="worker-src"])')?.content
    if (window.top !== window || !navigator.userActivation || rule && !/frame-src[^;]*\/feedback\/(?=[\s;]|$)/.test(rule) || !localStorage.getItem('send.sgit.ai.feedback-on')) return {}
    await loadApi(); if (!accountNow()?.storage.getItem('send.sgit.ai.feedback')) return {}
    let last = '', when = -Infinity
    return { async onWords(words) {
        if (!navigator.userActivation.isActive || performance.now() - when < 1000) return; when = performance.now()          // only after a press, and once a second
        const text = words === last ? '' : words          // the same words a second time: Messages opens, and its box stays as it is
        await import('/assets/feedback/button.mjs').catch(() => {}); place.querySelector('.into-messages')?.remove()
        if (document.dispatchEvent(new CustomEvent('messages-about', { cancelable: true, detail: { to: TO, title: TITLE, text } }))) place.append(h('p', { class: 'into-messages progress error', role: 'status' }, 'Messages did not open. Copy your answers instead.')); else last = words
    } }
}

/* briefing/into-messages.mjs, with its comments: website/assets/briefing/into-messages.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { loadApi, accountNow } from '../app/api.js'
import { h } from '../app/ui.js'
const TO = 'cl-1.send.design', TITLE = 'A debrief'
export async function way(place) {
    const rule = document.querySelector('meta[http-equiv="Content-Security-Policy"]:not([content^="worker-src"])')?.content
    if (window.top !== window || !navigator.userActivation || rule && !/frame-src[^;]*\/feedback\/(?=[\s;]|$)/.test(rule) || !localStorage.getItem('send.sgit.ai.feedback-on')) return {}
    await loadApi(); if (!accountNow()?.storage.getItem('send.sgit.ai.feedback')) return {}
    let last = '', when = -Infinity
    return { async onWords(words) {
        if (!navigator.userActivation.isActive || performance.now() - when < 1000) return; when = performance.now()
        const text = words === last ? '' : words
        await import('/r/c50a717e0b/assets/feedback/button.mjs').catch(() => {}); place.querySelector('.into-messages')?.remove()
        if (document.dispatchEvent(new CustomEvent('messages-about', { cancelable: true, detail: { to: TO, title: TITLE, text } }))) place.append(h('p', { class: 'into-messages progress error', role: 'status' }, 'Messages did not open. Copy your answers instead.')); else last = words
    } }
}

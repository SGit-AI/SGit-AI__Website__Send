/* to-messages.js: "Send it to <name> in Messages" in the box that sends (Issues__Send #963), loaded by send.js only when a person is chosen
 * for a secret and this persona has Messages. Messages itself sends the picture: this page hands it to the frame on a real press, and never
 * holds the lane, its token or a key that signs (security, cl-1.send.design). */
import { accountNow } from './api.js'

/** d: what send.js lends it: $, h, bytesLabel, el, who, what, wake, out, and live() and busy() as they are now. */
export function start({ $, h, bytesLabel, el, who, what, wake, out, live, busy, made }) {
    /** #963: "Send it to <name> in Messages", first and filled, only for a picture for one of our agents that Messages can reach (feedback/reachable.mjs,
     *  by the whole fingerprint of the key), where this persona has Messages set up and this page may open its frame. The picture goes as it is,
     *  never made smaller: above the limit of a message there is no button, and the page says so. Messages itself sends it (security, design). */
    let messagesFor = null, messagesAsk = 0, carrying = false, messagesMade = ''          // made: this secret for this agent is a message in Messages now; its button comes back when the words or the person change (cl-1.send.design)
    const messagesKey = agent => `${agent.fingerprint}\n${$('#secret-text')?.value ?? ''}`
    /** The line under the buttons in sight, never below "More choices" (cl-1.send.design). */
    function messagesSay(head, rest = '') { const says = $('#live-messages-says'), row = $('#live-messages').closest('.row-actions'); if (says.previousElementSibling !== row) row.after(says); says.replaceChildren(...head ? [h('strong', {}, head), rest ? ' ' : ''] : [], rest); says.classList.toggle('hidden', !head && !rest) }
    const shares = () => $('#go-row').dataset.share === 'yes'          // where the device can share, Share is the large button (#1324)
    async function messagesWay() {
        const ask = ++messagesAsk, b = $('#live-messages'), person = what() === 'secret' && who.now().person
        const off = (line = null) => { if (ask !== messagesAsk) return; messagesFor = null; b.classList.add('hidden'); el.go.classList.toggle('secondary', shares()); $('#live-share').classList.remove('secondary'); if (!carrying && line !== null) messagesSay('', line) }
        if (!person?.to) return off('')
        const rule = document.querySelector('meta[http-equiv="Content-Security-Policy"]:not([content^="worker-src"])')?.content, frame = !rule || /frame-src[^;]*\/feedback\/(?=[\s;]|$)/.test(rule)          // as button.mjs: a page with no frame of /feedback/ has no such button
        let on = false; try { on = frame && !!accountNow()?.storage.getItem('send.sgit.ai.feedback') } catch { /* no persona */ }
        if (!on) return off('')
        const [{ reachable, wholeOf }, { LIMITS }] = await Promise.all([import('../feedback/reachable.mjs'), import('../feedback/envelope.mjs')]), agent = reachable(await wholeOf(person.to))
        if (ask !== messagesAsk) return
        if (!agent) return off('')
        if (messagesMade && messagesMade === messagesKey(agent)) return off()          // made already: "Send again" is in Messages, and the line under the buttons stays
        if (messagesMade) { messagesMade = ''; messagesSay('', '') }
        const file = live()?.now()?.file; if (file && file.size > LIMITS.image) return off(`The picture is ${bytesLabel(file.size)}, more than a message in Messages takes (${bytesLabel(LIMITS.image)}). Copy it or save it instead.`)
        messagesFor = agent; b.textContent = `Send it to ${agent.name} in Messages`; b.classList.remove('hidden'); el.go.classList.add('secondary'); $('#live-share').classList.add('secondary')
    }
    $('#live-messages').addEventListener('click', async e => {
        if (!e.isTrusted || carrying || !messagesFor || busy()) return          // only from a real press, and one press makes one message (security)
        const agent = messagesFor, b = e.currentTarget, tell = (line, head = '') => messagesSay(head, line)
        carrying = true; b.disabled = true
        try {
            const file = await made(),          // the same picture that Save gives, with the sender's key card when the tick says so (cl-1.send.dev-ops)
                 bytes = new Uint8Array(await file.arrayBuffer()), { LIMITS } = await import('../feedback/envelope.mjs')
            if (bytes.length > LIMITS.image) return tell(`The picture is ${bytesLabel(bytes.length)}, more than a message in Messages takes (${bytesLabel(LIMITS.image)}). Copy it or save it instead.`)
            await import('/assets/feedback/button.mjs').catch(() => {})
            const back = new Promise(ok => { document.addEventListener('messages-to-agent', ev => ok(ev.detail), { once: true }); setTimeout(() => ok({ state: 'failed' }), 120e3) })          // a frame that refused it says nothing
            if (document.dispatchEvent(new CustomEvent('messages-about', { cancelable: true, detail: { agent: agent.fingerprint, picture: { type: 'image/png', bytes }, trusted: true } }))) return tell('It was not sent. The picture is still here: copy it, or try again.')          // nothing took it: no Messages on this page
            tell('Sending it in Messages…')
            const got = await back
            if (got.state === 'server') { out(); messagesMade = messagesKey(agent); tell(`It is for ${agent.name} alone. cl-1.send.design passes it on, and cannot open it. When there is an answer, it comes in Messages.`, 'Sent in Messages.') }          // counted once it is there, never for a failure (cl-1.send.design)
            else if (got.state === 'failed') { messagesMade = messagesKey(agent); tell('It was not sent. Press "Send again" in Messages, or copy the picture.') }          // the message stands in Messages: one way to try again, not two
            else tell('It was not sent. The picture is still here: copy it, or try again.')
        } catch { tell('It was not sent. The picture is still here: copy it, or try again.') } finally { carrying = false; b.disabled = false; messagesWay().catch(() => {}) }
    })
    el.secret.addEventListener('input', () => { if (messagesMade) messagesWay().catch(() => {}) })          // other words: the button comes back
    return { way: messagesWay }
}

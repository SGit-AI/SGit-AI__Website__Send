/* app/to-messages.js, with its comments: website/assets/app/to-messages.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { accountNow } from './api.js'

export function start({ $, h, bytesLabel, el, who, what, wake, out, live, busy, made }) {
    let messagesFor = null, messagesAsk = 0, carrying = false, messagesMade = ''          // made: this secret for this agent is a message in Messages now; its button comes back when the words or the person change (cl-1.send.design)
    const messagesKey = agent => `${agent.fingerprint}\n${$('#secret-text')?.value ?? ''}`
    function messagesSay(head, rest = '') { const says = $('#live-messages-says'), row = $('#live-messages').closest('p'); if (says.previousElementSibling !== row) row.after(says); says.replaceChildren(...head ? [h('strong', {}, head), rest ? ' ' : ''] : [], rest); says.classList.toggle('hidden', !head && !rest) }
    async function messagesWay() {
        const ask = ++messagesAsk, b = $('#live-messages'), person = what() === 'secret' && who.now().person
        const off = (line = null) => { if (ask !== messagesAsk) return; messagesFor = null; b.classList.add('hidden'); el.go.classList.remove('secondary'); if (!carrying && line !== null) messagesSay('', line) }
        if (!person?.to) return off('')
        const rule = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content, frame = !rule || /frame-src[^;]*\/feedback\/(?=[\s;]|$)/.test(rule)          // as button.mjs: a page with no frame of /feedback/ has no such button
        let on = false; try { on = frame && !!accountNow()?.storage.getItem('send.sgit.ai.feedback') } catch { /* no persona */ }
        if (!on) return off('')
        const [{ reachable, wholeOf }, { LIMITS }] = await Promise.all([import('../feedback/reachable.mjs'), import('../feedback/envelope.mjs')]), agent = reachable(await wholeOf(person.to))
        if (ask !== messagesAsk) return
        if (!agent) return off('')
        if (messagesMade && messagesMade === messagesKey(agent)) return off()          // made already: "Send again" is in Messages, and the line under the buttons stays
        if (messagesMade) { messagesMade = ''; messagesSay('', '') }
        const file = live()?.now()?.file; if (file && file.size > LIMITS.image) return off(`The picture is ${bytesLabel(file.size)}, more than a message in Messages takes (${bytesLabel(LIMITS.image)}). Copy it or save it instead.`)
        messagesFor = agent; b.textContent = `Send it to ${agent.name} in Messages`; b.classList.remove('hidden'); el.go.classList.add('secondary')
    }
    $('#live-messages').addEventListener('click', async e => {
        if (!e.isTrusted || carrying || !messagesFor || busy()) return          // only from a real press, and one press makes one message (security)
        const agent = messagesFor, b = e.currentTarget, tell = (line, head = '') => messagesSay(head, line)
        carrying = true; b.disabled = true
        try {
            const file = await made(),          // the same picture that Save gives, with the sender's key card when the tick says so (cl-1.send.dev-ops)
                 bytes = new Uint8Array(await file.arrayBuffer()), { LIMITS } = await import('../feedback/envelope.mjs')
            if (bytes.length > LIMITS.image) return tell(`The picture is ${bytesLabel(bytes.length)}, more than a message in Messages takes (${bytesLabel(LIMITS.image)}). Copy it or save it instead.`)
<<<<<<<< HEAD:www/r/6b3e17a656/assets/app/to-messages.js
            await import('/r/6b3e17a656/assets/feedback/button.mjs').catch(() => {})
========
            await import('/r/1ac65c6b9e/assets/feedback/button.mjs').catch(() => {})
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/app/to-messages.js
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

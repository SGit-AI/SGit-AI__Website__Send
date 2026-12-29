/* asks.mjs: a debrief in the conversation, and several questions with one button for all the answers (Issues__Send #857). Every word that came with the answer is shown as text. */
import { h, button, saveAs, bytesLabel } from '../app/ui.js'

/** The debrief before it is opened: its picture, what it is, and the original to keep. look: the small picture as a button, or null when it did not come. open(): shows the slides and the rest of it. */
export function briefCard(d, look, get, open) {
    const says = h('p', { class: 'fb-brief-says', role: 'status' })
    const save = button('Save the original', async () => { save.disabled = true; says.textContent = ''; try { const { bytes } = await get(); saveAs(bytes, `debrief-${d.number}.png`, 'image/png') } catch { says.textContent = 'It did not come. Try again in a moment.' } finally { save.disabled = false } }, 'secondary')
    const see = button('Open it', async () => { see.disabled = true; says.textContent = ''; try { await open(see) } catch (e) { says.textContent = e.message || 'It did not come. Try again in a moment.' } finally { see.disabled = false } })
    return h('section', { class: 'fb-brief', 'aria-label': `Debrief ${d.number}` }, look || '', h('div', {}, h('p', { class: 'muted' }, `Debrief ${d.number}, by ${d.by}`), h('h3', {}, d.title), h('p', { class: 'row-actions' }, see, save, h('span', { class: 'muted' }, bytesLabel(d.size))), says))
}

/** What went, in words, for the conversation here. The words of a question do not go along: only its id, and the number of the choice. */
export function saidWords({ brief, asks = [] }, { picks, notes }) {
    const lines = picks.map(p => { const i = asks.findIndex(q => q.id === p.id), q = asks[i], inside = /^needs\/(\d+)$/.exec(p.id); if (!q) return `${inside ? `Question ${Number(inside[1]) + 1} in the debrief` : p.id}: ${[p.pick !== undefined && `choice ${p.pick + 1}`, p.text].filter(Boolean).join('. ')}`; return `${i + 1}. ${q?.text ?? p.id}: ${[q?.choices[p.pick], p.text].filter(Boolean).join('. ')}` })
    return [brief && `I have seen debrief ${brief.number}.`, ...lines, ...notes.map(x => `Note on ${x.on}: ${[...x.asks.map(k => ['Give me the link', 'Tell me more'][k]), x.text].filter(Boolean).join('. ')}`)].filter(Boolean).join('\n')
}

/** answer: { n, brief?, asks? }. kept: what was chosen and written before, as keep() got it: [[id, { pick, text }]]. go(reply): sends it. */
export function asksForm({ answer: { n, brief, asks = [] }, kept = [], keep, go }) {
    const was = new Map(kept), said = asks.map(q => ({ id: q.id, pick: was.get(q.id)?.pick, text: was.get(q.id)?.text ?? '' })), count = h('p', { class: 'muted', role: 'status' }); let soon = 0
    const picks = () => said.filter(s => s.pick !== undefined || s.text.trim()).map(s => ({ id: s.id, ...s.pick === undefined ? {} : { pick: s.pick }, ...s.text.trim() ? { text: s.text.trim() } : {} }))
    const note = () => { clearTimeout(soon); soon = setTimeout(() => keep(said.map(({ id, ...s }) => [id, s])), 300); drawEnd() }
    const send = button('', async () => { const p = picks(); if (!p.length && !brief) return; clearTimeout(soon); send.disabled = true; await go({ n, ...brief ? { sum: brief.sum, seen: true } : {}, picks: p, notes: [] }) }, '', { class: 'btn fb-send-asks' })
    function drawEnd() {
        const k = picks().length; send.textContent = k ? `Send my ${k === 1 ? 'answer' : `${k} answers`}` : brief ? 'I have seen it' : 'Send my answers'; send.setAttribute('aria-disabled', String(!k && !brief))
        count.textContent = !asks.length ? '' : k ? `${k} of ${asks.length} answered.${brief ? ` It also says that you have seen debrief ${brief.number}.` : ''}` : 'Nothing is chosen yet.'
    }
    const one = (q, i) => {
        const s = said[i], all = q.choices.map((c, k) => button(c, () => { s.pick = s.pick === k ? undefined : k; mark(); note() }, 'secondary')), mark = () => all.forEach((b, k) => b.setAttribute('aria-pressed', String(s.pick === k))); mark()
        const own = q.own && h('textarea', { rows: '2', maxlength: '2000', 'aria-label': `${q.choices.length ? 'Or in your words' : 'In your words'}: ${q.text}`, placeholder: q.choices.length ? 'Or in your words' : 'In your words', oninput: () => { s.text = own.value; note() } }); if (own) own.value = s.text
        return h('fieldset', { class: 'fb-ask' }, h('legend', {}, asks.length > 1 ? `${i + 1}. ${q.text}` : q.text), all.length ? h('p', { class: 'row-actions' }, all) : '', own || '')
    }
    drawEnd(); return Object.assign(h('div', { class: 'fb-asks' }, asks.map(one), h('div', { class: 'fb-asks-end' }, count, send)), { picks })
}

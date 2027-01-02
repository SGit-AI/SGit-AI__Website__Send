/* app/says-picture.js, with its comments: website/assets/app/says-picture.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button } from './ui.js'
import { accountNow } from './api.js'
import { mediaType, pictureType, ends } from './file-look.js'
import { frame } from './send-look.js'
import { clock } from './preview.mjs'
import { insideCard } from '../secret/says-inside.mjs'

const WHAT = { film: 'A film for you', sound: 'A sound for you', photos: 'A photo for you', report: 'A document for you', file: 'A file for you', person: 'A file for one person' }
const PAPERS = /^(pdf|docx?|odt|rtf|pptx?|odp|key|pages|xlsx?|ods|csv|numbers|md)$/, LONG = 60
const thingOf = (head, name) => { const m = mediaType(head); return m ? m.tag === 'video' ? 'film' : 'sound' : pictureType(head) || /^hei[cf]$/.test(ends(name)) ? 'photos' : PAPERS.test(ends(name)) ? 'report' : 'file' }
const late = ms => new Promise((_, no) => setTimeout(no, ms))
async function secondsOf(file, tag) {
    const x = document.createElement(tag), url = URL.createObjectURL(file); x.preload = 'metadata'
    try { await Promise.race([new Promise((ok, no) => { x.onloadedmetadata = ok; x.onerror = no; x.src = url }), late(6000)]); return Number.isFinite(x.duration) ? x.duration : 0 } catch { return 0 } finally { x.onerror = null; x.removeAttribute('src'); x.load(); URL.revokeObjectURL(url) }
}
async function stillsOf(file) {
    const x = h('video', { muted: true, playsinline: true, preload: 'auto' }), url = URL.createObjectURL(file), there = event => Promise.race([new Promise((ok, no) => { x.addEventListener(event, ok, { once: true }); x.onerror = no }), late(8000)]); x.muted = true
    try {
        const loaded = there('loadeddata'); x.src = url; await loaded; const w = x.videoWidth, high = x.videoHeight, n = Math.min(w, high), out = []; if (!n) return null
        for (const at of [.12, .5, .85]) {
            const moved = there('seeked'); x.currentTime = Math.max(.05, (x.duration || 1) * at); const painted = frame(x); await moved; await painted
            const c = Object.assign(document.createElement('canvas'), { width: 420, height: 420 }); c.getContext('2d').drawImage(x, (w - n) / 2, (high - n) / 2, n, n, 0, 0, 420, 420); out.push(c)
        }
        return out
    } catch { return null } finally { x.onerror = null; x.removeAttribute('src'); x.load(); URL.revokeObjectURL(url) }
}

export async function pictureSays({ file, size, drive, until, seed, changed, plain = false }) {
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer().catch(() => new ArrayBuffer(0))), thing = thingOf(head, file.name), at = new Date(), own = accountNow(), me = own && !own.unnamed && own.name !== 'You' ? own.name : ''
    const on = { name: null, day: true, time: false, size: true, stills: false }; let title = '', dress = [...seed].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7), length = '', stills = null, one = null
    const isOn = k => k === 'name' ? !!me && (on.name ?? !one) : on[k]
    const flip = (k, text, before) => button(text, async () => { const now = !isOn(k); if (now && before) { chips[k].disabled = true; const ok = await before(); chips[k].disabled = false; if (!ok) { chips[k].hidden = true; return } } on[k] = now; draw(); changed(true) }, 'chip', { id: `says-${k}` })
    const chips = { name: flip('name', 'Your name'), day: flip('day', 'The day'), time: flip('time', 'The time'), size: flip('size', 'The size'), stills: flip('stills', 'Stills', async () => stills ??= await stillsOf(file)) }
    const words = h('input', { type: 'text', id: 'says-title', maxlength: String(LONG), autocomplete: 'off', oninput: () => { title = words.value.replace(/\s+/g, ' ').trim(); changed(false) } })
    const fold = h('summary', {}), fields = h('fieldset', { class: 'says-picture', id: 'says-picture', 'aria-label': 'What stands on the picture' }, h('label', { for: 'says-title' }, 'A title'), words, h('p', { class: 'chips' }, ...Object.values(chips), plain ? '' : button('Another colour', () => { dress++; changed(true) }, 'chip', { id: 'says-colour' })), h('p', { class: 'muted' }, 'Everybody who sees the picture can read it.'))
    const node = h('details', { class: 'more says-fold', id: 'says-fold', open: !matchMedia('(max-width: 649px)').matches }, fold, fields)
    function draw() { fold.textContent = isOn('name') ? 'Change the words on it: your name is there' : 'Change the words on it'; for (const [k, b] of Object.entries(chips)) b.setAttribute('aria-pressed', isOn(k)); chips.name.hidden = !me; chips.size.hidden = !!one; if (plain || one || thing !== 'film') chips.stills.hidden = true; else if (stills !== null || !on.stills) chips.stills.hidden = false }
    if (thing === 'film' || thing === 'sound') secondsOf(file, thing === 'film' ? 'video' : 'audio').then(s => { if (s >= 1) { length = clock(s); changed(true) } })
    draw()
    function linesFor({ opens, agent = '' }) {
        const person = opens === 'person'; if (person !== one) { one = person; draw() }
        const lang = document.documentElement.lang === 'en' ? 'en-GB' : document.documentElement.lang, when = [isOn('day') && at.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), isOn('time') && at.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })].filter(Boolean).join(', ')
        return { thing: person ? 'person' : thing, dress, title, what: WHAT[person ? 'person' : thing], from: isOn('name') ? me : '', when, facts: person || !on.size ? '' : [thing === 'report' && ends(file.name).toUpperCase(), size].filter(Boolean).join(', '), length: person ? '' : length,
            stills: !person && thing === 'film' && on.stills ? stills : null, drive,
            place: agent ? `For ${agent}, a test agent. Everybody can open it.` : drive ? 'In Google Drive, encrypted' : `At Send, encrypted. ${until}`,
            open: person ? agent ? 'Open this picture at send.sgit.ai' : 'Only their own key opens it, at send.sgit.ai' : opens === 'passphrase' ? 'Open it at send.sgit.ai. It asks for the words' : 'Anyone with this picture can open it, at send.sgit.ai' }
    }
    const card = how => { const lines = linesFor(how); return insideCard({ name: 'send-file.png', until, lines, id: JSON.stringify({ ...lines, stills: !!lines.stills }) }) }
    return { node, card, lines: linesFor }
}

/* app/take.js, with its comments: website/assets/app/take.js of github.com/SGit-AI/SGit-AI__Website__Send */
import './send.js'
import { MAX_BYTES } from './google.js'
import { current, list, use } from './accounts.mjs'
import { $, h, button, status, bytesLabel } from './ui.js'

const TOOLS = { 'https://video-recorder.tool.sovereignweb.site': 'Video Recorder' }
const OFTEN = 250, LATE = 15000, KINDS = { mp4: ['video/mp4'], webm: ['video/webm', 'audio/webm'] }
const place = $('#take'), box = $('#take-box'), after = $('#take-after'), says = $('#take-says'), opener = window.opener

export const kindOf = b => String.fromCharCode(...b.subarray(4, 8)) === 'ftyp' ? 'mp4' : [0x1A, 0x45, 0xDF, 0xA3].every((x, i) => b[i] === x) ? 'webm' : null
export const cleanName = (name, kind) => (String(name ?? '').replace(/\.[^.]*$/, '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim() || 'film') + '.' + kind

const toolLinks = () => h('ul', {}, Object.entries(TOOLS).map(([at, name]) => h('li', {}, h('a', { href: at + '/', rel: 'noopener' }, name))))
function alone(words) { place.replaceChildren(says, h('p', {}, 'Open the tool, make something, and send it from there. It comes here by itself.'), toolLinks(), h('p', {}, h('a', { href: '/send/' }, 'Send a file from this device'))); status(says, words) }

function asWhom() {
    const me = current(), others = list().filter(a => a.id !== me?.id && a.ends !== 'tab'), name = a => a.name ? h('b', { translate: 'no' }, a.name) : h('b', {}, 'Without a name')
    const row = h('p', { class: 'row-actions hidden', id: 'take-others' }, others.map(a => button(a.name || 'Without a name', () => { use(a.id); location.reload() }, 'secondary', { 'data-as': a.id, ...(a.name ? { translate: 'no' } : {}) })))
    const change = others.length && button('Change', () => { const open = !row.classList.toggle('hidden'); change.setAttribute('aria-expanded', String(open)); if (open) row.querySelector('button').focus() }, 'secondary', { id: 'take-change', 'aria-expanded': 'false', 'aria-controls': 'take-others' })
    return h('div', { id: 'take-as' }, h('p', { class: 'row-actions' }, h('span', {}, me ? ['You send it as', ' ', name(me)] : 'You have no persona in this browser. You can send it all the same.'), change || ''), others.length ? row : '')
}

let taken = null
async function take(e, port, tool) {
    const given = e.data.file, tell = (is, why) => port.postMessage(why ? { is, why } : { is }), no = (why, words) => { tell('not-sent', why); place.replaceChildren(says, h('p', { class: 'row-actions' }, backTo(tool))); status(says, words, 'error') }
    if (!(given instanceof Blob) || !given.size) return no('stopped', 'What came is not a film. Nothing was sent.')
    if (given.size > MAX_BYTES) return no('large', `This film is ${bytesLabel(given.size)}, and Send takes up to ${bytesLabel(MAX_BYTES)}. Nothing was sent, and the film is still in the tool. Save it there.`)
    const kind = await given.slice(0, 12).arrayBuffer().then(b => kindOf(new Uint8Array(b)), () => null)
    if (!kind) return no('stopped', 'What came is not a film that Send knows. Nothing was sent.')
    const film = new File([given], cleanName(given.name, kind), { type: KINDS[kind].includes(given.type) ? given.type : KINDS[kind][0] }), input = $('#file'), bag = new DataTransfer()
    taken = film; bag.items.add(film); input.files = bag.files; const same = input.files[0]; box.classList.remove('hidden'); input.dispatchEvent(new Event('change', { bubbles: true })); tell('taken')
    const stop = button('Do not send it', () => { tell('not-sent', 'stopped'); window.close() }, 'secondary', { id: 'take-stop' })
    place.replaceChildren(says, asWhom()); after.replaceChildren(h('p', { class: 'row-actions' }, stop)); status(says, `From: ${tool}. It is still there too.`, 'ok')
    const sent = ({ type, detail }) => {
        if (!taken || ![film, same].includes(detail)) return          // another file that the person chose here is not the tool's
        if (type === 'send-result' && $('input[name=where]:checked').value === 'picture') return after.replaceChildren()          // the film is in a picture that only this page has: not sent before somebody saved, copied or shared it (cl-1.send.tools, 30 Dec)
        taken = null; tell('sent'); place.replaceChildren(says); status(says, `From: ${tool}. It knows that this was sent, and nothing more.`, 'ok'); after.replaceChildren(h('p', { class: 'row-actions' }, backTo(tool)))
    }
    for (const e of ['send-result', 'send-given']) document.addEventListener(e, sent)
}
const backTo = tool => button(`Back to: ${tool}`, () => window.close(), 'secondary', { id: 'take-back-to' })

if (!opener) alone('This page takes a film from one of our tools.')
else {
    const load = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    const ask = () => { for (const at of Object.keys(TOOLS)) opener.postMessage({ is: 'ready', v: 1, load }, at) }, again = setInterval(ask, OFTEN), late = setTimeout(() => alone('The film has not come. Go back to the tool, and send it from there once more.'), LATE)
    let got = false
    addEventListener('message', e => {
        const tool = Object.hasOwn(TOOLS, e.origin) && TOOLS[e.origin]
        if (got || !tool || e.source !== opener || e.data?.is !== 'file' || e.data.v !== 1 || e.ports.length !== 1) return
        got = true; clearInterval(again); clearTimeout(late); take(e, e.ports[0], tool)
    })
    ask()
}

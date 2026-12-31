/* app/take.js, with its comments: website/assets/app/take.js of github.com/SGit-AI/SGit-AI__Website__Send */
import './send.js'
import { know, nameFor } from './take-kinds.mjs'
import { current, list, use } from './accounts.mjs'
import { $, h, button, status, bytesLabel } from './ui.js'

const TOOLS = { 'https://video-recorder.tool.sovereignweb.site': 'Video Recorder', 'https://openrouter.platform.sovereignweb.site': 'Make with OpenRouter' }
const GIVES = { 'Video Recorder': ['film'], 'Make with OpenRouter': ['picture', 'text', 'sound'] }
const OFTEN = 250, LATE = 15000
const place = $('#take'), box = $('#take-box'), after = $('#take-after'), says = $('#take-says'), opener = window.opener

const toolLinks = () => h('ul', {}, Object.entries(TOOLS).map(([at, name]) => h('li', {}, h('a', { href: at + '/', rel: 'noopener' }, name))))
function alone(words) { place.replaceChildren(says, h('p', {}, 'Open the tool, make something, and send it from there. It comes here by itself.'), toolLinks(), h('p', {}, h('a', { href: '/send/' }, 'Send a file from this device'))); status(says, words) }

function asWhom() {
    const me = current(), others = list().filter(a => a.id !== me?.id && a.ends !== 'tab'), name = a => a.name ? h('b', { translate: 'no' }, a.name) : h('b', {}, 'Without a name')
    const row = h('p', { class: 'row-actions hidden', id: 'take-others' }, others.map(a => button(a.name || 'Without a name', () => { use(a.id); location.reload() }, 'secondary', { 'data-as': a.id, ...(a.name ? { translate: 'no' } : {}) })))
    const change = others.length && button('Change', () => { const open = !row.classList.toggle('hidden'); change.setAttribute('aria-expanded', String(open)); if (open) row.querySelector('button').focus() }, 'secondary', { id: 'take-change', 'aria-expanded': 'false', 'aria-controls': 'take-others' })
    return h('div', { id: 'take-as' }, h('p', { class: 'row-actions' }, h('span', {}, me ? ['You send it as', ' ', name(me)] : 'You have no persona in this browser. You can send it all the same.'), change || ''), others.length ? row : '')
}

const again = performance.getEntriesByType('navigation')[0]?.type === 'reload', count = (tool, step) => { if (tool === 'Video Recorder' && !(again && step === 'arrived')) document.dispatchEvent(new CustomEvent('send-job', { detail: ['record-something', step] })) }

let taken = null
async function take(e, port, tool) {
    const given = e.data.file, tell = (is, why) => port.postMessage(why ? { is, why } : { is }), no = (why, words) => { tell('not-sent', why); place.replaceChildren(says, h('p', { class: 'row-actions' }, backTo(tool))); status(says, words, 'error') }
    if (!(given instanceof Blob) || !given.size) return no('stopped', 'What came is not a file. Nothing was sent.')
    const kind = await know(given, GIVES[tool]).catch(() => null)
    if (!kind) return no('stopped', 'What came is not something that this tool can give to Send. Nothing was sent.')
    if (given.size > kind.most) return no('large', `This is ${bytesLabel(given.size)}, and Send takes up to ${bytesLabel(kind.most)} of this kind. Nothing was sent, and it is still in the tool. Save it there.`)
    const film = new File([given], nameFor(given.name, kind), { type: kind.type }), input = $('#file'), bag = new DataTransfer()
    taken = film; count(tool, 'arrived'); bag.items.add(film); input.files = bag.files; const same = input.files[0], isIt = f => [film, same].includes(f?.madeFrom ?? f); let came = false
    const from = () => status(says, `From: ${tool}. It is still there too.`, 'ok')
    document.addEventListener('send-box', ({ detail }) => { if (!taken) return; if (isIt(detail)) { if (came) from(); came = true } else if (came) status(says, `What came from ${tool} is no longer in the box. It is still in the tool.`) })
    box.classList.remove('hidden'); input.dispatchEvent(new Event('change', { bubbles: true })); tell('taken')
    const stop = button('Do not send it', () => { tell('not-sent', 'stopped'); window.close() }, 'secondary', { id: 'take-stop' })
    place.replaceChildren(says, asWhom()); after.replaceChildren(h('p', { class: 'row-actions' }, stop)); from()
    const sent = ({ type, detail }) => {
        if (!taken || !isIt(detail)) return
        if (type === 'send-result' && $('input[name=where]:checked').value === 'picture') return after.replaceChildren()
        taken = null; tell('sent'); count(tool, 'hand-over'); place.replaceChildren(says); status(says, `From: ${tool}. It knows that this was sent, and nothing more.`, 'ok'); after.replaceChildren(h('p', { class: 'row-actions' }, backTo(tool)))
    }
    for (const e of ['send-result', 'send-given']) document.addEventListener(e, sent)
}
const backTo = tool => button(`Back to: ${tool}`, () => window.close(), 'secondary', { id: 'take-back-to' })

if (!opener) alone('This page takes what you made with one of our tools.')
else {
    const load = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    const ask = () => { for (const at of Object.keys(TOOLS)) opener.postMessage({ is: 'ready', v: 1, load }, at) }, asking = setInterval(ask, OFTEN), late = setTimeout(() => alone('Nothing has come. Go back to the tool, and send it from there once more.'), LATE)
    let got = false
    addEventListener('message', e => {
        const tool = Object.hasOwn(TOOLS, e.origin) && TOOLS[e.origin]
        if (got || !tool || e.source !== opener || e.data?.is !== 'file' || e.data.v !== 1 || e.ports.length !== 1) return
        got = true; clearInterval(asking); clearTimeout(late); take(e, e.ports[0], tool)
    })
    ask()
}

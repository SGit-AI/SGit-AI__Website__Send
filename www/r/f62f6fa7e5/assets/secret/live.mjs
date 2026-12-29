/* secret/live.mjs, with its comments: website/assets/secret/live.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { seal, inspect, tidy, toText } from './api.mjs'
import { readPicture } from './kinds/index.mjs'
import { loadPicture } from './picture.mjs'
import { drawCard, noCode, WIDTH } from './card.mjs'
import { messageDrawing, cardAlt } from './message-card.mjs'
import { reading, CORNERS, SCALE } from './drawn/engine.mjs'
import { softly } from './drawn/softly.mjs'
import { toPng } from './drawn/png.mjs'
import { untilLine } from './carry.mjs'
import { dragOut } from './drag.mjs'
import { KINDS } from './kinds/index.mjs'

export const LIMIT = 240                                // bytes of UTF-8 on /secret/share/. The size to which every kind of picture was measured. A drawing holds 1,500, see carry.mjs
export const PAGE = 'https://send.sgit.ai/open/'  // on the card and in the message, also in a test
const DRAWN = 1500                                      // milliseconds that a finished picture waits for the browser to draw it
export const PAUSE = 350, OLD = 10 * 60000              // milliseconds: without a key, before it is made. And how old a picture may be when it is taken
export const NAMES = { drawn: 'a drawing', strip: 'plain colour code', qr: 'QR code' }
const DAY = 86400000
export const size = text => new TextEncoder().encode(text).length

const opensOf = what => what.person !== undefined ? 'person' : what.words === null ? 'open' : 'passphrase'
export const problem = (what, limit = LIMIT) => !what?.text.trim() ? 'example' : size(what.text) > limit ? 'long' : what.person === null ? 'person' : !what.person && what.words !== null && !tidy(what.words) ? 'words' : !what.person && what.words !== null && what.weak ? 'easy' : null

async function draw(canvas, bytes, endsAt, { template: { id, title }, kind, artwork, person, as, ...what }, goOn) {
    const opens = opensOf({ person, ...what }), until = as?.until ?? untilLine(endsAt)
    if (kind.shape !== 'drawn') { await drawCard(canvas, { title, address: PAGE, until, locked: opens === 'passphrase', bytes, kind }); return `The picture to send: ${title}. ${until}. It says how to open it, and has a ${NAMES[kind.id] ?? kind.name} and no drawing.` }
    const all = { bytes, opens, title: person !== undefined ? undefined : title, until, artwork, print: person?.print ?? '(not chosen yet)', name: person?.name, theirs: id === 'card' }
    return await softly((as?.drawing ?? messageDrawing)(canvas, all), goOn) && (as?.alt ?? cardAlt)(all)
}
async function make(what, goOn, name) {
    const opens = opensOf(what), words = opens === 'passphrase' ? tidy(what.words) : undefined, at = Date.now()
    const signed = opens === 'person' && what.sign ? await what.sign(what.text, what.template.id) : null          // signed by the sender for a contact with a key card (issue 410). When it cannot be signed, there is no picture: never one unsigned in its place: app/signed.js
    const sealed = await seal({ text: signed?.text ?? what.text, template: signed?.template ?? what.template.id, opens, passphrase: words, to: what.person?.to, endsAt: what.days ? new Date(at + what.days * DAY) : null })
    if (!goOn()) return null
    return picture(sealed, what, goOn, name, words, at)
}
async function picture(sealed, what, goOn, name, words, at) {
    const canvas = document.createElement('canvas'), { endsAt } = inspect(sealed), bytes = what.as ? what.as.mark(sealed) : sealed
    try {
        const alt = await draw(canvas, bytes, endsAt, what, goOn), blob = alt && await toPng(canvas, work => softly(work, goOn))
        if (!blob || !goOn()) return null
        let back, picture
        try {
            picture = await loadPicture(blob)
            back = what.kind.shape === 'drawn' ? (await softly(reading(picture.pixels(2000), { milliseconds: 60000 }), goOn))?.found[0] : await readPicture(picture, [what.kind])
        } catch { /* not read, so not the same */ } finally { picture?.close() }
        if (!goOn()) return null
        if (back?.length !== bytes.length || !back.every((b, i) => b === bytes[i])) throw Object.assign(new Error('This browser changes pictures.'), { code: 'ECHECK' })
        return { file: new File([blob], what.as?.name ?? name, { type: 'image/png' }), bytes: new Uint8Array(await blob.arrayBuffer()), block: what.as ? '' : toText(sealed), words, endsAt, at, alt }
    } finally { canvas.width = canvas.height = 0 }          // a phone has little room for large canvases, and gives it back late
}
export async function makePair(what, goOn = () => true, inner = '', drawn = ['part', 'key']) {          // inner: 'file.' for the key of a file (#522 step two), '' for a secret. drawn: ['key'] when the data half goes into a file picture
    const [{ mark, template: paired, split }, { halfDrawing, halfAlt, keyMood }] = await Promise.all([import('./pair.mjs'), import('./pair-card.mjs')])          // only when somebody asks for two halves
    const m = mark(), at = Date.now(), kind = KINDS.find(k => k.shape === 'drawn')
    const sealed = await seal({ text: what.text, template: paired(what.template.id, m), opens: 'open', endsAt: what.days ? new Date(at + what.days * DAY) : null })
    if (!goOn()) return null
    const halves = split(sealed, m, inner), until = untilLine(inspect(sealed).endsAt), out = { mark: m, part: null, key: null, data: halves.part }          // data: the bytes of the data half, which is all that a keyring may keep (security, #522)
    for (const half of drawn) {
        const as = { id: half, name: `send-${half === 'part' ? 'data' : 'key'}-${m}.png`, until, mark: () => halves[half], drawing: (canvas, all) => halfDrawing(canvas, { ...all, kind: half, mark: m }), alt: all => halfAlt({ ...all, kind: half, mark: m }) }
        const artwork = half === 'key' ? { ...what.artwork, mood: keyMood(what.artwork) } : what.artwork          // the key in the other colours of the same drawing
        out[half] = await picture(sealed, { ...what, artwork, words: null, person: undefined, kind, as }, goOn, as.name, undefined, at)
        if (!out[half]) return null
    }
    return out
}
function noCorners(ctx, scale) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    for (const [x, y] of CORNERS) { const [r, g, b] = ctx.getImageData((x + 60) * scale, y * scale, 1, 1).data; ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect((x - 58) * scale, (y - 58) * scale, 116 * scale, 116 * scale) }
}
async function example(what, goOn) {
    const canvas = document.createElement('canvas'), { kind } = what, drawn = kind.shape === 'drawn', bytes = Uint8Array.from({ length: 72 }, (_, i) => i * 73 + i * i * 17 + 43 & 255)
    try {
        const alt = await draw(canvas, bytes, what.days ? new Date(Date.now() + what.days * DAY) : null, { ...what, kind: drawn ? kind : { ...kind, draw() {} } }, goOn); if (!alt) return null
        const ctx = canvas.getContext('2d'), { width, height } = canvas, at = drawn ? height * .5 : height * .715
        if (drawn) noCorners(ctx, SCALE)
        ctx.setTransform(1, 0, 0, 1, width / 2, at); ctx.rotate(-.1); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.roundRect(-width * .36, -95, width * .72, 190, 40); ctx.fill()
        ctx.fillStyle = '#0B1F33'; ctx.font = '800 136px system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Example', 0, 6, width * .66)
        const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'))
        return blob && goOn() ? { blob, alt: alt.replace(/^The picture to send: /, 'An example, with no message in it: ') } : null
    } finally { canvas.width = canvas.height = 0 }
}

export function keepCard({ image, changed = () => {}, taken = () => {}, pause = PAUSE, gap = 0, still = false, limit = LIMIT, name = 'send-picture.png' }) {
    let what = null, key = '', turn = 0, job = null, card = null, timer, last = -Infinity, state = '', url = '', shown = '', drawn = false, real = false          // real: a message stands in the image, and not an example
    const cover = Object.assign(document.createElement('canvas'), { className: 'live-cover' }); cover.setAttribute('aria-hidden', 'true')
    const same = w => JSON.stringify([w.text, w.words, w.days, w.template.id, w.template.title, w.kind.id, w.artwork, w.person === null ? 0 : w.person?.print, w.as?.id, !!globalThis.sgWords])
    function tell(now, more) { state = now; image.dataset.state = now; changed(now, more) }
    async function put(blob, alt, message) {
        if (url) URL.revokeObjectURL(url)
        const mine = url = URL.createObjectURL(blob); real = message; image.src = url; image.alt = alt
        await Promise.race([image.decode().catch(() => {}), new Promise(ok => setTimeout(ok, DRAWN))]); if (mine === url) cover.remove()          // it was read back already, so this is only for a quiet change of pictures: a browser that never answers must not hold it back
    }
    function hide() {
        if (!real) return
        const calm = still && drawn; cover.className = calm ? 'live-cover still' : 'live-cover'; cover.width = calm ? 800 : 150; cover.height = calm ? 1000 : 188; const ctx = cover.getContext('2d'); ctx.imageSmoothingQuality = 'high'
        try { ctx.drawImage(image, 0, 0, cover.width, cover.height); if (calm) noCorners(ctx, cover.width / image.naturalWidth * SCALE); else if (!drawn) noCode(ctx, cover.width / WIDTH) } catch { cover.width = 0 /* it was not there yet, or it could not be painted over: then nothing stands there */ }
        image.before(cover); image.removeAttribute('src'); image.alt = ''; URL.revokeObjectURL(url); url = ''; real = false
    }
    const wait = soon => Math.max(soon ? 0 : pause, last + gap - performance.now(), 0)
    async function show(why, soon) {
        const mine = turn, looks = same({ ...what, text: '', words: what.words && 'x' })
        if (shown !== looks) {
            if (gap && (shown || url)) { await new Promise(ok => { timer = setTimeout(ok, wait(soon)) }); if (mine !== turn) return }          // the first one at once
            last = performance.now(); const got = await example(what, () => mine === turn).catch(() => null); if (mine !== turn) return; if (got) { shown = looks; await put(got.blob, got.alt, false); if (mine !== turn) return }
        }
        tell(why)
    }
    function begin() {
        clearTimeout(timer)
        if (job?.turn === turn) return job.done
        const mine = turn, goOn = () => mine === turn; last = performance.now()
        const done = (async () => {
            try {
                const got = await make(what, goOn, name); if (!got || !goOn()) return
                shown = ''; drawn = what.kind.shape === 'drawn'; await put(got.file, got.alt, true); if (!goOn()) return
                card = got; tell('ready', card)
            } catch (e) { if (goOn()) { job = null; tell('error', e); throw e } }
        })()
        job = { turn: mine, done }; return done
    }
    const later = ms => { timer = setTimeout(() => begin().catch(() => {}), ms) }
    const drop = () => { turn++; clearTimeout(timer); card = null; job = null; hide() }
    const old = () => Math.abs(Date.now() - card.at) >= OLD

    image.addEventListener('contextmenu', e => { if (state === 'making') e.preventDefault(); else if (state === 'ready') taken(card, 'menu') })
    dragOut(image, () => state === 'ready' ? card.file : null, { more: () => card, done: () => { if (card) taken(card, 'drag') } })
    const keep = {
        state: () => state,
        set(next, { soon = false } = {}) {
            const now = same(next); if (now === key) return
            key = now; drop(); what = { ...next }
            if (!next.text.trim()) cover.remove()          // the message was taken away, so its copy goes at once too (security, on #666)
            const why = problem(what, limit); if (why) { if (state !== why) tell('making', why); return void show(why, soon) }
            tell('making'); later(wait(soon))
        },
        async ready() {
            for (;;) {
                const why = problem(what, limit); if (why) throw Object.assign(new Error('There is no message to make a picture of.'), { code: why })
                if (card && !old()) return card
                if (card) { drop(); tell('making') }
                const mine = turn
                try { await begin() } catch (e) { if (mine === turn) throw e }
            }
        },
        now: () => card && !old() ? card : null,
        uncover() { cover.remove(); cover.width = 0 },
        clear() { drop(); what = null; key = shown = ''; if (url) URL.revokeObjectURL(url); url = ''; real = false; cover.remove(); cover.width = 0; image.removeAttribute('src'); image.alt = ''; state = ''; delete image.dataset.state },
    }
    document.addEventListener('sg-words', () => { if (what) keep.set(what, { soon: true }) })          // the language of the page came after the first picture (Issues__Send #581)
    return keep
}

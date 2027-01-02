/* picture-file-look.js: is a picture that was given a file picture (Issues__Send #280), and if so, its file, opened by the rules of /open/.
 * It loads when a picture is given, on the home page and on /open/, and loads nothing of the drawing.
 *
 *   mayBe(file)    the first 33 bytes only: a PNG of 8 bits, 1000 to 4096 dots wide, 3:4 to 2:3. Nothing is unpacked for that
 *   read(file)     { keyPart, payload } by readPicture (never by img or canvas), or null when it holds no file of ours. A picture of
 *                  ours that was changed or cut throws its PictureError, with the sentence to show
 *   show(...)      open-file.js: the words or the key are asked for, and the file is shown and saved as on /open/
 *
 *   lost(file)     a smaller copy, or a photo that a chat made of one: the file in it is gone, and only the card on top is still there to be
 *                  seen. It is asked when nothing was read in a picture, and only decides which sentence stands there: LOST
 *   slowLine(...)  the page for secrets is not here yet, and our host took more than 2 s for an answer. A slow line and no line look the same, so it
 *                  waits up to a minute for whichever comes first, our host (true) or the hidden frame of that page (over), and says so.
 *                  false: it said that it took too long (#749)
 * The key part goes into no address and no storage; the name inside the file is a stranger's text (open-file.js). */
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10], WIDE = [1000, 4096], MOST_BYTES = 12000000 * 4 + 1048576

export async function mayBe(file) {
    if (!file || file.size < 1000 || file.size > MOST_BYTES) return false
    const b = new Uint8Array(await file.slice(0, 33).arrayBuffer().catch(() => new ArrayBuffer(0))); if (b.length < 33) return false
    const v = new DataView(b.buffer), w = v.getUint32(16), tall = v.getUint32(20)
    return SIGNATURE.every((x, i) => b[i] === x) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR' && w >= WIDE[0] && w <= WIDE[1] && tall * 3 >= w * 4 - 6 && tall * 2 <= w * 3 + 4 && b[24] === 8 && (b[25] === 2 || b[25] === 6)
}

export async function read(file) {
    const { readPicture, PictureError } = await import('../secret/file-picture.mjs')
    try { return await readPicture(new Uint8Array(await file.arrayBuffer())) } catch (e) { if (e instanceof PictureError && ['changed', 'cut', 'large'].includes(e.code)) throw e; return null }
}

export const LOST = 'This looks like one of our file pictures, but it came as a photo, so the file in it is gone. Ask the sender to send the same picture once more, as a file or a document, not as a photo.'
/** Ground and band of the card for each look: CARDS in ../secret/file-picture-art.mjs, which is not loaded for this. The places are those of file-picture-card.mjs, as parts of the
 *  height of the card. That height is 560/1500 of the width, and less only for a picture wider than 2100 dots. */
const LOOKS = [[[243, 239, 230], [37, 79, 102]], [[11, 32, 54], [246, 166, 35]]], WIDTH = 320, NEAR = 40
const MOST_DOTS = 12000000          // as the reader of file pictures: a small file can claim a huge size, so nothing is decoded before its header was read
/** The sentence to show, or ''. sending: somebody only sends a photo, so the reader of codes is not fetched for it; it is here already when the photo looked like it has one. */
export async function lost(file, sending = false) {
    const { sizeOf } = await import('../secret/picture.mjs'), size = sizeOf(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer().catch(() => new ArrayBuffer(0)))), codes = !sending || !!self.jsQR
    if (!size || size.width * size.height > MOST_DOTS || size.height * 2 < size.width || !codes && !cardShape(size)) return ''          // before anything is decoded, and for both questions
    const whole = await createImageBitmap(file).catch(() => null); if (!whole) return ''
    try { return cardShape(size) && cardOnly(whole) ? LOST : codes && await briefingOnly(whole) ? LOST_FILES : '' } finally { whole.close() }
}
const cardShape = ({ width, height }) => height >= width * 1.3 && height <= width * 1.53
/** A debrief that came as a photo (#857): its cover has a code with the address of the page that opens such pictures. The files that stood behind it are gone. */
export const LOST_FILES = 'This is the front of a picture that had files in it, but it came as a photo, so the files are gone. Ask the sender to send the same picture once more, as a file or a document, not as a photo.'
const OPENS = /^https:\/\/(send\.sgit\.ai\/briefing\/|conductor\.agents\.sovereignweb\.site\/[\w./-]+\/debriefs?\/)/
async function briefingOnly(whole) {
    try {
        await import('../secret/vendor/jsqr/1.4.0/jsQR.js')
        for (const [x, y, k] of [[.5, .7, 2], [0, 0, 1]]) {          // the corner where our covers have it, twice as large; then all of it
            const w = Math.round(whole.width * (1 - x) * k), t = Math.round(whole.height * (1 - y) * k); if (w * t > MOST_DOTS) continue
            const c = Object.assign(document.createElement('canvas'), { width: w, height: t }), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(whole, whole.width * x, whole.height * y, whole.width * (1 - x), whole.height * (1 - y), 0, 0, w, t)
            if (OPENS.test(self.jsQR(g.getImageData(0, 0, w, t).data, w, t, { inversionAttempts: 'dontInvert' })?.data ?? '')) return true
        }
    } catch { /* the reader did not come: the sentence of before */ }
    return false
}
function cardOnly(whole) {
    const shape = whole.height / whole.width, c = Object.assign(document.createElement('canvas'), { width: WIDTH, height: Math.round(WIDTH * .4) }), x = c.getContext('2d', { willReadFrequently: true })
    x.imageSmoothingQuality = 'high'; x.drawImage(whole, 0, 0, whole.width, whole.width * .4, 0, 0, c.width, c.height); if (shape < 1.3 || shape > 1.53) return false
    const dots = x.getImageData(0, 0, c.width, c.height).data, at = (px, py) => { const i = 4 * (Math.min(c.height - 1, Math.round(py)) * c.width + Math.min(c.width - 1, Math.round(px))); return [dots[i], dots[i + 1], dots[i + 2]] }
    const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < NEAR
    for (let tall = 560 / 1500; tall > .19; tall -= .006) {
        const H = tall * WIDTH, ground = [[.5, .03], [.05, .5], [.3, .965], [.7, .965]].map(([a, b], i) => i === 1 ? at(a * H, b * H) : at(a * WIDTH, b * H)), band = [.8, .86, .92].flatMap(a => [.8, .9].map(b => at(a * WIDTH, b * H)))
        if (LOOKS.some(([g, b]) => ground.every(d => near(d, g)) && band.every(d => near(d, b)))) return true
    }
    return false
}

/** card: what open-file.js needs, { send, el, head, current, keep, opened, pressed }. got: what read() gave. */
export async function show({ send, got, card, joined = null, alone = false }) {
    let keyPart = got.keyPart
    const half = joined ? null : dataHalf(send, keyPart)
    if (half) {          // the big picture of two (#522 b): its key part is the data half. It waits in this page's memory for the key picture, or opens with it
        const [P, hold] = await Promise.all([import('../secret/pair.mjs'), import('../secret/pair-hold.mjs')])
        if (alone) throw new Error(`${P.SAY.half} Open both at send.sgit.ai/open/.`)
        const r = hold.give({ ...P.which(half), picture: got })
        if (r.waiting) return card.wait(r)
        joined = r.joined
    }
    if (joined) keyPart = await keyOf(send, joined)
    const { openFile } = await import('./open-file.js')
    return openFile({ keep: () => {}, opened: () => {}, ...card, unsigned: true, keyPart, words: 'It is in this picture, encrypted. It opens in your browser.', fallback: 'file.bin', noKey: () => {}, gone: () => false,
        get: async key => ({ ...await send.openFile(got.payload, key), size: got.payload.length }) })
}

/** The bytes of the data half, when the key part of a file picture is one (#522 b), else null. */
const dataHalf = (send, keyPart) => { if (!keyPart?.startsWith('s.')) return null; try { const b = send.secret.fromText(keyPart); return String.fromCharCode(...b.subarray(0, 5)) === 'part.' ? b : null } catch { return null } }
/** The 43 characters from the two halves, put together: the secret inside has to be named key and end in the same mark. They go to the file and are shown nowhere (security, #522 b). */
export async function keyOf(send, joined) {
    const P = await import('../secret/pair.mjs'), opened = await send.secret.open(joined.sealed).catch(e => { throw e?.code === 'EDAMAGED' ? new P.PairError('other') : e })          // a key picture of another pair with the same four letters breaks the checksum: they do not belong together (cl-1.send.dev-ops)
    if (joined.inner || P.checked(opened, joined.mark) !== 'key' || !/^[A-Za-z0-9_-]{43}$/.test(opened.text)) throw new P.PairError('kind')
    return opened.text
}

/** What a file looks like when it is open, ../viewers.css. /open/ has it from the start. */
let styles = null
const sheet = href => document.querySelector(`link[href^="${href}"]`) ? null : new Promise(ok => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: ok, onerror: ok })))
const looks = () => styles ??= Promise.all(['/assets/viewers.css', '/assets/open-box.css'].map(sheet))          // open-box.css: the box of the home page while a file is open in it (#465)
const latin = async (f, n) => new TextDecoder('latin1').decode(await f.slice(-n).arrayBuffer().catch(() => new ArrayBuffer(0)))
/** Several signed files in one picture (#857): behind it stands the list of a ZIP that names parcel/1.json. Told by the end of the file, with nothing loaded. */
export const hasBriefing = async f => f?.size > 500 && /PK\x05\x06[^]{18}$/.test(await latin(f, 22)) && (await latin(f, 65536)).includes('parcel/1.json')
/** The way of the answers into Messages (#848), where this browser has it; else the frame only copies them. */
const toMessages = place => import('../briefing/into-messages.mjs').then(m => m.way(place)).catch(() => ({}))
/** On /open/ (#857): true when it was such a picture. It is shown by /briefing/, in a frame that can talk to nobody. Here and not in open.js, so that /open/ weighs no more. */
export async function onOpen(file, { box, prog }, current, showGiven) {
    if (!await hasBriefing(file)) return false
    if (!current()) return true
    const at = id => document.getElementById(id), title = at('link-title'), words = at('link-words')
    try {
        const m = await import('../briefing/in-frame.mjs'); if (!current()) return true
        showGiven(); prog.textContent = ''; prog.classList.remove('going', 'error'); document.documentElement.classList.add('o-link')
        title.textContent = 'A picture with several files in it'; words.textContent = 'They are signed, and not encrypted. They are shown on a page that can talk to nobody.'; words.hidden = false
        const f = await m.inFrame(box, file, await toMessages(box)); if (!current()) return true
        at('another').hidden = false; import('../obs/count.js').then(m => m.count('secret.read'), () => {}); f.scrollIntoView({ block: 'start' }); f.focus({ preventScroll: true })
    } catch (e) { if (current()) { prog.classList.remove('going'); prog.classList.add('error'); prog.textContent = e.message } }
    return true
}
async function briefing({ file, current, under, place, hold, back }) {
    const [m, { ask }] = await Promise.all([import('../briefing/in-frame.mjs'), import('./picture.js')]); if (!current()) return true
    hold(); under.replaceChildren(); place.classList.remove('hidden')
    try { const f = await m.inFrame(place, file, await toMessages(place)); if (!current()) return true; import('../obs/count.js').then(m => m.count('secret.read'), () => {}); f.focus({ preventScroll: true }) } catch (e) { if (!current()) return true; place.replaceChildren(e.message) }
    ask(under, 'Somebody sent you this picture, or do you want to send it on?', [['Send it on as a file', () => { place.replaceChildren(); place.classList.add('hidden'); under.replaceChildren(); back() }]])
    return true
}
/** A file that somebody sent is open, and it is a picture with a briefing in it (photo-said.js): it is shown here on a press, and nobody has to save it and give it to the page again.
 *  The same frame as for a picture that is given. blob: the opened file. row: with "Save the file", which stays. box: the card. forOne: it came encrypted for the key in this browser, so it is not called "not encrypted" (#1323). Nothing is counted: the file was counted when it opened. */
export function offer(blob, row, box, { forOne = false } = {}) {
    const make = (tag, more) => Object.assign(document.createElement(tag), more), says = make('p', { id: 'inside-says', textContent: 'This picture has several signed files in it.' }), go = make('button', { type: 'button', className: 'btn', id: 'show-inside', textContent: 'Show what is in it' }), place = make('div', { id: 'inside' }); says.setAttribute('role', 'status')
    go.addEventListener('click', async () => {
        go.disabled = true
        try { const f = await (await import('../briefing/in-frame.mjs')).inFrame(place, blob, await toMessages(place)); go.remove(); says.textContent = forOne ? 'It came encrypted for your key. They are signed. They are shown on a page that can talk to nobody.' : 'They are signed, and not encrypted. They are shown on a page that can talk to nobody.'; f.scrollIntoView({ block: 'start' }); f.focus({ preventScroll: true }) }
        catch (e) { go.disabled = false; says.textContent = e instanceof TypeError ? 'The page that shows a briefing did not come. Check the connection, and give the picture again.' : e.message }
    })
    row.before(says); row.prepend(go); row.querySelector('#save-file')?.classList.add('secondary'); box.append(place)
}
/** For the box that sends (send.js): a picture that was given is a file picture? Then it opens there, by the rules of /open/, and true
 *  comes back. box: for a line under the box. open(): the box is about opening now. hold() and back(): it is about nothing else than the line, and about sending again. place: where the card goes. */
export async function inBox({ send, file, current, box: under, place, open, hold = () => {}, back = () => {} }) {
    if (await hasBriefing(file)) return !current() || briefing({ file, current, under, place, hold, back })
    if (!await mayBe(file) || !current()) return false
    const { ask } = await import('./picture.js'), say = (text, actions) => ask(under, text, actions)
    let got = null
    const tally = step => import('../obs/count.js').then(m => m.count(step), () => {})          // only the step's name (#574)
    try { got = await read(file) } catch (e) { tally('picture.unread'); if (current()) { hold(); say(e.message, [['Send it as a file anyway', () => { say('', []); back() }]]) } return current() }
    if (got) tally('secret.read'); if (!got || !current()) return false
    await looks(); if (!current()) return false
    open(); under.replaceChildren(); place.classList.remove('hidden'); const h = (tag, more) => Object.assign(document.createElement(tag), more), title = h('h2', { tabIndex: -1, id: 'open-title' }), words = h('p', { id: 'open-words' }), box = h('div', { id: 'open-file' }), prog = h('p', { className: 'progress', role: 'status', id: 'open-says' })
    place.replaceChildren(title, words, prog, box)
    show({ send, got, alone: true, card: { send, el: { box, prog }, head: (t, w) => { title.textContent = t; words.textContent = w; words.hidden = !w; return title }, current, pressed: true } }).catch(e => { if (current()) prog.textContent = e.message })
    return true
}

export async function slowLine({ status, line, answers, getReady, over }) {
    const until = Date.now() + 60000; let host = false, asked = false
    status(line, 'Your connection is slow. The page that shows this is on its way…'); line.classList.add('going'); getReady(true)
    while (!host && !over() && navigator.onLine && Date.now() < until) {
        if (!asked) { asked = true; answers(60000).then(yes => { host = yes; asked = false }) }          // one question at a time, and a refused one again after a second
        await new Promise(ok => setTimeout(ok, 1000))
    }
    line.classList.remove('going'); if (host || over()) return host
    if (!navigator.onLine) return          // open.js says what to do with no connection
    status(line, 'This takes too long on your connection. The picture is not at fault: open it again in a while.', 'error'); return false
}

/* picture-file-look.js: is a picture that was given a file picture (Issues__Send #280), and if so, its file, opened by the rules of /open/.
 * It loads when a picture is given, on the home page and on /open/, and loads nothing of the drawing.
 *
 *   mayBe(file)    the first 33 bytes only: a PNG of 8 bits, 1000 to 4096 dots wide, 3:4 to 2:3. Nothing is unpacked for that
 *   read(file)     { keyPart, payload } by readPicture (never by img or canvas), or null when it holds no file of ours. A picture of
 *                  ours that was changed or cut throws its PictureError, with the sentence to show
 *   show(...)      open-file.js: the words or the key are asked for, and the file is shown and saved as on /open/
 *
 * A smaller copy, or a photo made of one, cannot be told from any other picture, so the page says in general words what may have
 * happened. The key part goes into no address and no storage; the name inside the file is a stranger's text (open-file.js). */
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

/** card: what open-file.js needs, { send, el, head, current, keep, opened, pressed }. got: what read() gave. */
export async function show({ send, got, card }) {
    const { openFile } = await import('./open-file.js')
    return openFile({ keep: () => {}, opened: () => {}, ...card, keyPart: got.keyPart, words: 'It is in this picture, encrypted. It opens in your browser.', fallback: 'file.bin', noKey: () => {}, gone: () => false,
        get: async key => ({ ...await send.openFile(got.payload, key), size: got.payload.length }) })
}

/** For the box that sends (send.js): a picture that was given is a file picture? Then it opens there, by the rules of /open/, and true
 *  comes back. box: for a line under the box. open(): the box is about opening now. place: where the card goes. */
export async function inBox({ send, file, current, box: under, place, open }) {
    if (!await mayBe(file) || !current()) return false
    const { ask } = await import('./picture.js'), say = (text, actions) => ask(under, text, actions)
    let got = null
    try { got = await read(file) } catch (e) { if (current()) say(e.message, [['Send it as a file anyway', () => say('', [])]]); return current() }
    if (!got || !current()) return false
    open(); under.replaceChildren(); place.classList.remove('hidden'); const h = (tag, more) => Object.assign(document.createElement(tag), more), title = h('h2', { tabIndex: -1, id: 'open-title' }), words = h('p', { id: 'open-words' }), box = h('div', { id: 'open-file' }), prog = h('p', { className: 'progress', role: 'status', id: 'open-says' })
    place.replaceChildren(title, words, prog, box)
    show({ send, got, card: { send, el: { box, prog }, head: (t, w) => { title.textContent = t; words.textContent = w; words.hidden = !w; return title }, current, pressed: true } }).catch(e => { if (current()) prog.textContent = e.message })
    return true
}

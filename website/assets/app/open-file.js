/* open-file.js: the card of one file that somebody sent, the same for every kind of link (issue 393): one sentence, one button, and then
 * the file. Before the press nothing is asked but the size and preview of a file in Google Drive (open-google.js), and nothing is saved before the person presses Save. A key that is
 * locked, with a passphrase or for one person, is opened first by unlock.js. What is shown, and what is never shown: file-look.js. */
import { h, bytesLabel, saveAs, button, row, status, failed } from './ui.js'
import { unlockKeyPart } from './unlock.js'
import { lookAt, notesOf, plainName } from './file-look.js'

const TITLE = 'Somebody sent you a file', WORDS = 'It is encrypted. It opens in your browser.', WHO = 'Who can open it'        // WHO is for a screen reader, above the two sides of a demo

/** One press shows the picture as wide as the card, and a wide one twice as wide: a picture of a screen can be read then. */
export function larger(picture) {
    const b = h('button', { type: 'button', class: `file-larger${picture.naturalWidth > picture.naturalHeight ? ' file-larger--wide' : ''}`, 'aria-pressed': 'false', title: 'Larger, or as before', onclick: () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')) }, picture)
    return b
}
/** The button Save, and Share where the browser can share files. label: what stands on Save. ids: of the two buttons. saved: called when it was saved or shared. say: tells the person how it went. */
export function saveRow({ bytes, file, type, say, label = 'Save the file', ids = ['save-file', 'share-file'], saved = () => {} }) {
    const files = () => [new File([bytes], file, { type })], share = async () => { try { await navigator.share({ files: files() }); saved() } catch (e) { if (e.name !== 'AbortError') say('Your browser did not share it. Save it, and share the saved file.', 'error') } }
    let can = false; try { can = !!navigator.canShare?.({ files: files() }) } catch { /* it cannot */ }
    return row(button(label, () => { saveAs(bytes, file, type); say(`Saved as ${file}.`); saved() }, '', { id: ids[0] }), can && button('Share', share, 'secondary', { id: ids[1] }))
}

/** head: writes the title of the card. current: still on this link? keyPart: after the slash, or nothing. bare: no key part is needed (a friendly token).
 *  noKey: says the key is missing. get: fetches and opens it: { bytes, filename, size, last }, last when the link does not open again. gone: does this error
 *  mean the link opens nothing any more? keep: takes a function that puts the file away. pressed, focus: a press, or the keyboard, before our code was here.
 *  as: the test agent whose key opened it, for a demo. keyPicture: takes the picture with the key (issue 418). state: how the file is, after a press.
 *  opened: called when it was opened. more: something quiet below the button. top: what the file is, above the button, when that is known before. mine: gives the line about one's own area, or nothing. */
export async function openFile({ send, el, head, current, words = WORDS, keyPart, bare, fallback, noKey, get: fetched, gone = () => false, keep, opened, more, top, mine = async () => null, pressed, focus, as: agentBefore, keyPicture, state, record = null, unsigned = false, forPerson = false }) {          // forPerson: the picture with the key was sealed for a person          // record: of a signed file (issue 410), checked before anything is shown
    const sealed = keyPart && send.link.parseKeyPart(keyPart)?.sealedKey, needsKey = !keyPart && !bare
    let needsWho = false; if (sealed) try { needsWho = send.secret.inspect(send.secret.fromText(sealed)).opens === 'person' } catch { /* damaged: unlock.js says so */ }
    const field = h('input', { id: 'key', type: 'text', class: 'mono', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', onkeydown: e => { if (e.key === 'Enter') openIt() } }), place = h('div', { id: 'unlock' })
    const press = button('Open it', openIt, '', { id: 'get' }), pressRow = row(press)
    let key = null, plain = false, came = null, agent = agentBefore ?? null                               // agent: the test agent whose key opened it, for a demo
    pressRow.id = 'get-row'; pressRow.classList.toggle('hidden', !!sealed)
    head(TITLE, sealed ? '' : words)                           // with a locked key, unlock.js says what it needs
    if (needsKey) return askKey()
    el.box.replaceChildren(...[needsWho && h('h2', { class: 'o-hide' }, WHO), top, place, pressRow, more].filter(Boolean))

    /** The link has only the address of the file: a picture brings the key (issue 418). */
    async function askKey() { (await import('./file-key.js')).askKey({ el, head, current, words, field, place, pressRow, more, keyPicture, state, gone, focus: pressed || focus }) }
    async function openIt() {
        const typed = field.value.trim().replace(/^.*\//, '')        // the whole link, or the slash too, is what people copy
        if (press.disabled) return
        if (needsKey && !typed) { noKey(); field.focus(); return }
        press.disabled = true
        try {
            let use = needsKey ? typed : key
            if (needsKey && send.link.parseKeyPart(typed)?.sealedKey) { const open = await unlockKeyPart({ send, box: place, keyPart: typed }); if (!current()) return; use = open.keyString; agent = open.as ?? agent; if (open.record) { record = open.record; came = open.card; plain = true } }          // the key as text can be encrypted too
            const got = await fetched(use)
            if (!current()) return
            let signed = null, back = null
            if (record) {          // a record that does not fit means that something was changed: the file is not shown
                const m = await import('./signed.js'), s = await m.checkFile(send, record, { stored: plain ? got.bytes : got.stored, name: got.filename, as: agent, card: came }); if (!current()) return          // plain: signed as it is, inside the seal of its picture (#882)
                if (s.state === 'bad') throw Object.assign(new Error(`This file is not shown. ${s.problem} Something was changed on its way: ask the sender for it again.`), { code: 'ESIGNED' })
                signed = m.fromLine(h, s, 'Your key opened it, in this browser. ', agent); back = await m.under(h, send, s); if (!current()) return
            } else if (unsigned && needsWho) signed = h('div', { id: 'signed-by', 'data-state': 'none', class: 'sg-warn' }, h('p', {}, h('strong', {}, 'Encrypted for your key. It is not signed, so it does not prove who sent it.')))          // a file inside a picture, for one person: what the page says is what is signed
            const name = plainName(got.filename), look = await lookAt(got.bytes, name, { forOne: needsWho || forPerson }),          // sealed for a person: a zip may hold their words (#844)
                demo = agent && await import('./as-agent.js')          // the two sides of a demo, only for a test agent
            if (!current()) return look.close()
            const area = agent ? null : await mine().catch(() => null); if (!current()) return look.close()          // a file opens without that line too
            show(got, name, look, demo, area); if (signed) el.box.prepend(signed); if (back) el.box.append(back)
            opened()
        } catch (e) {
            if (!current()) return
            if (gone(e)) { el.box.replaceChildren(); head('This link opens nothing', '') }
            failed(el.prog, e); press.disabled = false; press.focus()
        }
    }
    function show({ bytes, size, last }, name, look, demo, area) {
        const file = name || (look.type === 'text/plain' ? fallback.replace(/\.bin$/, '.txt') : fallback), say = (text, kind) => status(el.prog, text, kind)
        const ask = e => { e.preventDefault(); e.returnValue = '' }, saved = () => removeEventListener('beforeunload', ask)          // this link opens nothing any more, so the browser asks before the only copy is gone (issue 399)
        if (last && !agent) addEventListener('beforeunload', ask)
        keep(() => { saved(); look.close() })
        const title = head('Here it is', '')
        const says = notesOf(look), once = last && h('p', { class: 'sg-warn', id: 'last-time' }, 'This link does not open again. Save the file now if you want to keep it.')
        const row = !agent && saveRow({ bytes, file, type: look.type, say, label: look.all ? 'Save all' : 'Save the file', saved })
        const seen = [
            look.node && !agent && (look.node.tagName === 'IMG' ? larger(look.node) : look.node),
            ...says.near ].filter(Boolean), side = [
            agent && h('h2', { class: 'o-hide' }, WHO),
            agent ? demo.bothSides(agent, demo.agentFile(file, bytes, look.node), demo.lockedFile(size), 'file')
                : h('p', { id: 'got', class: look.node ? 'file-name' : 'file-name file-name--large' }, h('strong', {}, file), h('span', { class: 'muted' }, `${look.kind}, ${bytesLabel(bytes.length)}`)),
            ...says.after,
            once,
            row,
            area,
            h('p', { class: 'send-one' }, h('a', { href: '/send/', target: '_blank', rel: 'noopener' }, 'Send one yourself')),          // a new tab: what stands here would be lost
        ].filter(Boolean)
        el.box.replaceChildren(...look.node && !agent && !look.all ? [h('div', { class: 'o-opened' }, h('div', { class: 'o-seen' }, seen), h('div', { class: 'o-side' }, side))] : [...seen, ...side])          // side by side on a wide screen (open.css)
        if (row && !look.all) import('./photo-said.js').then(m => m.under(bytes, file, row, el.box, { forOne: needsWho || forPerson })).catch(() => {})          // a photo that says where it was taken (#450)
        status(el.prog, `It is open: ${file}, ${look.kind}, ${bytesLabel(bytes.length)}.`, 'ok')
        title.focus({ preventScroll: true }); title.scrollIntoView({ block: 'nearest' })
    }

    if (!keyPart) { if (pressed) await openIt(); else if (focus) press.focus(); return }
    const { keyString, asked, as, record: inside = null, card = null, plain: asIs = false } = await unlockKeyPart({ send, box: place, keyPart })
    if (!current()) return
    key = keyString; agent = as ?? agent; if (inside) { record = inside; came = card; plain = asIs }
    if (sealed) head(TITLE, asked ? words : 'It is encrypted for you. It opens in your browser.')
    pressRow.classList.remove('hidden')
    if (asked || pressed) await openIt()                       // the press was the one that opened the key, or it came before our code
    else if (focus) press.focus()
}

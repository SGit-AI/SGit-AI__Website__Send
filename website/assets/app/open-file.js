/* open-file.js: the card of one file that somebody sent, the same for every kind of link (issue 393): one sentence, one button, and then
 * the file. Nothing is asked of any server before the press, and nothing is saved before the person presses Save. A key that is
 * locked, with a passphrase or for one person, is opened first by unlock.js. What is shown, and what is never shown: file-look.js. */
import { h, bytesLabel, saveAs, button, row, status, failed } from './ui.js'
import { unlockKeyPart } from './unlock.js'
import { bothSides, lockedFile, agentFile } from './as-agent.js'
import { lookAt, plainName } from './file-look.js'

const TITLE = 'Somebody sent you a file', WORDS = 'It is encrypted. It opens in your browser.', WHO = 'Who can open it'        // WHO is for a screen reader, above the two sides of a demo

/** head: writes the title and the sentence of the card. current: is the page still on this link? keyPart: what is after the slash, or nothing. bare: this link needs no key
 *  part (a friendly token). noKey: says that the key is missing. get: fetches and opens it with a key: { bytes, filename, size, last }, where size is what was fetched and last
 *  is true when the link does not open again. gone: does this error mean that the link opens nothing any more? keep: takes a function that puts the file away.
 *  pressed: the person pressed the button before our code was here, so it goes on by itself. focus: the keyboard was on that button.
 *  opened: called when it was really opened. more: something quiet below the button, or nothing. */
export async function openFile({ send, el, head, current, words = WORDS, keyPart, bare, fallback, noKey, get: fetched, gone = () => false, keep, opened, more, pressed, focus }) {
    const sealed = keyPart && send.link.parseKeyPart(keyPart)?.sealedKey, needsKey = !keyPart && !bare
    let needsWho = false; if (sealed) try { needsWho = send.secret.inspect(send.secret.fromText(sealed)).opens === 'person' } catch { /* damaged: unlock.js says so */ }
    const field = h('input', { id: 'key', type: 'text', class: 'mono', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', onkeydown: e => { if (e.key === 'Enter') openIt() } }), place = h('div', { id: 'unlock' })
    const press = button('Open it', openIt, '', { id: 'get' }), pressRow = row(press)
    let key = null, agent = null                               // agent: the test agent whose key opened it, for a demo
    pressRow.id = 'get-row'; pressRow.classList.toggle('hidden', !!sealed)
    head(TITLE, sealed ? '' : words)                           // with a locked key, unlock.js says what it needs
    el.box.replaceChildren(...[...needsKey ? [h('label', { for: 'key' }, 'The key, which travelled separately'), field] : [], needsWho && h('h2', { class: 'o-hide' }, WHO), place, pressRow, more].filter(Boolean))

    async function openIt() {
        const typed = field.value.trim()
        if (press.disabled) return
        if (needsKey && !typed) { noKey(); field.focus(); return }
        press.disabled = true
        try {
            const got = await fetched(needsKey ? typed : key)
            if (!current()) return
            const name = plainName(got.filename), look = await lookAt(got.bytes, name)
            if (!current()) return look.close()
            show(got, name, look)
            opened()
        } catch (e) {
            if (!current()) return
            if (gone(e)) { el.box.replaceChildren(); head('This link opens nothing', '') }
            failed(el.prog, e); press.disabled = false; press.focus()
        }
    }
    function show({ bytes, size, last }, name, look) {
        const file = name || fallback, say = text => status(el.prog, text), files = () => [new File([bytes], file, { type: look.type })]
        const share = async () => { try { await navigator.share({ files: files() }) } catch (e) { if (e.name !== 'AbortError') status(el.prog, 'Your browser did not share it. Save it, and share the saved file.', 'error') } }
        let can = false; try { can = !!navigator.canShare?.({ files: files() }) } catch { /* it cannot */ }
        keep(look.close)
        const title = head('Here it is', '')
        const note = text => h('p', { class: 'muted' }, text), once = last && h('p', { class: 'sg-warn', id: 'last-time' }, 'This link does not open again. Save the file now if you want to keep it.')
        el.box.replaceChildren(...[
            look.node && !agent && look.node,
            look.node?.id === 'file-text' && note('The sender wrote this text, not us.'),
            look.short && note('This is only the beginning. Save the file to read all of it.'),
            agent && h('h2', { class: 'o-hide' }, WHO),
            agent ? bothSides(agent, agentFile(file, bytes, look.node), lockedFile(size), 'file')
                : h('p', { id: 'got', class: look.node ? 'file-name' : 'file-name file-name--large' }, h('strong', {}, file), h('span', { class: 'muted' }, `${look.kind}, ${bytesLabel(bytes.length)}`)),
            look.lies && h('p', { class: 'sg-warn', id: 'lies' }, `Its name ends in .${look.lies}, but it is not a picture. Be careful with it.`),
            !look.node && note('We do not show this kind here. Open it on your device only when you know who sent it.'),
            once,
            !agent && row(button('Save', () => { saveAs(bytes, file, look.type); say(`Saved as ${file}.`) }, '', { id: 'save-file' }), can && button('Share', share, 'secondary', { id: 'share-file' })),
            h('p', { class: 'send-one' }, h('a', { href: '/send/', target: '_blank', rel: 'noopener' }, 'Send one yourself')),          // a new tab: what stands here would be lost
        ].filter(Boolean))
        status(el.prog, `It is open: ${file}, ${look.kind}, ${bytesLabel(bytes.length)}.`, 'ok')
        title.focus({ preventScroll: true }); title.scrollIntoView({ block: 'nearest' })
    }

    if (!keyPart) { if (pressed && !needsKey) await openIt(); else if (pressed) field.focus(); else if (focus) press.focus(); return }
    const { keyString, asked, as } = await unlockKeyPart({ send, box: place, keyPart })
    if (!current()) return
    key = keyString; agent = as ?? null
    if (sealed) head(TITLE, asked ? words : 'It is encrypted for you. It opens in your browser.')
    pressRow.classList.remove('hidden')
    if (asked || pressed) await openIt()                       // the press was the one that opened the key, or it came before our code
    else if (focus) press.focus()
}

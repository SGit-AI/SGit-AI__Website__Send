/* who.js: "Who can open it?" on /send/. Whoever has the link, whoever also knows a passphrase, or one person with their key.
 * read() gives what lock.js needs. The passphrase and the pasted key stay in this page: nothing here stores or sends them. */
import { $, $$, h, copy } from './ui.js'
import { recipientFrom } from './lock.js'

const ASK = page => `Please open ${page} and make your key there. Then send me the link that the page shows you. With it I can send you something that only you can open.`
const EASY = 'This is too easy to guess. Somebody who has the link can let a program try millions. Use the words that we make.'

/** The longer text that two people compare. compare is a part of who.js's recipient: { publicKey, fingerprint, label, compare }. */
export const compareLine = to => h('p', {}, 'Compare this: ', h('strong', { class: 'mono compare' }, to.compare))

export function whoCanOpen({ send, onChange }) {
    const words = $('#phrase'), shown = $('#phrase-show'), note = $('#phrase-note'), box = $('#their-key'), said = $('#their-key-says')
    let made = '', recipient = null, latest = 0, refused = false

    const opens = () => $('input[name=who]:checked').value
    function draw() {
        for (const name of ['open', 'passphrase', 'person']) $(`#who-${name}`).classList.toggle('hidden', opens() !== name)
        if (opens() === 'passphrase' && !words.value) make()
        onChange()
    }
    $$('input[name=who]').forEach(r => r.addEventListener('change', draw))

    const say = (field, out, kind, ...what) => {
        out.replaceChildren(...what); out.className = 'field-says ' + kind
        if (kind === 'error') field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid')
    }
    /** An error that the person sees at the field already. */
    const stop = field => { field.focus(); throw Object.assign(new Error('see the field'), { shown: true }) }

    // ---------- the passphrase ----------
    const easy = text => new Set(text.toLowerCase().split(' ')).size < 5 && !(text.length >= 16 && new Set(text).size >= 10)
    function look(show) { words.type = show ? 'text' : 'password'; shown.textContent = show ? 'Hide' : 'Show' }
    function make() { made = send.friendly.randomWords(6).join(' '); words.value = made; look(true); say(words, note, '') }
    $('#phrase-make').addEventListener('click', make)
    shown.addEventListener('click', () => look(words.type === 'password'))
    words.addEventListener('input', () => say(words, note, '', words.value && words.value !== made ? 'Words that a person chooses are easier to guess than random ones.' : ''))

    // ---------- one person ----------
    /** The one place where the recipient comes from. A list of contacts can call it with { publicKey, fingerprint, label, compare } of its own. */
    function setRecipient(r) {
        recipient = r
        say(box, said, 'ok', 'This is the key ', h('strong', { class: 'mono', id: 'their-print' }, r.fingerprint), r.label ? ` of ${r.label}` : '',
            '. ', compareLine(recipient), 'Ask the person to read theirs to you, on a call for example. If it is not the same, do not send.')
    }
    async function take() {
        const mine = ++latest
        recipient = null
        if (!box.value.trim()) return refused || say(box, said, '')                         // after a private key the box is empty because we emptied it
        refused = false
        try {
            const r = await recipientFrom(send, box.value)
            if (mine === latest) setRecipient(r)
        } catch (e) {
            if (mine !== latest) return
            if (e.code === 'EPRIVATE') { box.value = ''; refused = true }                   // it does not belong here, and we do not keep it
            say(box, said, 'error', e.code === 'EPRIVATE' ? 'That was a private key. We took it out of the box and kept nothing. A private key is only for its owner. Ask for the public key, or for their link.' : e.code ? e.message : 'We could not read this key.')
        }
    }
    box.addEventListener('input', take)
    const message = $('#ask-text')
    message.value = ASK(`${location.origin}/keys/`)
    $('#ask-copy').addEventListener('click', e => copy(message.value, e.currentTarget))

    return {
        opens, setRecipient,
        /** What lock.js takes. When something is missing it says so at the field, and throws an error with shown: true. */
        async read() {
            if (opens() === 'open') return { opens: 'open' }
            if (opens() === 'passphrase') {
                const phrase = send.secret.tidy(words.value), ours = phrase === made
                if (!phrase || (!ours && easy(phrase))) { say(words, note, 'error', phrase ? EASY : 'Type a passphrase, or let us make one.'); stop(words) }
                return { opens: 'passphrase', passphrase: phrase, made: ours }
            }
            if (!recipient && box.value.trim()) await take()
            if (!recipient) { if (!said.textContent) say(box, said, 'error', 'Paste their key or their link first. If you do not have it, ask them for it.'); stop(box) }
            return { opens: 'person', to: recipient }
        },
        /** Somebody's link brought a person here: #to.… Gives the recipient, or null when the link is damaged. */
        async choose(text) {
            $('input[name=who][value=person]').checked = true
            box.value = text; draw(); await take()
            return recipient
        },
        /** After a send the words are used up. The person stays, because the next thing is often for them too. */
        clear() { if (!words.value) return; words.value = made = ''; say(words, note, '', opens() === 'passphrase' ? 'Used, and gone from this box. Make other words for the next one.' : '') },
    }
}

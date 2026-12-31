/* who.js: "Who can open it?" on /send/, and on /keys/access-card/ without the first way. Whoever has the link or the picture, whoever also knows a passphrase, or one person with their key.
 * read() gives what lock.js needs. The passphrase and the pasted key stay in this page: nothing here stores or sends them. */
import { $, $$, h, askFirst, button, fileDrop, forFriend } from './ui.js'
import { recipientFrom } from './lock.js'
import { easy } from '../secret/given.mjs'
import { inPicture, isPicture } from './picture.js'
import { unread } from './picture-wrong.js'
import { allContacts, asRecipient, named, keepContact, changedKey, keepBoth, lookAlikes, alikeWarning, testAgent, testWarning, NOT_COMPARED } from './people.js'
import { accountNow } from './api.js'          // after people.js, which loads it: the order of the modules stays

const ASK = page => `Please open ${page} and make your key there. Then send me the picture with the public key that the page shows you. With it I can send you something that only you can open.`
const EASY = 'This is too easy to guess. Somebody who gets what you send can let a program try millions. Use the words that we make.'

/** The longer text that two people compare. compare is a part of who.js's recipient: { publicKey, fingerprint, label, compare }. */
/** The number to compare. textOnly: it is the number of the key alone, because only its text came; with a card the owner sees another one first, so it is said under its own words (#833, note 24). */
export const TEXT_ONLY = 'For somebody who has only the text of this key, compare this:'
export const compareLine = to => h('p', {}, to.textOnly && !to.known ? TEXT_ONLY : 'Compare this:', ' ', h('strong', { class: 'mono compare' }, to.compare))

/** What the person has to know about who can open it, for the result of /send/ and of /keys/access-card/. how: what who.read() gave. thing: what they hand over. under: it stands under a title that says it already. */
export function whoLine(how, thing = 'link', { under = false } = {}) {
    if (how.opens === 'passphrase') return withWords(how, thing, under)
    if (how.opens === 'person' && testAgent(how.to.fingerprint)) return testWarning(how.to.fingerprint)
    if (how.opens === 'person') return h('div', { class: 'sg-note' },
        how.to.known && !how.to.compared && h('p', { class: 'not-compared' }, NOT_COMPARED),
        h('p', {}, h('strong', {}, 'Only the owner of the key ', h('span', { class: 'mono' }, how.to.fingerprint), how.to.label ? ` (${how.to.label})` : '', ' can open it.'), ' Nobody else can, and we cannot. They open it in the browser that has their key.'),
        compareLine(how.to))
    if (thing !== 'link') return h('p', { class: 'sg-warn' }, h('strong', {}, `This ${thing} is the secret.`), ' Whoever has it can read it. Give it only to the right person.')
    return h('p', {}, 'Whoever has this link can open it. Give it only to the right person.')
}

/** The words that we made are on this page only, and what they open may be in a chat already. So the browser asks before they are gone, until the person says that they told them. */
function withWords({ made, passphrase }, thing, under) {
    let told = false
    const keeps = h('p', { role: 'status' }, 'This page does not keep it.'), yes = made && button('I have told them', () => { told = true; keeps.textContent = 'Good. You can close this page.'; keeps.tabIndex = -1; keeps.focus(); yes.remove() }, 'secondary', { id: 'told-them' })
    const box = h('div', { class: 'sg-warn' },
        h('p', {}, under ? '' : h('strong', {}, 'Now tell them the passphrase, another way. '), `On a call or in person, and not in the same chat as the ${thing}. Whoever has both can open it.`),
        made ? h('p', { class: 'words', translate: 'no' }, passphrase) : h('p', {}, 'It is the passphrase that you typed.'),
        keeps, made && h('p', { class: 'row-actions' }, yes))
    if (made) askFirst(box, () => told)
    return box
}

export function whoCanOpen({ send, onChange, onEdit = () => {}, onText = () => {}, answers = false }) {          // onText: a message typed into the box for a key goes to the message (Issues__Send #844). answers: see swap.js inField          // onEdit: the words or the key are others now (issue 406)
    const words = $('#phrase'), shown = $('#phrase-show'), note = $('#phrase-note'), box = $('#their-key'), said = $('#their-key-says')
    const pick = $('#contact'), keepBox = $('#keep-them'), keepName = $('#keep-name'), keepSays = $('#keep-says'), picture = $('#their-picture')
    const chosen = $('#to-chosen'), ways = [$('#key-ways'), $('#key-ways-more')]
    let card = null          // the key card that came with the key from another page ("Try it" on Keys), checked before it is used (#833)
    let made = '', recipient = null, latest = 0, refused = false, waiting = null, people = [], ours = [], along = null, from = '', loaded = null

    const opens = () => $('input[name=who]:checked').value
    function draw() {
        // Keep the quote notice above the chooser in step with More choices, even when folded.
        for (const note of $$('[data-quote-for]')) note.hidden = note.dataset.quoteFor !== opens()
        for (const name of ['open', 'passphrase', 'person']) $(`#who-${name}`).classList.toggle('hidden', opens() !== name)
        if (opens() === 'passphrase' && !words.value) make()
        if (opens() === 'person') loaded ??= loadPeople()                       // not before: a visit that needs no contacts leaves nothing in the browser
        onChange()
    }
    $$('input[name=who]').forEach(r => r.addEventListener('change', draw))
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && loaded && opens() === 'person') loaded = loadPeople() })          // back from adding somebody in the other tab (Issues__Send #950): they are in the list, and what was typed here is still here

    const say = (field, out, kind, ...what) => {
        out.replaceChildren(...what); out.className = 'field-says ' + kind
        if (kind === 'error') field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid')
    }
    /** An error that the person sees at the field already. */
    const stop = field => { field.focus(); throw Object.assign(new Error('see the field'), { shown: true }) }

    // ---------- the passphrase ----------
    function look(show) { words.type = show ? 'text' : 'password'; shown.textContent = show ? 'Hide' : 'Show' }
    function make() { made = send.friendly.randomWords(6).join(' '); words.value = made; look(true); say(words, note, ''); onEdit() }
    $('#phrase-make').addEventListener('click', make)
    shown.addEventListener('click', () => look(words.type === 'password'))
    words.addEventListener('input', () => { say(words, note, '', words.value && words.value !== made ? 'Words that a person chooses are easier to guess than random ones.' : ''); onEdit() })

    // ---------- one person ----------
    /** The one place where the recipient comes from: { publicKey, fingerprint, label, compare }, and for a contact also known and compared. */
    function setRecipient(r) {
        recipient = r
        const test = testWarning(r.fingerprint), agent = !r.known && ours.find(p => p.fingerprint === r.fingerprint)          // one of our agents: nobody can call it (#963)
        say(box, said, 'ok', test || '', r.warn || '', r.known && alikeWarning({ fingerprint: r.fingerprint }, lookAlikes(people, { name: r.label, fingerprint: r.fingerprint })) || '', 'This is the key ', h('strong', { class: 'mono', id: 'their-print' }, r.fingerprint), r.label && (r.known || !r.named) ? ` of ${r.label}` : '',
            '. ', r.known ? '' : r.named || '', !test && r.known && !r.compared ? h('strong', { class: 'not-compared' }, NOT_COMPARED + ' ') : '', ...(test ? [] : r.offer && !r.known ? [r.offer] : [compareLine(recipient), r.compared ? 'You compared it with them.' : r.pair ? 'Read it to each other, on a call for example. They see the same number beside your name in their contacts. If it is not the same, do not send. Somebody may be in between, or one of you has made a new key: swap again.' : agent ? 'Our agent published this key itself, on GitHub, and it came with this page.' : 'Ask the person to read theirs to you, on a call for example. If it is not the same, do not send.']))
        pick.value = r.known ? r.fingerprint : ''
        shut(!!r.known, r.label)
        keepBox.classList.toggle('hidden', !!r.known); keepSays.replaceChildren(); keepSays.className = 'field-says'; keepName.value = testAgent(r.fingerprint) || (agent ? agent.name : r.card ? r.label : ''); along?.gone(); along = null; if (agent || r.known) import('./along.js').then(m => m.along(r, said, onEdit)).then(a => { if (recipient === r) { along = a; onEdit() } else a?.gone() }).catch(() => {}); onEdit()
    }
    function nobody() { latest++; along?.gone(); recipient = null; pick.value = ''; keepBox.classList.add('hidden'); shut(false); onEdit() }
    /** A chosen contact closes the question (Issues__Send #844): "To: (name)" and "Change", and no box for a key on the page, where a message could be typed by mistake. */
    function shut(on, name = '') {
        chosen.classList.toggle('hidden', !on); for (const w of ways) w.classList.toggle('hidden', on)
        if (on) $('#to-name').textContent = name
    }
    $('#to-change').addEventListener('click', () => { nobody(); box.value = ''; say(box, said, ''); (people.length ? pick : $('#their-picture-button')).focus() })

    /** The contacts come first, when there are any. Without a place to keep them, pasting a key still works. */
    async function loadPeople() {
        people = await allContacts().catch(() => []); const was = pick.value
        pick.replaceChildren(h('option', { value: '' }, 'Choose somebody'), ...people.map(c => h('option', { value: c.fingerprint }, lookAlikes(people, c).length ? `${c.name} (${c.fingerprint})` : c.name)))
        if (people.some(c => c.fingerprint === was)) pick.value = was          // read again: the one who was chosen stays chosen
        $('#contact-row').classList.toggle('hidden', !people.length); $('#no-contacts').classList.toggle('hidden', !!people.length)
        ours = (await import('./people-to-add.js').then(m => m.PEOPLE, () => [])).filter(p => p.team === 'Send' && p.key && !people.some(c => c.fingerprint === p.fingerprint))          // our agents, each with the key that it published: no need to add them first (Issues__Send #963)
        const short = n => n.replace(/^The (Send )?(agent for )?/, '').replace(/ agent$/, '').replace(/^./, c => c.toUpperCase())          // "Conductor": the heading says whose they are (cl-1.send.design)
        $('#our-agents-list').replaceChildren(...ours.map(p => button(short(p.name), () => { waiting = chooseAgent(p) }, 'secondary', { 'data-agent': p.fingerprint })))
        const agents = $('#our-agents'); agents.classList.toggle('hidden', !ours.length); agents.open = messagesOn()          // open where Messages is set up; closed for those who write to their own person
        if (ours.length) $('#no-contacts').classList.add('hidden')          // it would say the same twice
        $('#their-lock-label').textContent = people.length ? 'Or somebody else: the picture with their public key' : 'The picture with their public key'
    }
    /** Words in the box for a key are somebody's message more often than a key: they are never thrown away, they go to the message (Issues__Send #844). */
    /** A private key, in any of its forms, before anything is moved: as it is, and with the escapes of JSON read (security, #844). */
    const privateIn = t => { const look = x => /-----BEGIN [A-Z ]*PRIVATE KEY/.test(x) || /\bprivate\.[\w-]{20}/.test(x) || (/"kty\\*"\s*:/.test(x) && /"d\\*"\s*:/.test(x)); if (look(t)) return true; try { return look(JSON.stringify(JSON.parse(t))) } catch { return false } }
    const wordy = t => /\s\S+\s/.test(t.trim()) && !/-----BEGIN|#\s*to\./.test(t) && !privateIn(t)
    /** A private key in the box is taken out, and nothing of it is kept or moved. */
    const refuse = () => { box.value = ''; refused = true; say(box, said, 'error', 'That was a private key. We took it out of the box and kept nothing. A private key is only for its owner. Ask for the picture with their public key.') }
    function rescue() { const t = box.value; if (!t.trim() || recipient || refused) return; if (privateIn(t)) return refuse(); if (wordy(t)) onText(t) }
    async function choosePerson(fingerprint) {
        rescue(); nobody(); box.value = ''; say(box, said, '')
        const mine = latest, c = people.find(p => p.fingerprint === fingerprint)
        if (!c) return null
        pick.value = fingerprint
        try { const r = await asRecipient(send, c); if (mine === latest) setRecipient(r) } catch (e) { if (mine === latest) say(box, said, 'error', e.message) }
        return recipient
    }
    pick.addEventListener('change', () => { waiting = choosePerson(pick.value) })
    const messagesOn = () => { try { return !!accountNow()?.storage.getItem('send.sgit.ai.feedback') } catch { return false } }          // feedback/setup.mjs KEY, in the storage of this tab's persona (feedback/page.mjs): this persona is set up for Messages (cl-1.send.design)
    /** One press on one of our agents: its published key goes the way of a pasted key, and the question closes with its name. */
    async function chooseAgent(p) {
        rescue(); box.value = p.key; await take('our agents'); if (recipient?.fingerprint === p.fingerprint) shut(true, p.name)
        return recipient
    }

    /** The picture of their key: chosen, dropped, or pasted anywhere on the page. A picture of a private one is not kept, as a pasted text is not. */
    fileDrop($('#their-picture-button'), picture, lookAt)
    setTimeout(() => { if (picture.files.length) lookAt([...picture.files]) })            // on a slow phone it can be chosen before this code is here
    document.addEventListener('paste', e => {
        const files = [...e.clipboardData?.files ?? []], file = $('input[name=what]:checked')?.value === 'file'
        if (opens() !== 'person' || !files.length || recipient?.known || (file && !e.target.closest?.('#who-person'))) return           // a picture may be the file that is sent; with a contact chosen it always is (Issues__Send #844)
        e.preventDefault(); e.stopImmediatePropagation(); lookAt(files)
    })
    function lookAt([file, ...more]) {
        picture.value = ''
        if (more.length || !isPicture(file)) { nobody(); box.value = ''; return say(box, said, 'error', more.length ? 'That was more than one file. Choose one picture.' : 'That is not a picture. Choose the picture with their public key, or paste their key as text.') }
        rescue(); nobody(); box.value = ''; say(box, said, '', 'Looking at the picture, in this browser…')
        const mine = latest
        waiting = inPicture(file).then(found => {
            if (mine !== latest) return
            if (found.kind === 'public-key') { box.value = found.text; return take('a picture') }
            if (found.kind === 'card' || found.kind === 'answer') return takeCard(found, mine)
            say(box, said, 'error', found.kind === 'private-key' ? 'That was a picture of a private key. We kept nothing. A private key is only for its owner. Ask for the picture of the public key.' : found.kind === 'access-key' ? 'This is an access key for sending files, and not the public key of a person. Ask for the picture of their public key.' : found.kind === 'file' ? 'This is the key of a file that somebody sent, and not the public key of a person. Ask for the picture of their public key.' : 'There is a secret in this picture, and not a key.')
        }, e => { if (mine === latest) say(box, said, 'error', unread(e, 'no key')) })
    }

    /** A key card, or an answer to one: swap.js reads it (#831) */
    async function takeCard(found, mine) {
        let got; try { got = await (await import('./swap.js')).inField(send, found, answers) } catch (e) { if (mine === latest) say(box, said, 'error', e.message); return }
        if (mine !== latest) return
        if (got.says) return say(box, said, 'error', ...got.says)
        from = 'a key card'; const known = await named(got.r); await loaded
        if (mine === latest) setRecipient({ ...(known.known ? known : got.r), warn: got.warn })
    }

    async function keepThem(both = false) {
        if (!recipient || recipient.known) return
        const r = recipient
        try {
            const c = await keepContact(send, r, { name: keepName.value, from, both, card: r.card ?? null })
            await loadPeople()
            if (recipient === r) { box.value = ''; setRecipient({ ...r, label: c.name, known: true, compared: false }) }
        } catch (e) {
            keepSays.replaceChildren(...(e.code === 'ENAME' ? [...changedKey(e, r.fingerprint), h('p', {}, 'We did not keep it. Type another name to have both, or go to ', h('a', { href: '/contacts/' }, 'your contacts'), ' to change the key.'), keepBoth(keepName.value, () => keepThem(true))] : [e.message]))
            keepSays.className = 'field-says error'
            keepName.focus()
        }
    }
    $('#keep-button').addEventListener('click', () => keepThem())
    keepName.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); keepThem() } })          // and not the whole form

    async function take(where) {
        nobody()
        const mine = latest
        if (!box.value.trim()) return refused || say(box, said, '')                         // after a private key the box is empty because we emptied it
        refused = false
        from = where ?? (/#\s*to\./.test(box.value) ? 'their link to receive' : 'a pasted key')
        try {
            const base = await recipientFrom(send, box.value), alone = base.compare, given = card; card = null
            const r = await named(base); r.textOnly = !r.known && r.compare === alone          // only the text of a key that is no contact: the number of the key alone, said so; a contact's number is the one beside its name
            if (given) try { const read = await (await import('../secret/key-card.mjs')).readCard(Uint8Array.from(atob(given.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); if (await send.keys.fingerprint(read.encryptKey) === r.fingerprint) { r.compare = read.compare; r.textOnly = false } } catch { /* a card that does not read: the key alone, said so */ }
            await loaded                                                                    // the names of the others, to say when two look the same
            if (mine === latest) setRecipient(r)
        } catch (e) {
            if (mine !== latest) return
            if (e.code === 'EPRIVATE') { box.value = ''; refused = true }                   // it does not belong here, and we do not keep it
            const words = e.code !== 'EPRIVATE' && wordy(box.value)
            say(box, said, 'error', e.code === 'EPRIVATE' ? 'That was a private key. We took it out of the box and kept nothing. A private key is only for its owner. Ask for the picture with their public key.' : e.code ? e.message : 'We could not read this key.',
                ...(words ? [' ', button('This is my message: move it', () => { const t = box.value; if (privateIn(t)) return refuse(); box.value = ''; say(box, said, ''); onText(t) }, 'secondary', { id: 'move-message' })] : []))
        }
    }
    box.addEventListener('input', () => { waiting = take() })
    const message = $('#ask-text')
    const ask = () => { message.value = forFriend(ASK(`${location.origin}/keys/`)) }; ask(); document.addEventListener('sg-words', ask)          // the words of another language can come after this. The address has no language: the page that it opens follows the browser of whoever reads it (#988)
    $('#ask-copy').addEventListener('click', async () => { const says = $('#ask-copied'); says.textContent = ''; try { await navigator.clipboard.writeText(message.value); says.textContent = 'Copied. Paste it in a chat or an e-mail to them.' } catch { message.focus(); message.select(); says.textContent = 'Not copied: this browser did not let the page do it. The message is selected: copy it.' } })

    return {
        opens,
        /** The same as read(), for the picture that is made while somebody types: it says nothing and stops nobody. words: '' when they are missing or too easy. person: null when there is no key yet. */
        now() {
            const phrase = send.secret.tidy(words.value)
            return opens() === 'open' || opens() === 'pair' ? { words: null } : opens() === 'passphrase' ? { words: phrase === made || !easy(phrase) ? phrase : '' } : { words: null, person: recipient && { along: !!along?.on(), to: recipient.publicKey, print: recipient.fingerprint, name: testAgent(recipient.fingerprint) || '' } }
        },
        /** What read() would give now, or null while something is missing. It says nothing and stops nobody. */
        how() {
            const { words: phrase, person } = this.now()
            return opens() === 'person' ? person && { opens: 'person', to: recipient, along: !!along?.on() } : opens() === 'open' ? { opens: 'open' } : opens() === 'pair' ? { opens: 'pair' } : phrase ? { opens: 'passphrase', passphrase: phrase, made: phrase === made } : null
        },
        /** A page for one job has this answer chosen already. */
        start(kind) { ($(`input[name=who][value=${kind}]`) ?? $('input[name=who][value=open]')).checked = true; draw() },          // the passphrase is no choice any more (Issues__Send #522 e): a page that asks for it gets the picture with its key
        /** What lock.js takes. When something is missing it says so at the field, and throws an error with shown: true. */
        async read() {
            if (opens() === 'open') return { opens: 'open' }
            if (opens() === 'pair') return { opens: 'pair' }
            if (opens() === 'passphrase') {
                const phrase = send.secret.tidy(words.value), ours = phrase === made
                if (!phrase || (!ours && easy(phrase))) { say(words, note, 'error', phrase ? EASY : 'Type a passphrase, or let us make one.'); stop(words) }
                return { opens: 'passphrase', passphrase: phrase, made: ours }
            }
            await waiting
            if (!recipient) { if (!said.textContent) say(box, said, 'error', 'Give this page the picture with their public key first, or their key as text. If you do not have it, ask them for it.'); stop(box) }
            return { opens: 'person', to: recipient, along: !!along?.on() }
        },
        /** Somebody's public key came with the person: as a note from another page, or in an old link. Gives the recipient, or null when it is damaged. */
        async choose(text, withCard = null) {          // withCard: the card of that key, from Keys (#833)
            $('input[name=who][value=person]').checked = true
            card = typeof withCard === 'string' ? withCard : null; box.value = text; draw(); await (waiting = take())
            return recipient
        },
        /** "Send to them" on /contacts/. Gives the recipient, or null when that contact is not here any more. */
        async contact(fingerprint) {
            $('input[name=who][value=person]').checked = true
            draw(); await loaded
            return waiting = choosePerson(fingerprint)
        },
        /** After a send the words are used up. The person stays, because the next thing is often for them too. */
        clear() { if (!words.value) return; words.value = made = ''; if (opens() === 'passphrase') { make(); say(words, note, '', 'The last words were used. These are new ones, for the next one.') } },      // never an empty box behind "More choices" (issue 385)
    }
}

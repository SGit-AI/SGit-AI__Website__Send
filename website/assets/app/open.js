/* open.js: with a link in the address this page is one card about that one thing, and without one it takes a picture, a link or a text
 * (issues 387 and 393; the look is by cl-2.send.conductor). It opens whatever is after the # on this page: a transfer link (with or without its key), a friendly token,
 * a file in the sender's own Google Drive (open-google.js; open-file.js has the card of every file), a read key (every file of a vault, read only) or a vault key. When the key is locked, unlock.js opens it first, with a
 * passphrase or with the private key of this person. A secret is taken here too: from a picture, from a block of text, or from an old link, which nobody
 * can make any more (issue 299). An access key in a picture is asked about by access-take.js (issue 343). For one person it opens here, where their key is. With a passphrase or no lock it goes on to /secret/, which can talk
 * to nobody (issue 315, ../secret/pass-on.mjs). It is not put in the address. Nothing is uploaded; opening needs no token. */
import { loadApi, settings } from './api.js'
import { $, h, bytesLabel, saveAs, copy, button, row, status, failed, helpLink, noAnswer } from './ui.js'
import { goTo } from '../for.js'
import { unlockKeyPart, unlockSecret } from './unlock.js'
import { bothSides, onlyLocked } from './as-agent.js'
import { testAgent } from './people.js'
import { parseGoogleLink } from './google.js'
import { openGoogle } from './open-google.js'
import { openFile } from './open-file.js'
import { isPicture, inPicture, unread, ask, about } from './picture.js'
import { earn } from './badge-keep.js'
import { quietLine } from './badge-shelf.js'
import { count as tally } from '../obs/count.js'
import { leaveNote, takeNote, small } from '../secret/pass-on.mjs'
import { given as inside, filesIn, fromData, mayHold } from '../secret/given.mjs'

const early = $('#early'), form = $('#manual-form')      // what was pressed before this code was here: open-first.js marked it
const send = await loadApi().catch(e => { early.remove(); status($('#progress'), ''); throw e })
const cfg = settings(send)
const el = { box: $('#open-box'), prog: $('#progress'), manual: $('#manual'), form }
/** What the page is about when it is in the address: one card and nothing beside it. For everything else, the box for a new one stays. */
const LINKS = ['transfer', 'friendly', 'read-key', 'vault-key']
/** The two forms of the page: about one link, or for whatever somebody has. */
const about1 = on => document.documentElement.classList.toggle('o-link', on)
/** The title and the sentence of the card. Gives the title. */
const head = (title, words) => { $('#link-title').textContent = title; $('#link-words').textContent = words; $('#link-words').hidden = !words; return $('#link-title') }

/** The picture that was given stands large in the box while it is read and opened. It is drawn here, and goes with the next one. */
const chosen = $('#open-picture')                          // its label is the button, so it opens with no script
const given = $('#given'), another = $('#another'); let drawn = 0
another.addEventListener('click', () => { round++; forget(); showGiven(); newBadges(); el.box.replaceChildren(); status(el.prog, ''); history.replaceState(null, '', location.pathname); chosen.focus() })
async function showGiven(file) {
    const mine = ++drawn; given.hidden = another.hidden = true; given.width = given.height = 0; el.form.classList.remove('o-has')
    if (!file) return
    const picture = await createImageBitmap(file).catch(() => null)
    if (!picture || mine !== drawn) return picture?.close()
    const k = Math.min(1, 900 / picture.width); given.width = Math.round(picture.width * k); given.height = Math.round(picture.height * k)
    given.getContext('2d').drawImage(picture, 0, 0, given.width, given.height); picture.close(); given.hidden = another.hidden = false; el.form.classList.add('o-has')
}
const newBadges = quietLine(el.box)
/** A badge for a file that somebody sent. What this browser sent itself does not count. Never for a secret: there this page says that it keeps nothing. */
const openedFile = (own, current) => { if (current() && !cfg.ring.list().some(own)) newBadges(earn('opened-one')) }
/** What a person means: a link from a chat often has a full stop or a bracket at its end, or words around it. No link of ours ends in such a sign, but for "g.", a link to Google with nothing after it. */
const tidy = text => { const link = text.replace(/^[^]*#/, '#').split(/\s/)[0].replace(/(?:%[0-9a-f]{2}|[^\w-])+$/i, ''); return link === '#g' ? '#g.' : link }
let round = 0                                              // a slow answer for an earlier link says nothing any more
let forget = () => {}                                      // takes an opened secret out of the page and out of memory, and gives the address of an opened picture back
let pressed = false                                        // the next link was pasted here, and the person pressed Open
let before = { pressed: early.dataset.pressed === 'yes', focus: early.contains(document.activeElement) }; early.remove()          // for the link that the page came with, and for no other one
addEventListener('pagehide', () => forget())
/** What one link may say on the page: nothing, once another one was opened after it. */
const voice = current => ({ say: (text, kind) => { if (current()) status(el.prog, text, kind) }, fail: err => { if (current()) failed(el.prog, err) } })

const missing = text => { $('#manual-says').textContent = text; if (text) { el.manual.setAttribute('aria-invalid', 'true'); el.manual.focus() } else el.manual.removeAttribute('aria-invalid') }
el.manual.addEventListener('input', () => missing(''))
el.form.addEventListener('submit', e => {
    e.preventDefault()
    const typed = el.manual.value.trim(), part = typed.includes('#') ? tidy(typed).slice(1) : typed, sealed = lockedText(typed)
    if (sealed) return give(sealed)
    if (!part) return missing(typed ? 'This link has nothing after the #. Paste the whole link.' : 'Paste a link or encrypted text first.')       // and an answer that is open already stays
    if (!typed.includes('#') && /^(https?:|send\.sg)/i.test(typed)) return missing('This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link.')
    pressed = true; const before = location.hash; location.hash = '#' + part
    if (location.hash === before) run()                    // the same link again. Any other one is a hashchange, and that runs it
})
window.addEventListener('hashchange', () => run())
/** An old link for one person that was pasted on /secret/ comes as a note. One that /secret/ never came to read is only removed. */
/** And the picture of one that was given to /secret/, small, so that it stands here too. */
const passed = () => takeNote(['person'])
const fromNote = ({ sealed, picture }) => { const file = picture && fromData(picture); if (!file) return run(sealed, 'link'); showGiven(file); run(sealed, 'picture') }
window.addEventListener('pageshow', e => { const note = e.persisted && passed(); if (note) fromNote(note) })
const note = passed()
if (note && location.hash.length < 2) fromNote(note); else run()

/** The locked text of a secret, with other words around it or not, or null. The locked key of a file looks like it, and is a link. */
function lockedText(text) {
    const kind = send.link.parseFragment(text).kind
    return ['secret', 'unknown'].includes(kind) && !parseGoogleLink(text) ? send.link.findSecret(text) : null
}
/** Opens it from here, and leaves the address clean: nobody copies a secret out of it. */
function give(sealed) { el.manual.value = ''; history.replaceState(null, '', location.pathname); run(sealed) }

// ---------- a secret as a picture: chosen, dropped anywhere, or pasted. And its text: pasted or dropped anywhere ----------
const fromInput = () => { const files = [...chosen.files]; chosen.value = ''; if (files.length) picture(files) }
chosen.addEventListener('change', fromInput)
const field = e => !!e.target.closest?.('input:not([type=file]), textarea')
document.addEventListener('dragover', e => { if (mayHold(e.dataTransfer, field(e))) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; document.body.classList.add('o-dropping') } })
for (const over of ['dragleave', 'drop']) document.addEventListener(over, () => document.body.classList.remove('o-dropping'))
document.addEventListener('drop', e => { if (mayHold(e.dataTransfer, field(e)) && !(e.dataTransfer.files.length && e.target.closest('input[type=file]'))) { e.preventDefault(); takeGiven(inside(e.dataTransfer)) } })
/** See ../secret/given.mjs. */
async function takeGiven(got) { const files = await filesIn(got), sealed = got.sealed || lockedText(got.text); if (files.length) picture(files); else if (sealed) give(sealed); else { status(el.prog, 'There was no picture in that. Save the picture, and choose the saved one.', 'error') } }
document.addEventListener('paste', e => {
    const got = inside(e.clipboardData)
    if (got.files.length || (!field(e) || !got.text) && (got.images.length || got.sealed) || !field(e) && lockedText(got.text)) { e.preventDefault(); takeGiven(got) }
})

if (chosen.files.length) fromInput()                      // chosen before this code was here, on a slow connection
else if (form.dataset.pressed) { status(el.prog, ''); form.requestSubmit() }
delete form.dataset.pressed

async function picture(files) {
    const mine = ++round, tell = (text, help) => { status(el.prog, text, 'error'); if (help) el.prog.append(' ', helpLink(help)) }
    missing(''); forget(); about1(false); showGiven()
    el.box.replaceChildren(); newBadges(); el.manual.value = ''; history.replaceState(null, '', location.pathname)
    if (files.length > 1) return tell('That was more than one file. Choose the one picture that was sent to you.')
    if (!isPicture(files[0])) return tell('That is not a picture. This page opens links, pictures and encrypted text.')
    status(el.prog, 'Reading the picture, in this browser…'); showGiven(files[0])
    await new Promise(ok => setTimeout(ok, 30))            // so that the line above is on the screen
    let found
    try { found = await inPicture(files[0]) } catch (e) { if (mine === round) showGiven(); return mine === round && tell(`${unread(e)} Is it the right one? Open it large in your chat, save it, and choose the saved one. If that does not help, ask for it again, as a file or as text.`, 'picture') }
    if (mine !== round) return
    status(el.prog, '')
    if (found.kind === 'access-key') return (await import('./access-take.js')).takeAccess({ send, box: el.box, sealed: found.sealed, current: () => mine === round }).catch(e => { if (mine === round) failed(el.prog, e) })
    if (found.kind !== 'secret') { const [text, go] = about(found); return ask(el.box, text, [go]) }
    run(send.secret.toText(found.bytes), 'picture')
}

/** from: what is after the # in the address, or the locked text of a secret. noun: what it came from. */
async function run(from = location.hash, noun = from === location.hash ? 'link' : 'text') {
    const mine = ++round, current = () => mine === round, { fail } = voice(current), now = pressed || before.pressed, was = before
    if (noun === 'link') from = tidy(from)
    const parsed = send.link.parseFragment(from), google = parseGoogleLink(from)          // the API does not know a link to Google
    pressed = false; before = {}; missing(''); forget()
    if (noun !== 'picture') showGiven()
    about1(!!google || LINKS.includes(parsed.kind) || (parsed.kind === 'secret' && noun === 'link'))
    el.form.classList.toggle('o-text', noun === 'text')
    el.box.replaceChildren(); newBadges()
    status(el.prog, '')
    const card = { send, el, head, current, keep: f => { forget = f }, pressed: was.pressed, focus: was.focus }
    if (google) return openGoogle({ ...card, pressed: false, focus: was.pressed || was.focus, link: google,          /* a press before our code was here does not count: the card had not said yet that it is Google that gets a visit */
        broken: () => about1(false), opened: () => { tally('share.opened', 'file'); openedFile(e => e.fileId === google.fileId, current) } }).catch(cannot)
    if (parsed.kind === 'empty') return
    if (parsed.kind === 'unknown') return el.box.replaceChildren(h('p', { class: 'sg-danger' }, 'This page does not know that link. It may be damaged or incomplete. Copy the whole link again, or ask the sender for it. ', helpLink('full-link')))     // no part of it is shown: it can hold a key
    if (parsed.kind === 'recipient') return el.box.replaceChildren(h('div', { class: 'sg-note' }, h('p', {}, 'This is somebody\'s public key. With it you can send them something that only they can open.'), h('p', {}, h('button', { class: 'btn', type: 'button', id: 'send-to-them', onclick: () => goTo(parsed.to) }, 'Send them something'))))
    if (parsed.kind === 'private-key') {
        history.replaceState(null, '', location.pathname); el.manual.value = ''
        return el.box.replaceChildren(h('p', { class: 'sg-danger' }, 'That was a private key. It is only for its owner, and it is not a link to open. We took it out of the address and kept nothing.'))
    }
    if (parsed.kind === 'secret') return secret(parsed.sealed, noun, current).catch(err => { if (current()) el.box.replaceChildren(); fail(err) })
    try {
        if (parsed.kind === 'transfer' || parsed.kind === 'friendly') await transfer(parsed, card)
        else if (now) { head('Somebody sent you files', ''); await vault(parsed, current) }
        else {
            head('Somebody sent you files', 'They are encrypted. They open in your browser.')
            const press = button('Open it', () => { press.disabled = true; vault(parsed, current).catch(err => { fail(err); press.disabled = false }) }, '', { id: 'get' })
            el.box.replaceChildren(row(press)); if (was.focus) press.focus()
        }
    } catch (err) { cannot(err) }
    /** The link itself is damaged, so there is nothing to press: the box for a new one comes back. */
    function cannot(err) { if (current() && err.code === 'EDAMAGED') { about1(false); el.box.replaceChildren() } fail(err) }
}

/** A secret: shown at once, because whoever gave the picture wants to read it (Dinis, 24 December 2026). Hide takes it off the screen, and nothing of it is kept. One that needs no key goes on to the page that can talk to nobody. */
async function secret(sealed, noun, current) {
    const place = h('div', { id: 'unlock' }), { opens, ended } = send.secret.inspect(send.secret.fromText(sealed)), person = opens === 'person'
    if (!person && !ended && leaveNote(sealed, noun, noun === 'picture' && small(given))) {
        history.replaceState(null, '', location.pathname)       // an old link is not in the history either
        status(el.prog, 'It opens on our page for secrets, which can talk to nobody. Going there…')
        location.href = '/secret/'; return
    }
    head('Somebody sent you a secret', '')
    if (!ended) el.box.replaceChildren(h('h2', { class: 'o-given-only' }, 'Somebody sent you a secret'), h('p', {}, person ? 'It is encrypted for one person. ' : '', 'Not sure who it is from? Call the person you think sent it, before you open it.'), place)
    const { got, as } = await unlockSecret({ send, box: place, sealed })
    if (!current()) return
    if (got.template === 'access-key') return el.box.replaceChildren(h('p', { class: 'sg-warn' }, 'There is an access key for sending files in this, but it did not come in one of our pictures for that. We did not take it, and we kept nothing. Ask for a new picture.'))
    tally('secret.opened')
    let text = got.text
    const shown = h('pre', { id: 'secret-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': 'The secret' })
    let open = false
    const reveal = button('', () => show(!open), '', { id: 'reveal' }), show = on => { open = on; shown.textContent = on ? text : 'Hidden'; reveal.textContent = on ? 'Hide' : 'Show the secret' }
    forget = () => { forget = () => {}; text = ''; shown.textContent = ''; showGiven(); el.box.replaceChildren(h('p', { class: 'sg-note' }, 'Closed. This page kept nothing. What you got still opens it, until its end date.')) }
    show(true)
    const ways = row(reveal, button('Copy', e => copy(text, e.currentTarget), 'secondary', { id: 'copy-secret' }), button('Close it', () => forget(), 'secondary', { id: 'close-secret' }))
    el.box.replaceChildren(h('h2', {}, 'It is open'), h('p', {}, as ? `The key of ${testAgent(as)} opened it, a test agent. Everybody has that key.` : [person ? 'Your key opened it, in this browser. ' : opens === 'open' ? 'It has no passphrase, so anyone else who has it can read it too.' : '']),
        ...as ? [bothSides(as, [shown, ways], onlyLocked(sealed))] : [shown, ways],
        h('p', { class: 'muted' }, `The sender wrote the text in this box, not us. We cannot say who the sender is. This page keeps nothing.${got.endsAt ? ` Our page opens it until ${got.endsAt.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}, by the clock of your device.` : ''}`))
}

/** What the server says of a link that opens nothing any more, as the code of the error that a download would give. It is asked before anything is offered. */
function over(info) {
    if (info.status === 'deleted') return 'ENOTFOUND'
    const ended = info.is_expired ?? (info.expires_at > 0 && Date.now() > info.expires_at)          // the server's clock, where it tells us
    return ended || info.status === 'exhausted' || (info.max_downloads > 0 && info.download_count >= info.max_downloads) ? 'EGONE' : null
}

/** A file on our server. The server is asked first if the link still opens something: what it says costs no download. */
async function transfer(parsed, card) {
    const { say } = voice(card.current), api = new send.SendTransfers({ endpoint: cfg.endpoint }), friendly = parsed.kind === 'friendly' ? { friendlyToken: parsed.token } : null
    const id = friendly ? await send.friendly.deriveTransferId(parsed.token) : parsed.transferId
    // Who sent it can ask how often it was opened, and that counts as nothing. Nobody else is offered this.
    const often = button('Was it opened?', async () => {
        try { const i = await api.info(id), ended = over(i); if (ended === 'ENOTFOUND') throw { code: ended }; say(`Downloads so far: ${i.download_count ?? '?'}${i.max_downloads ? ` of ${i.max_downloads}` : ''}.`) } catch (e) { voice(card.current).fail(e) }
    }, 'secondary', { id: 'how-often' })
    let locked = null, last = false                        // fetched once, also when the first key was wrong: a link may open only one time
    return openFile({
        ...card, keyPart: parsed.sealedKey || parsed.key, bare: !!friendly, more: cfg.ring.list().some(e => e.transferId === id) && often, fallback: `${id}.bin`,
        noKey: () => failed(el.prog, { code: 'EKEY' }), gone: e => ['EGONE', 'ENOTFOUND'].includes(e.code),
        async get(key) {
            if (!friendly && !/^[\w-]{43}$/.test(key)) throw { code: 'EKEY' }        // before it costs a download
            let got
            say('Getting it…')
            if (!locked) {
                const info = await api.info(id), ended = over(info)
                if (ended) throw { code: ended }
                last = info.max_downloads > 0 && (info.download_count ?? 0) + 1 >= info.max_downloads
                if (friendly) { got = await api.receive(friendly); got.size = info.encrypted_size } else locked = await api.download(id).catch(e => { throw last && noAnswer(e) ? Object.assign(new Error('The connection broke. This link opens only once, so it may be used up now. Try again, and if it has ended, ask the sender to send it once more.'), { code: 'ESERVER' }) : e })
            }
            say('Opening it in this browser…')
            return { ...got ?? { ...await send.openFile(locked, key), size: locked.length }, last }
        },
        opened: () => { tally('share.opened', 'file'); openedFile(e => e.transferId === id, card.current) } })
}

async function vault(parsed, current) {
    const { say, fail } = voice(current)
    say('Getting the list…')
    await send.vault.ready()
    const sg = send.vault.client({ endpoint: cfg.endpoint, accessToken: cfg.token })
    const v = parsed.kind === 'read-key' ? await send.vault.openReadOnly(sg, parsed.credential) : await send.vault.openVault(sg, parsed.credential)
    const files = await send.vault.listAll(v)
    tally('share.opened', 'vault')
    if (!current()) return
    say('')
    const already = cfg.ring.list().some(e => e.value === parsed.credential)
    const muted = text => h('span', { class: 'muted' }, text)
    const keep = button('Keep in my keys', () => {
        cfg.ring.add({ kind: v.writable ? send.KEYRING_KINDS.VAULT_KEY : send.KEYRING_KINDS.READ_KEY, label: (v.name || v.vaultId) + (v.writable ? '' : ' (read)'), value: parsed.credential, vaultId: v.vaultId, endpoint: cfg.endpoint })
        keep.replaceWith(muted('Kept.'))
    }, 'secondary', { id: 'keep' })
    const take = f => { const b = button('Decrypt and save', async () => {
        b.disabled = true
        try { saveAs(new Uint8Array(await send.vault.readFile(v, f.folder, f.name)), f.name); openedFile(e => e.vaultId === v.vaultId, current) } catch (err) { fail(err) }
        b.disabled = false
    }); return b }
    const title = head('Somebody sent you files', '')
    el.box.replaceChildren(
        h('h2', {}, v.name || 'A vault', ' ', h('span', { class: `sg-status ${v.writable ? 'sg-status-proposed' : 'sg-status-shipped'}` }, v.writable ? 'vault key: read and write' : 'read key: read only')),
        h('dl', { class: 'kv' }, h('dt', {}, 'Vault'), h('dd', { class: 'mono' }, v.vaultId), h('dt', {}, 'Files'), h('dd', {}, files.length), h('dt', {}, 'Clone it'), h('dd', { class: 'mono' }, `sgit clone ${parsed.credential}`)),
        v.writable ? h('p', { class: 'sg-danger' }, 'This link carries a ', h('strong', {}, 'vault key'), ', which can change the vault. If it reached you by a channel others can read, the owner should rotate it. Share the read key instead.') : '',
        h('ul', { class: 'list', id: 'files' }, files.length ? files.map(f => h('li', {}, h('span', { class: 'mono' }, f.path), ' ', muted(bytesLabel(f.size || 0)), ' ', take(f))) : h('li', { class: 'muted' }, 'No files yet.')),
        row(already ? muted('Already in your keys.') : keep, h('a', { class: 'btn secondary', href: '/vaults/' }, 'Open in Vaults')))
    status(el.prog, `They are open: ${files.length === 1 ? 'one file' : `${files.length} files`}.`, 'ok')
    title.focus({ preventScroll: true })
}

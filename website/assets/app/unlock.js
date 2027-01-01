/* unlock.js: opening what lock.js locked.   await unlockKeyPart({ send, box, keyPart })  ->  { keyString, asked }
 * For the bare 43 characters it answers at once. For a locked key it shows in `box`, an empty element, what it needs, asks for the passphrase or looks for the private key on this device, and
 * answers when the key is open. asked: the person has just pressed "Open", so the page can go on by itself. It throws, with a message for the person, when nothing can help. When the person
 * leaves, it never answers. as: the fingerprint of the test agent whose key opened it (as-agent.js), else nothing. */
import { h, errorText, helpLink } from './ui.js'
import { contacts, myKeys, leaves } from './keystore.js'
import { accountNow } from './api.js'
import { testAgent } from './people.js'

const DAMAGED = 'The key in this link is damaged or incomplete, so nothing was opened. Copy the whole link again, or ask the sender for it.'
const damaged = () => Object.assign(new Error(DAMAGED), { code: 'EDAMAGED' })

export async function unlockKeyPart({ send, box, keyPart }) {
    const part = send.link.parseKeyPart(keyPart)
    if (!part) throw damaged()
    if (part.key) return { keyString: part.key, asked: false }
    try {
        const { got, asked, as } = await unlock({ send, box, sealed: part.sealedKey, noun: 'file', open: how => send.secret.open(send.secret.fromText(part.sealedKey), how) })
        if (got.template === 'key' && /^[A-Za-z0-9_-]{43}$/.test(got.text)) return { keyString: got.text, asked, as }
        if (got.template === 'file') { const c = (await import('../secret/file-card.mjs')).unpack(got); if (c.inPicture) return { keyString: c.key, record: c.record, card: c.card, plain: true, asked, as } }          // a file in its picture, signed: the record came inside the seal, and signs the file as it is (#882)
        throw Object.assign(new Error('It opened, but it does not hold the key of a file.'), { code: 'ECONTENT' })
    } catch (e) { throw e.code === 'EDAMAGED' ? damaged() : e }
}

/** The same for a whole secret: { got: { text, template, endsAt }, asked }. */
export function unlockSecret({ send, box, sealed, noun = 'secret', pass = null }) {          // pass: open-other.js
    return unlock({ send, box, sealed, noun, pass, open: how => send.secret.open(send.secret.fromText(sealed), how) })
}

async function unlock({ send, box, sealed, noun, open, pass }) {
    const label = send.secret.inspect(send.secret.fromText(sealed))
    if (label.ended || label.opens === 'open') return { got: await open({}), asked: false }        // when it has ended, this says so
    return label.opens === 'passphrase' ? withPassphrase({ send, box, noun, open }) : withKey({ send, box, sealed, noun, open, pass, to: label.to })
}

const says = id => h('p', { id, class: 'field-says', role: 'alert' })
const tell = (out, text, kind = '') => { out.textContent = text; out.className = 'field-says ' + kind }
/** The file of a persona, open or encrypted, given where the backup of one key is asked for (#1031, problem 1): it comes in on the persona page, and nothing of it is kept here. */
const isPersonaFile = t => /^\uFEFF?\s*This file is a Send (identity|persona) with its private keys/.test(t) || /"format":\s*"send\.sgit\.ai identity"/.test(t.slice(0, 2000))
const HERE_LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''
const toArea = out => { out.replaceChildren('This is the file of a persona, not the backup of one key. It comes in on the page of your persona: ', h('a', { href: `${HERE_LANG}/login/`, id: 'persona-file-here' }, 'bring it in from its file there'), '. Nothing of it was kept here.'); out.className = 'field-says error' }

function withPassphrase({ send, box, noun, open }) {
    const field = h('input', { id: 'unlock-phrase', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', translate: 'no', 'aria-describedby': 'unlock-says' })
    const out = says('unlock-says'), button = h('button', { class: 'btn', type: 'submit' }, 'Open')
    const wrong = (text, help) => { tell(out, text, 'error'); if (help) out.append(' ', helpLink(help)); field.setAttribute('aria-invalid', 'true'); field.focus() }
    return new Promise((ok, no) => {
        async function submit(event) {
            event.preventDefault()
            if (button.disabled) return
            const typed = send.secret.tidy(field.value), simple = send.secret.tidy(field.value.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' '))
            if (!typed) return wrong('Type the passphrase. The sender has it.')
            button.disabled = true; button.textContent = 'Opening'; tell(out, ''); field.removeAttribute('aria-invalid')
            try {
                // Exactly as typed first, and then the way we suggest words, for a phone that adds a capital letter or a comma.
                const got = await open({ passphrase: typed }).catch(e => { if (e.code !== 'EOPEN' || !simple || simple === typed) throw e; return open({ passphrase: simple }) })
                field.value = ''; box.replaceChildren()
                ok({ got, asked: true })
            } catch (e) {
                button.disabled = false; button.textContent = 'Open'
                if (e.code === 'EOPEN') wrong('It did not open. Check each word, and the order, with the sender. If all of it is right, it was changed on the way: ask for a new one.', 'passphrase')
                else no(e)
            }
        }
        box.replaceChildren(h('form', { class: 'sg-form ask', autocomplete: 'off', novalidate: true, onsubmit: submit },
            h('p', {}, `This ${noun} is encrypted with a passphrase. The person who sent it has the words.`),
            h('label', { for: 'unlock-phrase' }, 'Passphrase'), field, out,
            h('p', { class: 'row-actions' }, button, h('span', { class: 'muted' }, 'The words stay in this browser.'))))
        field.focus({ preventScroll: true })
    })
}

/** In a persona: whether the key that this needs is one of this browser's own from before personas, which stays outside of them. */
const outside = to => import('./identity-store.mjs').then(m => m.keysIn('send.sgit.ai.keys')).then(l => l.some(k => k.fingerprint === to), () => false)
async function withKey({ send, box, sealed, noun, open, pass, to }) {
    const entry = await myKeys.get(to)
    if (entry) return { got: await open({ privateKey: entry.privateKey }), asked: false }
    const acct = accountNow(), inAcct = acct?.keys && await (await import('./open-sealed.js')).openSealed({ storage: acct.storage, box, noun, to, open })          // #507: the sealed key of an account
    if (inAcct) return inAcct
    if (acct && await outside(to)) return new Promise(() => box.replaceChildren(h('div', { class: 'sg-warn', id: 'key-before' },          // the page must not say that this key is not here (#843)
        h('p', {}, h('strong', {}, 'This is for your key from before. It is in this browser, outside of your persona.')),
        h('p', {}, 'Sign out on the page of your persona, and open it again. Nothing is lost.', ' ', h('a', { href: (/^pt/.test(document.documentElement.lang) ? '/pt' : '') + '/login/', id: 'key-before-way' }, 'The page of your persona')))))
    if (!testAgent(to) && await import('./open-other.js').then(m => m.otherPersona({ box, to, pass })).catch(() => false)) return new Promise(() => {})
    const theirs = await contacts.get(to).catch(() => null), agent = testAgent(to), { asAgent, bothSides, onlyLocked, lockedFile } = agent ? await import('./as-agent.js') : {}          // only for a test agent, so it comes when it is needed
    return new Promise((ok, no) => {
        const place = h('div', { class: 'restore' })          // a test agent has no backup to bring back
        box.replaceChildren(
            h('div', { class: 'sg-warn', id: 'no-key' },
                h('p', {}, h('strong', {}, `This ${noun} is encrypted for one person, and their key is not in this browser.`)),
                theirs && h('p', { id: 'for-contact' }, `It is for ${theirs.name}, who is in your contacts. Did you make it yourself? Then only they can open it.`),
                h('p', {}, 'It needs the key ', h('span', { class: 'mono' }, to), '.', agent && ` That is the key of ${agent}, a test agent.`),
                !agent && [h('ul', {}, h('li', {}, 'Is it yours, and did you make it in another browser or on another device? Open it there.'),
                    h('li', {}, 'Do you have a backup of it? Bring the key back here, below.'),
                    h('li', {}, `Is it not yours? Then this ${noun} is not for you, and we cannot open it either.`)),
                h('p', {}, helpLink('other-key'))]),
            agent ? bothSides(to, asAgent(send, to, async privateKey => { const got = await open({ privateKey }); box.replaceChildren(); ok({ got, asked: true, as: to }) }), noun === 'file' ? lockedFile() : onlyLocked(sealed), noun) : place)
        if (!agent) restoreForm({ send, box: place, wanted: to, done: async back => {
            try { const got = await open({ privateKey: back.privateKey }); box.replaceChildren(); ok({ got, asked: true }) } catch (e) { no(e) }
        } })
    })
}

/** True when one of the blocks is the backup of a signing key (key-card.mjs backupSigningKey): only its template is looked at, and what it holds is dropped at once. */
async function signingOnly(send, blocks, passphrase) {
    for (const b of blocks) try { if ((await send.secret.open(send.secret.fromText(b), { passphrase })).template === 'signing-key') return true } catch { /* the next one */ }
    return false
}
/** The signing half of a card from a block of the same file (key-card.mjs backupSigningKey), or null (#574 step 2, security's advice 0d3668f). Web Crypto gives no
 *  public half from a private one: the bytes are imported once as extractable, only x and y are taken, then they are imported again, not extractable outside an identity (#605), and
 *  overwritten. Nothing of it is logged or stored but the two keys. */
async function signingFrom(send, blocks, passphrase) {
    const P = { name: 'ECDSA', namedCurve: 'P-256' }
    for (const b of blocks) {
        let opened; try { opened = await send.secret.open(send.secret.fromText(b), { passphrase }) } catch { continue }
        if (opened.template !== 'signing-key' || !opened.text.startsWith('p256.')) continue
        const bytes = send.crypto.base64urlToBytes(opened.text.slice(5))
        try {
            const { x, y } = await crypto.subtle.exportKey('jwk', await crypto.subtle.importKey('pkcs8', bytes, P, true, ['sign']))
            return { publicKey: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y, ext: true }, P, true, ['verify']), privateKey: await crypto.subtle.importKey('pkcs8', bytes, P, leaves(), ['sign']) }
        } catch { return null } finally { bytes.fill(0) }
    }
    return null
}
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), hex = bytes => [...bytes].map(x => x.toString(16).padStart(2, '0')).join('')
/** Brings a key back from its backup, and keeps it in this browser. wanted: the one key that would help here, or nothing. */
export function restoreForm({ send, box, wanted = null, done, given = null }) {          // given: a backup that came from /tools/key-pair/ with the page (pass-on.mjs), so no file is asked for
    const file = h('input', { id: 'backup-file', type: 'file', accept: '.txt,text/plain' })
    const phrase = h('input', { id: 'backup-phrase', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', translate: 'no', 'aria-describedby': 'backup-says' })
    const name = h('input', { id: 'backup-name', type: 'text', maxlength: '40', autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'backup-name-note' })
    const nameBox = h('div', { id: 'backup-name-box', hidden: '' }, h('label', { for: 'backup-name' }, 'Your name, for your card'), name, h('p', { class: 'muted', id: 'backup-name-note' }, 'This file brings your card back too. Your contacts keep the name that they gave you.'))          // only for a file with two blocks: one saved in a swap
    let persona = false
    file.addEventListener('change', async () => { const t = file.files[0]?.size < 7e6 ? await file.files[0].text() : ''; persona = isPersonaFile(t); if (persona) { nameBox.hidden = true; return toArea(out) } tell(out, ''); nameBox.hidden = t.length > 100000 || t.split('\n').filter(line => send.link.findSecret(line)).length < 2 })
    const out = says('backup-says'), button = h('button', { class: 'btn secondary', type: 'submit' }, 'Bring my key back')
    async function submit(event) {
        event.preventDefault()
        if (button.disabled) return
        if (!given && !file.files.length) return tell(out, 'Choose the backup file first.', 'error')
        if (!given && persona) return toArea(out)
        if (!phrase.value.trim()) return tell(out, 'Type the words that you wrote down when you made the backup.', 'error')
        button.disabled = true; tell(out, 'Opening the backup')
        try {
            const text = given ? null : file.files[0].size < 100000 ? await file.files[0].text() : ''
            const blocks = given ? [given] : [...new Set([...text.split('\n').map(line => send.link.findSecret(line)), send.link.findSecret(text)].filter(Boolean))]          // a backup made in a swap holds two blocks, the key that encrypts first; findSecret alone takes the last (#574)
            if (!blocks.length) throw Object.assign(new Error('no backup in it'), { code: 'ECONTENT' })
            let back = null, fault = null
            for (const sealed of blocks) { try { back = await send.keys.restoreKey(sealed, { passphrase: phrase.value, extractable: leaves() }); break } catch (e) { fault ??= e; if (e.code === 'EOPEN') break } }          // wrong words open no block: say so at once
            if (!back && fault?.code === 'ECONTENT' && await signingOnly(send, blocks, phrase.value)) throw Object.assign(new Error('signing only'), { code: 'ESIGNING' })          // the words were right, and the file holds only the signing half of a card
            if (!back) throw fault
            if (wanted && back.fingerprint !== wanted) { tell(out, `This is the backup of another key, ${back.fingerprint}. We did not keep it. This needs ${wanted}.`, 'error'); return }
            const entry = { fingerprint: back.fingerprint, privateKey: back.privateKey, publicText: await send.keys.publicKeyText(back.publicKey), created: new Date().toISOString(), backup: true }
            const had = await myKeys.get(back.fingerprint).catch(() => null), signing = given || had?.card ? null : await signingFrom(send, blocks, phrase.value)          // an entry that has its card already is never overwritten
            let said = ''
            if (signing) {          // a file saved in a swap: the card comes back too, the same card for everybody, because its id hashes both public keys
                const wantedName = name.value.trim(); if (!wantedName) { nameBox.hidden = false; name.setAttribute('aria-invalid', 'true'); name.focus(); throw Object.assign(new Error('name'), { code: 'ENAME' }) }
                const kc = await import('../secret/key-card.mjs'), card = await kc.makeCard({ encryptKey: back.publicKey, signing, name: wantedName }), id = hex((await kc.readCard(card)).id)
                const named = (await contacts.list().catch(() => [])).filter(c => c.mineCard), same = named.filter(c => c.mineCard === id).length
                if (named.length && !same) said = 'The signing half in this file does not make the card that your contacts have, so it was not kept. The key is back; swap with your contacts again.'
                else { Object.assign(entry, { signingKey: signing.privateKey, signingPublic: signing.publicKey, name: wantedName, card: b64(card), signingBackup: true }); said = same ? `Your card is back too: it is the card that ${same === 1 ? 'one of your contacts has' : `${same} of your contacts have`}.` : 'Your card is back too. Letters written for it open again.' }
            }
            await myKeys.put(had?.card ? { ...had, privateKey: back.privateKey, backup: true } : entry)
            phrase.value = ''; tell(out, said, said && !entry.card ? 'error' : 'ok')
            await done(entry, said)          // said: what came back with the key, for a page that draws itself again
        } catch (e) {
            tell(out, e.code === 'EOPEN' ? 'It did not open. Check each word, and the order.' : e.code === 'ENAME' ? 'This file brings your card back too. Type the name for it first: your contacts keep the name that they gave you.' : e.code === 'name' ? 'The name has letters that a page cannot show safely, or it is too long. Take another one.' : e.code === 'ESIGNING' ? 'This is the backup of the signing half of a card, saved when an older key got its card. It cannot bring a key back by itself: choose the older backup file of that key, with its own words.' : e.code === 'EDAMAGED' ? 'This backup file is damaged or incomplete.'
                : ['ECONTENT', 'EPERSON', 'EPASSPHRASE'].includes(e.code) ? 'This file is not a backup of a key.' : errorText(e), 'error')
        } finally { button.disabled = false }
    }
    box.replaceChildren(h('form', { class: 'sg-form ask', autocomplete: 'off', novalidate: true, onsubmit: submit },
        ...given ? [] : [h('label', { for: 'backup-file' }, 'The backup file of your key'), file],
        h('label', { for: 'backup-phrase' }, 'The words that open it'), phrase,
        ...given ? [] : [nameBox], out,
        h('p', { class: 'row-actions' }, button, h('span', { class: 'muted' }, 'Nothing is uploaded.'))))
}

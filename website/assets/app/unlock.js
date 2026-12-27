/* unlock.js: opening what lock.js locked.   await unlockKeyPart({ send, box, keyPart })  ->  { keyString, asked }
 * For the bare 43 characters it answers at once. For a locked key it shows in `box`, an empty element, what it needs, asks for the passphrase or looks for the private key on this device, and
 * answers when the key is open. asked: the person has just pressed "Open", so the page can go on by itself. It throws, with a message for the person, when nothing can help. When the person
 * leaves, it never answers. as: the fingerprint of the test agent whose key opened it (as-agent.js), else nothing. */
import { h, errorText, helpLink } from './ui.js'
import { contacts, myKeys } from './keystore.js'
import { accountNow } from './api.js'
import { testAgent } from './people.js'

const DAMAGED = 'The key in this link is damaged or incomplete, so nothing was opened. Copy the whole link again, or ask the sender for it.'
const damaged = () => Object.assign(new Error(DAMAGED), { code: 'EDAMAGED' })

export async function unlockKeyPart({ send, box, keyPart }) {
    const part = send.link.parseKeyPart(keyPart)
    if (!part) throw damaged()
    if (part.key) return { keyString: part.key, asked: false }
    try {
        const { got, asked, as } = await unlock({ send, box, sealed: part.sealedKey, noun: 'file', open: how => send.secret.openKey(part.sealedKey, how) })
        return { keyString: got, asked, as }
    } catch (e) { throw e.code === 'EDAMAGED' ? damaged() : e }
}

/** The same for a whole secret: { got: { text, template, endsAt }, asked }. */
export function unlockSecret({ send, box, sealed, noun = 'secret' }) {
    return unlock({ send, box, sealed, noun, open: how => send.secret.open(send.secret.fromText(sealed), how) })
}

async function unlock({ send, box, sealed, noun, open }) {
    const label = send.secret.inspect(send.secret.fromText(sealed))
    if (label.ended || label.opens === 'open') return { got: await open({}), asked: false }        // when it has ended, this says so
    return label.opens === 'passphrase' ? withPassphrase({ send, box, noun, open }) : withKey({ send, box, sealed, noun, open, to: label.to })
}

const says = id => h('p', { id, class: 'field-says', role: 'alert' })
const tell = (out, text, kind = '') => { out.textContent = text; out.className = 'field-says ' + kind }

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

async function withKey({ send, box, sealed, noun, open, to }) {
    const entry = await myKeys.get(to)
    if (entry) return { got: await open({ privateKey: entry.privateKey }), asked: false }
    const acct = accountNow(), inAcct = acct?.keys && await (await import('./open-sealed.js')).openSealed({ storage: acct.storage, box, noun, to, open })          // #507: the sealed key of an account
    if (inAcct) return inAcct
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
/** Brings a key back from its backup, and keeps it in this browser. wanted: the one key that would help here, or nothing. */
export function restoreForm({ send, box, wanted = null, done, given = null }) {          // given: a backup that came from /tools/key-pair/ with the page (pass-on.mjs), so no file is asked for
    const file = h('input', { id: 'backup-file', type: 'file', accept: '.txt,text/plain' })
    const phrase = h('input', { id: 'backup-phrase', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', translate: 'no', 'aria-describedby': 'backup-says' })
    const out = says('backup-says'), button = h('button', { class: 'btn secondary', type: 'submit' }, 'Bring my key back')
    async function submit(event) {
        event.preventDefault()
        if (button.disabled) return
        if (!given && !file.files.length) return tell(out, 'Choose the backup file first.', 'error')
        if (!phrase.value.trim()) return tell(out, 'Type the words that you wrote down when you made the backup.', 'error')
        button.disabled = true; tell(out, 'Opening the backup')
        try {
            const text = given ? null : file.files[0].size < 100000 ? await file.files[0].text() : ''
            const blocks = given ? [given] : [...new Set([...text.split('\n').map(line => send.link.findSecret(line)), send.link.findSecret(text)].filter(Boolean))]          // a backup made in a swap holds two blocks, the key that encrypts first; findSecret alone takes the last (#574)
            if (!blocks.length) throw Object.assign(new Error('no backup in it'), { code: 'ECONTENT' })
            let back = null, fault = null
            for (const sealed of blocks) { try { back = await send.keys.restoreKey(sealed, { passphrase: phrase.value }); break } catch (e) { fault ??= e; if (e.code === 'EOPEN') break } }          // wrong words open no block: say so at once
            if (!back && fault?.code === 'ECONTENT' && await signingOnly(send, blocks, phrase.value)) throw Object.assign(new Error('signing only'), { code: 'ESIGNING' })          // the words were right, and the file holds only the signing half of a card
            if (!back) throw fault
            if (wanted && back.fingerprint !== wanted) { tell(out, `This is the backup of another key, ${back.fingerprint}. We did not keep it. This needs ${wanted}.`, 'error'); return }
            const entry = { fingerprint: back.fingerprint, privateKey: back.privateKey, publicText: await send.keys.publicKeyText(back.publicKey), created: new Date().toISOString(), backup: true }
            await myKeys.put(entry)
            phrase.value = ''; tell(out, '')
            await done(entry)
        } catch (e) {
            tell(out, e.code === 'EOPEN' ? 'It did not open. Check each word, and the order.' : e.code === 'ESIGNING' ? 'This is the backup of the signing half of a card, saved when an older key got its card. It cannot bring a key back by itself: choose the older backup file of that key, with its own words.' : e.code === 'EDAMAGED' ? 'This backup file is damaged or incomplete.'
                : ['ECONTENT', 'EPERSON', 'EPASSPHRASE'].includes(e.code) ? 'This file is not a backup of a key.' : errorText(e), 'error')
        } finally { button.disabled = false }
    }
    box.replaceChildren(h('form', { class: 'sg-form ask', autocomplete: 'off', novalidate: true, onsubmit: submit },
        ...given ? [] : [h('label', { for: 'backup-file' }, 'The backup file of your key'), file],
        h('label', { for: 'backup-phrase' }, 'The words that open it'), phrase, out,
        h('p', { class: 'row-actions' }, button, h('span', { class: 'muted' }, 'Nothing is uploaded.'))))
}

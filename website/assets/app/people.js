/* people.js: the contacts, as the pages use them. A contact is the public key of somebody else, with a name that the person
 * chose. keystore.js keeps them in this browser. Nothing here sends anything, and no name and no key goes into an address:
 * a browser may copy its history to other devices.
 *
 *   { fingerprint, publicText, name, from, created, compared }     compared: the date when the two people compared it, or null
 *
 * It also says which keys belong to the test agents: their private keys are public, so everybody can open what is sent to them. */
import { h, button, row } from './ui.js'
import { contacts } from './keystore.js'
import { accountNow } from './api.js'
import { recipientFrom } from './lock.js'
import { TEST_AGENTS } from './test-agents.js'

const LONG = 60, FILE = 'send.sgit.ai contacts', MOST = 2000, TEAM = 100
const fail = (code, message, more = {}) => { throw Object.assign(new Error(message), { code, ...more }) }

/** The name of the test agent with this key, or ''. */
export const testAgent = print => Object.hasOwn(TEST_AGENTS, print) ? TEST_AGENTS[print] : ''
export const testWarning = print => testAgent(print) && h('p', { class: 'sg-danger test-agent' }, h('strong', {}, 'Everybody can read this. Made-up content only.'), ` ${testAgent(print)} is a `, h('a', { href: '/test-agents/' }, 'test agent'), ', and its private key is public on purpose.')
export const NOT_COMPARED = 'You have not compared this key with them yet.'

/* Characters that nobody sees are taken out of a name. These stay, because real names need them: a joiner after a letter of a script
 * that writes with joiners (Persian, the scripts of India, Sinhala and so on), the parts of an emoji, the three flags that are made
 * with tags, the form of a Han character, and the number signs of Arabic, which can be seen. For comparing, all of them go. */
const HIDDEN = '[\\p{Cf}\\p{DI}]', JOINING = ['Arabic', 'Syriac', 'Nko', 'Mongolian', 'Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Khmer', 'Myanmar', 'Tibetan'].map(s => `\\p{Script=${s}}`).join('')
const PICTURE = '\\p{Extended_Pictographic}(?:\\ufe0f|\\p{EMod})?', NEEDED = [`[${JOINING}][\\u200c\\u200d]`, `${PICTURE}(?:\\u200d${PICTURE})*`, '[0-9#*]\\ufe0f\\u20e3', '\\p{Script=Han}[\\u{e0100}-\\u{e01ef}]',
    ...['eng', 'sct', 'wls'].map(f => '\\u{1f3f4}' + [...'gb' + f, '\x7f'].map(c => `\\u{${(0xe0000 + c.charCodeAt(0)).toString(16)}}`).join('')), '[\\u0600-\\u0605\\u06dd\\u070f\\u0890\\u0891\\u08e2]']
const UNSEEN = new RegExp(`(${NEEDED.reverse().join('|')})|${HIDDEN}`, 'gu'), ALL_UNSEEN = new RegExp(HIDDEN, 'gu')

/** A name as a person means it: no control characters, none that nobody sees or that turn the direction of text around, and one space between words. */
export const tidyName = text => String(text ?? '').normalize('NFC').replace(/\p{Cc}+/gu, ' ').replace(UNSEEN, (_, needed) => needed ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, LONG).trim()
const bare = name => name.normalize('NFKC').replace(ALL_UNSEEN, '').replace(/\s+/g, ' ').trim()
const same = (a, b) => shape(a)[0] === shape(b)[0]

/* Letters that look the same: a small table of Latin, Cyrillic and Greek, and some signs. It is not the full list of Unicode
 * (UTS #39): it misses other scripts, and letters that are only similar. So it warns about the usual tricks, and proves nothing. */
const ALIKE = new Map(Object.entries({ A: 'АΑ', B: 'ВΒ', C: 'СϹ', E: 'ЕΕ', H: 'НΗ', I: 'ІΙӀ', J: 'ЈͿ', K: 'КΚ', M: 'МΜ', N: 'Ν', O: 'ОΟ', P: 'РΡ', S: 'Ѕ', T: 'ТΤ', X: 'ХΧ', Y: 'УΥҮ', Z: 'Ζ', Q: 'Ԛ', W: 'Ԝ',
    a: 'аαɑ', c: 'сϲ', d: 'ԁ', e: 'еε', g: 'ɡ', h: 'һ', i: 'іιı', j: 'ј', k: 'кκ', l: 'ӏǀ', n: 'η', o: 'оοσ', p: 'рρ', q: 'ԛ', s: 'ѕ', t: 'τ', u: 'υ', v: 'νѵ', w: 'ԝω', x: 'хχ', y: 'уγү', ss: 'ß', 'σ': 'ς', "'": '’‘ʼʹ`´′', '-': '‐‑‒–—−' }).flatMap(([to, from]) => [...from].map(c => [c, to])))
const shapes = new Map()
/** A name in small letters, and how it looks, in two ways: with letters of any size, and with I, l and 1 as one letter, 0 as O, and rn as m. */
function shape(name) {
    if (!shapes.has(name)) {
        const drawn = [...bare(name).normalize('NFKD')].map(c => ALIKE.get(c) ?? c).join('')
        shapes.set(name, [bare(name).toLowerCase(), drawn.toLowerCase(), drawn.replace(/[I1|]/g, 'l').replace(/0/g, 'o').replace(/rn/g, 'm').replace(/vv/gi, 'w').toLowerCase()])
    }
    return shapes.get(name)
}
const alike = (a, b) => shape(a).some((s, i) => s === shape(b)[i])
/** The contacts with another key whose name is the same as this one, or looks like it. */
export const lookAlikes = (list, { name, fingerprint }) => list.filter(c => c.fingerprint !== fingerprint && alike(c.name, name))

export const allContacts = async () => (await contacts.list()).sort((a, b) => a.name.localeCompare(b.name, 'en-GB'))
/** In an identity kept in Google Drive the removal is marked, so that it travels to the other devices (#605 piece E, drive-merge.mjs). */
export async function removeContact(fingerprint) {
    const gone = await contacts.get(fingerprint).catch(() => null)
    await contacts.remove(fingerprint)
    const { accountNow } = await import('./api.js'), a = accountNow()
    if (a?.drive) (await import('./accounts.mjs')).removed(a.storage, 'contacts', fingerprint, Date.now(), gone?.created ?? undefined)
}
export async function markCompared(c) {          // with a key card, what was compared is that card (both of its keys), and it is named by its id (issue 410)
    let comparedCard = null
    if (c.card) try { comparedCard = await (await import('./signed.js')).cardId(c.card) } catch { /* then the key that encrypts only */ }
    return contacts.update(c.fingerprint, now => (now.card ?? null) === (c.card ?? null) ? { compared: new Date().toISOString(), comparedCard } : null)          // only for the card that stood on the page (cl-1.send.qa 0005)
}

/** A contact as the recipient of who.js. The key is read again, so that what is kept cannot name another key than it holds. */
export async function asRecipient(send, c) {
    const r = await recipientFrom(send, c.publicText)
    if (r.fingerprint !== c.fingerprint) fail('EFINGERPRINT', 'This contact is damaged in this browser. Remove it, and add it again.')
    return { ...r, ...await comparing(r, c), label: c.name, known: true, compared: !!c.compared }
}
/** What the two compare: for a contact from a key card (issue 410) signed.js says it, else it is the text of the key that encrypts. */
const comparing = (r, c) => c.card ? import('./signed.js').then(m => m.comparing(r, c)).catch(() => ({})) : {}

/** The contact with this key, as a recipient, or the same recipient with no name. */
export async function named(r) {
    const c = await contacts.get(r.fingerprint).catch(() => null)
    return c ? { ...r, ...await comparing(r, c), label: c.name, known: true, compared: !!c.compared } : r
}

/** Stops at a name that another key has, or that looks like one, until the person has seen both keys. both: they said to keep both. */
function free(list, name, fingerprint, both) {
    if (!name) fail('ENONAME', 'Type a name first, so that you know whose key it is.')
    if (both) return
    const others = lookAlikes(list, { name, fingerprint }), other = others.find(c => same(c.name, name)) ?? others[0]
    if (other) fail('ENAME', same(other.name, name) ? `You have another key for ${other.name} already.` : `This name looks like ${other.name}, who is in your contacts already.`, { other, same: same(other.name, name) })
}

/** Keeps a new contact. r: a recipient. instead: the fingerprint of the old key that the person said to replace. both: keep this one beside another with such a name.
 *  card: the key card that the key came with, as it is kept (issue 410): it has the name that they gave themselves, and a letter needs it. */
export async function keepContact(send, r, { name, from, compared = null, created = new Date().toISOString(), instead = null, both = false, card = null }) {
    const list = await contacts.list(), publicText = await send.keys.publicKeyText(r.publicKey), here = list.find(c => c.fingerprint === r.fingerprint)
    if (here && here.publicText !== publicText) fail('EFINGERPRINT', `This key has the same fingerprint as the key of ${here.name}, and it is another key. Do not use it.`)
    if (here) fail('EKNOWN', `You have this key already. It is the key of ${here.name}.`, { other: here })
    name = tidyName(name)
    free(list.filter(c => c.fingerprint !== instead), name, r.fingerprint, both)
    const entry = await contacts.put({ fingerprint: r.fingerprint, publicText, name, from, created, compared, early: accountNow() ? false : Date.now(),          // when it was kept outside a persona: it goes in with the first key only within a day (identity-store.mjs early, security)
        ...card && { card } })
    if (instead) await contacts.remove(instead)                                 // after the new one is kept, so that nothing is lost on the way
    return entry
}

export async function renameContact(c, name, both = false) {
    name = tidyName(name)
    free(await contacts.list(), name, c.fingerprint, both)
    return contacts.update(c.fingerprint, () => ({ name }))          // with what another tab changed meanwhile (cl-1.send.qa 0003)
}

/** What to say when a name has another key already, or looks like one that has. e: the ENAME error. */
export const changedKey = (e, now) => [h('p', {}, h('strong', {}, e.message), ' Yours is ', h('span', { class: 'mono' }, e.other.fingerprint), ', and this one is ', h('span', { class: 'mono' }, now), '.'),
    h('p', {}, !e.same ? 'Some letters of other alphabets look the same. It can be another person. It can also be somebody who wants you to take the wrong key. Compare the longer text with them, before you use it.' : 'A new key can mean a new computer. It can also mean that somebody else wants to read what you send. Call them, and compare the longer text, before you use it.')]

/** Two people can have the same name, so the person can always keep both. */
export const keepBoth = (name, act) => row(button('Keep both', act, 'secondary', { 'aria-label': `Keep both: ${name}, with this key too` }))
/** For a contact whose name is like the name of others: each of them with its key. */
export const alikeWarning = (c, others) => others.length > 0 && h('p', { class: 'sg-warn alike' }, h('strong', {}, 'Look twice: you have more than one contact with a name like this.'), ' This one is ', h('span', { class: 'mono' }, c.fingerprint), others.map(o => [`. ${o.name} is `, h('span', { class: 'mono' }, o.fingerprint)]).flat(), '.')

// ---------- all of them as one file ----------
export async function exportContacts() {
    return JSON.stringify({ kind: FILE, version: 1, note: 'Names and public keys. It opens nothing, but it says who you send to, so keep it to yourself.',
        contacts: (await allContacts()).map(({ publicText, compared, ...c }) => ({ ...c, key: publicText })) }, null, 2) + '\n'
}

/** The list in such a file, or the reason why there is none. It is looked at for a private key twice: as it is, and with the escapes of JSON read. */
function listIn(text, most) {
    const look = t => { if (/-----BEGIN [A-Z ]*PRIVATE KEY/.test(t) || /\bprivate\.[\w-]{20}/.test(t) || /"kty\\*"/.test(t) && /"d\\*"\s*:/.test(t)) fail('EPRIVATE', 'There is a private key in this file. We kept nothing of it. A private key is only for its owner.') }
    let data
    look(text)
    try { data = JSON.parse(text) } catch { /* below */ }
    if (data) look(JSON.stringify(data))
    if (data?.kind !== FILE || !Array.isArray(data.contacts)) fail('ECONTENT', 'This is not a file of contacts that this page saved.')
    if (data.version !== 1) fail('EVERSION', 'This file was saved by a newer version of this page. Load the page again.')
    if (data.contacts.length > most) fail('ECONTENT', `This file has more than ${most} contacts. We kept nothing of it.`)
    return data.contacts
}

/** Who is in the file of somebody else, to choose from: { people: [{ name, publicKey, fingerprint }], bad }. It adds nobody. Only the name and
 * the key are taken from the file. The fingerprint is computed here, and a key that comes twice counts once. */
export async function teamIn(send, text) {
    const people = []
    let bad = 0
    for (const c of listIn(text, TEAM)) try {
        const name = typeof c.name === 'string' ? tidyName(c.name) : '', r = typeof c.key === 'string' && await recipientFrom(send, c.key)
        if (!name || !r || r.fingerprint !== c.fingerprint || people.some(p => p.fingerprint === r.fingerprint)) bad++
        else people.push({ name, publicKey: r.publicKey, fingerprint: r.fingerprint })
    } catch { bad++ }
    return { people, bad }
}

/** Brings contacts back from such a file, and never changes one that is here. Gives { added, had, others, bad }. others: those with
 * the name of a contact that was here before, or one that looks like it. They are { name, error, fingerprint, keep }, and keep() adds
 * one beside it. Two of the same file with such names both come in, because the person had both, and each says so in the list. */
export async function importContacts(send, text) {
    const list = listIn(text, MOST)
    const done = { added: 0, had: 0, others: [], bad: 0 }, date = v => Number.isNaN(Date.parse(v)) ? null : new Date(v).toISOString()
    const before = await contacts.list()
    for (const c of list) try {
        const r = await recipientFrom(send, c.key)
        if (r.fingerprint !== c.fingerprint) { done.bad++; continue }
        const entry = { name: tidyName(c.name), from: tidyName(c.from) || 'a file of contacts', created: date(c.created) ?? undefined, both: true }          // never "compared": a file can say anything, so the person compares again
        try { if (!before.some(b => b.fingerprint === r.fingerprint)) free(before, entry.name, r.fingerprint) } catch (error) {
            if (error.code !== 'ENAME') throw error
            done.others.push({ name: entry.name, error, fingerprint: r.fingerprint, keep: () => keepContact(send, r, entry) }); continue
        }
        await keepContact(send, r, entry)
        done.added++
    } catch (e) {
        if (e.code === 'EKNOWN') done.had++
        else if (e.code === 'ESTORE') throw e
        else done.bad++
    }
    return done
}

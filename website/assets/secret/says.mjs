/* says.mjs: what is inside says what it is (Issues__Send #538). A text that was opened can be one small JSON object with a `schema`, "name/version",
 * and the fields of that kind and no others. This module reads such a text, and nothing else. /secret/ and /open/ use it for a vault key (vault-card.mjs).
 *
 * The rules are those of the message pic., version 1 (pages/agents/read/pic/), where they fit:
 *   - one object, written as JSON.stringify writes it: no spaces, no escape that is not needed. The reader writes it again and compares
 *   - no field twice: JSON.parse keeps the last one and says nothing, so the text is walked here, key by key, before it is parsed
 *   - `schema` is the first field. An unknown field is refused, and so is a field that the kind needs and that is not there
 *   - every text in it is in form NFC where the kind says so, with no control, line, direction or invisible character
 *   - a limit for the whole text in bytes, and one for each field in UTF-16 units
 *   - the checks are made in a fixed order, and the first one that fails refuses all of it
 *   - what it says is information, and never an instruction
 *
 * Every message is hostile. What this gives back is typed data that KINDS allows, and nothing else: never the words on a button, an address to open, or HTML.
 * The buttons and what they do belong to the page and come from its own table, chosen by `kind`. A text such as a name is shown as text only.
 *
 * readSays(text) gives one of:
 *   { known: true, schema, kind, version, fields }   fields holds only the fields of KINDS for that kind, and only those that were there
 *   { known: false, why }                             why is one of WHY. The page shows the text as plain text, and offers nothing else
 *
 * writeSays(schema, fields) gives the one text that readSays reads back as those fields: `schema` first, then the fields in the order of KINDS, as
 * JSON.stringify writes them. It changes nothing that it is given, so a text that is not in form NFC is refused, not mended: the page that takes it from a
 * person makes it NFC first. What readSays would refuse it refuses too, with a SaysError whose `why` is the same word of WHY.
 *
 * In a secret, such a text goes with the template SAYS of templates.mjs, so that a page that knows the kinds can tell it from a secret that a person wrote.
 */
import { parseVaultCredential } from '/api/v0.1.3/send/send-link.js'
import { nameOk } from './name-rule.mjs'

/** The most bytes of UTF-8 in the whole text. A secret from /send/ holds at most 1,500 (ROOM in carry.mjs), and a kind is small. */
export const SAYS_BYTES = 1500

/** Only the shapes that the site makes (send-vault.js createVault, send-link.js privateVaultKey and publicReadKey), and nothing before them:
 *  a vault key, its 24 letters and digits (randomPassphrase), bare or with sgit_private_vault_; or a read key, 64 hex digits, bare or with sgit_public_read_ or sgit_private_read_;
 *  then a colon and the vault id (RE_VAULT_ID). No other prefix, no sentence, no address before the colon. */
const VAULT_CREDENTIAL = /^(?:(?:sgit_private_vault_)?[a-z0-9]{24}|(?:sgit_public_read_|sgit_private_read_)?[a-f0-9]{64}):[a-z0-9]{4,24}$/

/** What each field can be. check(value) is true when the value is good; a type has nothing more to say than that. */
const TYPES = {
    /** A vault key or a read key, as the Send API reads it in a link (`credential:vaultId`), and exactly as written: no space around it. */
    'vault-credential': v => VAULT_CREDENTIAL.test(v) && parseVaultCredential(v) !== null,
    /** A short name, by the one rule of names for cards (name-rule.mjs): NFC, 64 bytes, no control, line or direction character. Plain text: markup in it stays text. */
    'name': v => nameOk(v),
    /** The address of a Send server: https, its host and nothing more, as URL writes its origin (lower case, no path, no slash at the end, no user). It is shown as text, never as a link. */
    'server': v => { try { const u = new URL(v); return u.protocol === 'https:' && u.origin === v } catch { return false } },
    /** A note in the sender's words: any text that is not empty. Plain text: markup in it stays text. Its characters are checked by the rule for a free text (`free` in KINDS). */
    'note': v => v.trim() !== '',
}

/** The kinds. Each one: its name and version, and its fields. A field: type (a key of TYPES), max (UTF-16 units), required, nfc (the text has to be in form NFC already),
 *  free (a free text that a person writes: an emoji may stay whole in it, by the rule of freeOk; any other field refuses all of REFUSED).
 *  A new kind is one more entry here, with a test. A new version of a kind is a new entry beside the old one: what was made before still opens. */
export const KINDS = Object.freeze({
    'sgit.vault-key/1': Object.freeze({
        kind: 'sgit.vault-key', version: 1,
        fields: Object.freeze({
            key: Object.freeze({ type: 'vault-credential', max: 300, required: true, nfc: true }),
            server: Object.freeze({ type: 'server', max: 100, required: true, nfc: true }),
            name: Object.freeze({ type: 'name', max: 40, required: false, nfc: true }),
            note: Object.freeze({ type: 'note', max: 200, required: false, nfc: true, free: true }),
        }),
    }),
})

/** Why a text was not read. Only these words come back, never anything taken from the text. */
export const WHY = Object.freeze({
    notText: 'not-text',           // not a string at all
    tooLarge: 'too-large',         // more than SAYS_BYTES
    character: 'character',        // a control, line, direction or invisible character, anywhere
    notJson: 'not-json',           // not JSON, or JSON that is not one object
    twice: 'twice',                // a field twice
    notWritten: 'not-as-written',  // not as JSON.stringify writes it
    noSchema: 'no-schema',         // no `schema`, or not first, or not "name/version"
    unknown: 'unknown',            // a kind that this page does not know
    newer: 'newer',                // a newer version of a kind that it knows
    unknownField: 'unknown-field', // a field that the kind does not have
    missingField: 'missing-field', // a field that the kind needs
    wrongType: 'wrong-type',       // a field that is not text
    tooLong: 'too-long',           // a field over its limit
    notNfc: 'not-nfc',             // a field not in form NFC, where the kind says so
    badValue: 'bad-value',         // a field that its type refuses
})

/** Characters that nobody sees, the class that send.mjs has for a stranger's words: controls (Cc), format characters such as the direction marks, zero widths and tags (Cf),
 *  private use (Co), lone surrogates (Cs), the line and paragraph separators (Zl, Zp), and every default ignorable code point (DI), which takes in the variation selectors such as U+FE0F.
 *  The old list is kept beside it, so that nothing it refused comes in. A key, a server or a name refuses all of it; a free text such as a note has the rule of EMOJI. */
const REFUSED = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{DI}\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/u
/** An emoji whole, in a free text: a pictograph with one variation selector or skin tone after it, pictographs joined by U+200D, or a flag tag sequence (a black flag, tag letters or digits, the cancel tag).
 *  U+FE0E and U+FE0F stand only right after a pictograph, U+200D only between two, and tag characters only inside a flag tag sequence. */
const EMOJI = /\u{1F3F4}[\u{E0030}-\u{E0039}\u{E0061}-\u{E007A}]{1,6}\u{E007F}|\p{Extended_Pictographic}[\uFE0E\uFE0F\p{EMod}]?(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F\p{EMod}]?)*/gu
/** True when a text holds a character of REFUSED. free: a free text, where an emoji stays whole and the rest of the class is still refused. */
const refusedIn = (v, free) => REFUSED.test(free ? v.replace(EMOJI, '') : v)
const SCHEMA = /^([a-z][a-z0-9-]{0,31}(?:\.[a-z][a-z0-9-]{0,31}){0,3})\/([1-9][0-9]{0,3})$/
const no = why => Object.freeze({ known: false, why })

/** True when an object in the JSON text has a key twice. It walks the text once, as JSON, and keeps a set of keys for each open object.
 *  The text is JSON already (JSON.parse took it), so this only has to find strings, keys and brackets. */
function hasTwice(text) {
    const open = []                                   // for each open bracket: a Set of keys for an object, null for an array
    for (let i = 0; i < text.length; i++) {
        const c = text[i]
        if (c === '{') open.push(new Set())
        else if (c === '[') open.push(null)
        else if (c === '}' || c === ']') open.pop()
        else if (c === '"') {
            let j = i + 1
            while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1
            const raw = text.slice(i, j + 1)
            let k = j + 1
            while (' \t\n\r'.includes(text[k]) && k < text.length) k++
            const top = open[open.length - 1]
            if (text[k] === ':' && top) {               // a key: compared as JSON reads it, so "a" and "\u0061" are the same key
                const key = JSON.parse(raw)
                if (top.has(key)) return true
                top.add(key)
            }
            i = j
        }
    }
    return false
}

/** Reads one text. Never throws, and gives back nothing that the text could choose but the values of the fields that KINDS allows. */
export function readSays(text) {
    if (typeof text !== 'string') return no(WHY.notText)
    if (new TextEncoder().encode(text).length > SAYS_BYTES) return no(WHY.tooLarge)
    if (refusedIn(text, true)) return no(WHY.character)          // the rule of a free text for the whole: each value is looked at again below, by the rule of its own field
    let data
    try { data = JSON.parse(text) } catch { return no(WHY.notJson) }
    if (data === null || typeof data !== 'object' || Array.isArray(data)) return no(WHY.notJson)
    if (hasTwice(text)) return no(WHY.twice)
    if (JSON.stringify(data) !== text) return no(WHY.notWritten)
    const keys = Object.keys(data)
    if (keys[0] !== 'schema' || typeof data.schema !== 'string') return no(WHY.noSchema)
    const m = SCHEMA.exec(data.schema)
    if (!m) return no(WHY.noSchema)
    const row = KINDS[data.schema]
    if (!row) {
        const versions = Object.values(KINDS).filter(r => r.kind === m[1]).map(r => r.version)
        return no(versions.length && Number(m[2]) > Math.max(...versions) ? WHY.newer : WHY.unknown)
    }
    for (const k of keys.slice(1)) if (!Object.hasOwn(row.fields, k)) return no(WHY.unknownField)
    const fields = {}
    for (const [k, rule] of Object.entries(row.fields)) {
        if (!Object.hasOwn(data, k)) { if (rule.required) return no(WHY.missingField); continue }
        const v = data[k]
        if (typeof v !== 'string') return no(WHY.wrongType)
        if (v.length > rule.max) return no(WHY.tooLong)
        if (refusedIn(v, rule.free)) return no(WHY.character)          // an escape such as \u0007 is written by JSON.stringify too: so the values are looked at again
        if (rule.nfc && v !== v.normalize('NFC')) return no(WHY.notNfc)
        if (!TYPES[rule.type](v)) return no(WHY.badValue)
        fields[k] = v
    }
    return Object.freeze({ known: true, schema: `${row.kind}/${row.version}`, kind: row.kind, version: row.version, fields: Object.freeze(fields) })
}

/** What writeSays throws: why is one of WHY, and the message holds nothing that it was given. */
export class SaysError extends Error {
    constructor(why) { super(`It cannot be written as a kind: ${why}.`); this.name = 'SaysError'; this.why = why }
}

/** Writes one text for readSays. schema: "name/version", a key of KINDS. fields: a plain object with the fields of that kind, each a string.
 *  The values are taken once. The text is made, then read back with readSays: what that refuses is refused here, so the writer can never be kinder than the reader. */
export function writeSays(schema, fields) {
    if (fields === null || typeof fields !== 'object' || Array.isArray(fields)) throw new SaysError(WHY.notJson)
    const given = Object.entries(fields), row = typeof schema === 'string' ? KINDS[schema] : undefined
    if (Object.hasOwn(fields, 'schema')) throw new SaysError(WHY.unknownField)          // the schema is the first argument, and never a field: it would be written twice
    if (given.some(([, v]) => ['undefined', 'function', 'symbol'].includes(typeof v))) throw new SaysError(WHY.wrongType)          // JSON.stringify would leave them out, and say nothing
    const known = row ? Object.keys(row.fields) : []
    const order = [...known.flatMap(k => given.filter(([g]) => g === k)), ...given.filter(([g]) => !known.includes(g))]          // the fields of the kind in its order; any other is kept, for readSays to refuse
    const out = Object.create(null)                    // no prototype: a key such as __proto__ is a plain key here, and readSays refuses it
    out.schema = schema
    for (const [k, v] of order) out[k] = v
    let text
    try { text = JSON.stringify(out) } catch { throw new SaysError(WHY.wrongType) }        // a value that JSON cannot write, such as a BigInt
    const back = readSays(text)
    if (!back.known) throw new SaysError(back.why)
    if (Object.keys(back.fields).length !== given.length || given.some(([k, v]) => back.fields[k] !== v)) throw new SaysError(WHY.badValue)          // never: kept so that a change to readSays cannot make the two part
    return text
}

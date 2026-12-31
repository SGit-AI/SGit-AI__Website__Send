/* secret/says.mjs, with its comments: website/assets/secret/says.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { parseVaultCredential } from '/api/v0.1.3/send/send-link.js'
import { nameOk } from './name-rule.mjs'

export const SAYS_BYTES = 1500

const VAULT_CREDENTIAL = /^(?:(?:sgit_private_vault_)?[a-z0-9]{24}|(?:sgit_public_read_|sgit_private_read_)?[a-f0-9]{64}):[a-z0-9]{4,24}$/

const TYPES = {
    'vault-credential': v => VAULT_CREDENTIAL.test(v) && parseVaultCredential(v) !== null,
    'name': v => nameOk(v),
    'server': v => { try { const u = new URL(v); return u.protocol === 'https:' && u.origin === v } catch { return false } },
    'note': v => v.trim() !== '',
}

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

export const WHY = Object.freeze({
    notText: 'not-text',
    tooLarge: 'too-large',
    character: 'character',
    notJson: 'not-json',
    twice: 'twice',
    notWritten: 'not-as-written',
    noSchema: 'no-schema',
    unknown: 'unknown',
    newer: 'newer',
    unknownField: 'unknown-field',
    missingField: 'missing-field',
    wrongType: 'wrong-type',
    tooLong: 'too-long',
    notNfc: 'not-nfc',
    badValue: 'bad-value',
})

const REFUSED = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{DI}\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/u
const EMOJI = /\u{1F3F4}[\u{E0030}-\u{E0039}\u{E0061}-\u{E007A}]{1,6}\u{E007F}|\p{Extended_Pictographic}[\uFE0E\uFE0F\p{EMod}]?(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F\p{EMod}]?)*/gu
const refusedIn = (v, free) => REFUSED.test(free ? v.replace(EMOJI, '') : v)
const SCHEMA = /^([a-z][a-z0-9-]{0,31}(?:\.[a-z][a-z0-9-]{0,31}){0,3})\/([1-9][0-9]{0,3})$/
const no = why => Object.freeze({ known: false, why })

function hasTwice(text) {
    const open = []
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
            if (text[k] === ':' && top) {
                const key = JSON.parse(raw)
                if (top.has(key)) return true
                top.add(key)
            }
            i = j
        }
    }
    return false
}

export function readSays(text) {
    if (typeof text !== 'string') return no(WHY.notText)
    if (new TextEncoder().encode(text).length > SAYS_BYTES) return no(WHY.tooLarge)
    if (refusedIn(text, true)) return no(WHY.character)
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
        if (refusedIn(v, rule.free)) return no(WHY.character)
        if (rule.nfc && v !== v.normalize('NFC')) return no(WHY.notNfc)
        if (!TYPES[rule.type](v)) return no(WHY.badValue)
        fields[k] = v
    }
    return Object.freeze({ known: true, schema: `${row.kind}/${row.version}`, kind: row.kind, version: row.version, fields: Object.freeze(fields) })
}

export class SaysError extends Error {
    constructor(why) { super(`It cannot be written as a kind: ${why}.`); this.name = 'SaysError'; this.why = why }
}

export function writeSays(schema, fields) {
    if (fields === null || typeof fields !== 'object' || Array.isArray(fields)) throw new SaysError(WHY.notJson)
    const given = Object.entries(fields), row = typeof schema === 'string' ? KINDS[schema] : undefined
    if (Object.hasOwn(fields, 'schema')) throw new SaysError(WHY.unknownField)
    if (given.some(([, v]) => ['undefined', 'function', 'symbol'].includes(typeof v))) throw new SaysError(WHY.wrongType)
    const known = row ? Object.keys(row.fields) : []
    const order = [...known.flatMap(k => given.filter(([g]) => g === k)), ...given.filter(([g]) => !known.includes(g))]
    const out = Object.create(null)
    out.schema = schema
    for (const [k, v] of order) out[k] = v
    let text
    try { text = JSON.stringify(out) } catch { throw new SaysError(WHY.wrongType) }
    const back = readSays(text)
    if (!back.known) throw new SaysError(back.why)
    if (Object.keys(back.fields).length !== given.length || given.some(([k, v]) => back.fields[k] !== v)) throw new SaysError(WHY.badValue)
    return text
}

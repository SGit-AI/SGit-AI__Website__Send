/* drive-view.mjs: what lies in one Google Drive, for the page that shows it, /drive/ (Issues__Send #509, #74). Pure: it asks nobody, keeps nothing, and draws nothing. Owner: cl-1.send.drive.
 *
 *   rows(files, entries, hidden = []) -> [{ file, entry, kind, name, sure, of }]      files: what listAll() gave; entries: the keyring of this persona
 *       kind   'file' of Send, 'kept': somebody keeps it with Send (#508), 'persona', 'preview' of a large file, 'other': made by another site of ours, 'bin': in the bin of the Drive, whatever it is. 'hidden': in the hidden folder (google-hidden.mjs)
 *       name   as the person knows it, or null; of: the row that a preview belongs to, or null
 *   groups(rows) -> [{ kind, n, bytes }]                                 only the kinds that are there, 'all' first
 *   pick(rows, { kind, words, order }) -> rows                           order: 'new' | 'large' | 'name'
 *   covered(json, kind) -> the same tree with a Cover in place of what is not shown. In a persona only the fields on SHOWN are shown, so a field that we add later is covered by itself.
 *       In a file of another site a field whose name sounds like a secret is covered, and the page may uncover it at a press
 *   asText(bytes, cut) -> the text, or null when it is none
 *   hex(bytes) -> [{ at, bytes, text }], 16 to a line */
import { join, realName, IDENTITY, PREVIEW, KEPT } from './drive-list.mjs'

export function rows(files, entries, hidden = []) {
    const here = files.filter(f => !f.trashed), { ours, kept, others } = join(here, entries)
    const out = [...ours.map(x => ({ ...x, kind: 'file', name: realName(x), of: null })), ...kept.map(file => ({ file, entry: null, kind: 'kept', name: null, sure: true, of: null })),
        ...others.map(file => ({ file, entry: null, kind: 'other', name: file.name, sure: true, of: null }))]
    for (const file of here) if (file.appProperties?.kind === IDENTITY) out.push({ file, entry: null, kind: 'persona', name: file.name, sure: true, of: null })
    const whole = new Map(out.filter(r => r.file.properties?.preview).map(r => [r.file.properties.preview, r]))
    for (const file of here) if (file.appProperties?.kind === PREVIEW) { const of = whole.get(file.id) ?? null; out.push({ file, entry: null, kind: 'preview', name: of?.name ?? null, sure: true, of }) }
    for (const file of files) if (file.trashed) { const x = join([file], entries).ours[0]; out.push({ file, entry: x?.entry ?? null, kind: 'bin', name: x ? realName(x) : file.appProperties?.kind === KEPT ? null : file.name, sure: x?.sure ?? true, of: null }) }
    for (const file of hidden) out.push({ file, entry: null, kind: 'hidden', name: file.name, sure: true, of: null })
    return sorted(out, 'new')
}
const size = r => { const n = Number(r.file.size); return Number.isFinite(n) && n > 0 ? n : 0 }
const newest = (a, b) => String(b.file.createdTime ?? '').localeCompare(String(a.file.createdTime ?? ''))
function sorted(list, order) {
    const by = { new: newest, large: (a, b) => size(b) - size(a) || newest(a, b), name: (a, b) => (a.name === null) - (b.name === null) || String(a.name ?? '').localeCompare(String(b.name ?? ''), undefined, { numeric: true, sensitivity: 'base' }) || newest(a, b) }
    return [...list].sort(by[order] ?? by.new)
}
export const KINDS = ['all', 'file', 'kept', 'persona', 'preview', 'other', 'hidden', 'bin']
/** always: kinds that are named also when they are empty. */
export function groups(list, always = []) {
    const live = list.filter(r => r.kind !== 'bin'), of = (kind, l) => ({ kind, n: l.length, bytes: l.reduce((n, r) => n + size(r), 0) })
    return [of('all', live), ...KINDS.slice(1).map(kind => of(kind, list.filter(r => r.kind === kind))).filter(g => g.n || always.includes(g.kind))]
}
const fold = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export function pick(list, { kind = 'all', words = '', order = 'new' } = {}) {
    const want = fold(words).split(/\s+/).filter(Boolean)
    return sorted(list.filter(r => (kind === 'all' ? r.kind !== 'bin' : r.kind === kind) && want.every(w => fold(`${r.name ?? ''} ${r.file.name}`).includes(w))), order)
}

export class Cover { constructor(value, may) { this.length = typeof value === 'string' ? value.length : null; this.may = may; if (may) this.value = value } }          // may: a press may show it. Else what is under it is not even here
const ENTRY = { id: 1, kind: 1, label: 1, created: 1, ends: 1, size: 1, where: 1, fileId: 1, revoked: 1 }
const SHOWN = { about: 1, format: 1, version: 1, made: 1, identity: { name: 1, ends: 1, until: 1, look: { colour: 1, mode: 1, band: 1, tab: 1, lang: 1 } }, keys: [{ fingerprint: 1, created: 1 }], contacts: [{ name: 1, fingerprint: 1, created: 1, compared: 1 }], sent: [ENTRY], other: [ENTRY], removed: [{ list: 1, at: 1 }] }
const SECRET = /key|secret|token|passw|passphrase|private|credential|seed|mnemonic|auth(?!or(?!iz))|bearer|cookie|jwt|signature|session[_-]?(?:id|key)|^session$|^pin$|^pw$/i
/** The same inside a text: a name of that kind with a value after it, a bearer, a private key, or the start of a JWT. */
const INSIDE = /(?:key|secret|token|passw\w*|passphrase|credentials?|authorization|cookie)["']?\s*[:=]\s*\S|\bbearer\s+\S|-----BEGIN|\beyJ[\w-]{8,}\./i
export function covered(json, kind) {
    const persona = (x, on) => {
        if (x === null) return x
        if (Array.isArray(x)) return Array.isArray(on) ? x.map(y => persona(y, on[0])) : new Cover(x, false)
        if (typeof x === 'object') return on && typeof on === 'object' && !Array.isArray(on) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, persona(v, Object.hasOwn(on, k) ? on[k] : null)])) : new Cover(x, false)
        return on === 1 ? x : new Cover(x, false)
    }
    const other = (x, name) => {
        if (x !== null && name && SECRET.test(name) && typeof x !== 'boolean') return new Cover(x, true)
        if (typeof x === 'string' && INSIDE.test(x)) return new Cover(x, true)
        if (Array.isArray(x)) return x.map(y => other(y, ''))
        return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, other(v, k)])) : x
    }
    return kind === 'persona' ? persona(json, SHOWN) : other(json, '')
}
/** Bytes as text, or null when they are none: with a zero, or not UTF-8. cut: they end in the middle, so a letter may be broken there. */
export function asText(bytes, cut = false) {
    if (bytes.includes(0)) return null
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: cut }) } catch { return null }
}
export function hex(bytes) {
    const out = []
    for (let i = 0; i < bytes.length; i += 16) { const l = [...bytes.subarray(i, i + 16)]; out.push({ at: i.toString(16).padStart(4, '0'), bytes: l.map(b => b.toString(16).padStart(2, '0')).join(' '), text: l.map(b => b > 31 && b < 127 ? String.fromCharCode(b) : '·').join('') }) }
    return out
}

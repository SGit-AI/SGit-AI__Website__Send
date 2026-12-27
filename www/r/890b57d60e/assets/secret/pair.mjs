/* secret/pair.mjs, with its comments: website/assets/secret/pair.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const PART = 'part.', KEY = 'key.', LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', MARK = 4, KEY_BYTES = 32, LABEL = 5, OPEN = 0x11
export const INNERS = ['', 'file.', 'access.']
const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b)
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }
const starts = (bytes, text) => [...text].every((c, i) => bytes[i] === c.charCodeAt(0))

export class PairError extends Error { constructor(code) { super(SAY[code] ?? code); this.name = 'PairError'; this.code = code } }
export const SAY = {
    half: 'This is one half of a pair: the picture with the data. It needs its key picture too.',
    key: 'This is the key picture of a pair. It opens nothing alone: give the picture with the data too.',
    other: 'These two pictures do not belong together: their marks are not the same.',
    damaged: 'This half of a pair is damaged. Ask for both pictures again.',
    kind: 'This half of a pair holds a kind of secret that this page does not take.',
}

export function mark(random = n => crypto.getRandomValues(new Uint8Array(n))) {
    let out = ''; while (out.length < MARK) for (const b of random(8)) { if (b < 248 && out.length < MARK) out += LETTERS[b % LETTERS.length] }          // 248 = 31 x 8: every letter as likely
    return out
}
export function template(name, m) {
    if (!new RegExp(`^[${LETTERS}]{${MARK}}$`).test(m)) throw new PairError('damaged')
    const t = name ? `${name}-${m}` : m
    if (t.length > 32 || !/^[a-z0-9-]+$/.test(t)) throw new TypeError('the template and the mark take more than 32 letters')
    return t
}
export function untemplate(t) { const m = /^(?:(.*)-)?([a-z0-9]{4})$/.exec(t ?? ''); return m ? { name: m[1] ?? '', mark: m[2] } : { name: t ?? '', mark: null } }

export function split(sealed, m, inner = '') {
    if (!INNERS.includes(inner) || !(sealed instanceof Uint8Array) || sealed[0] !== OPEN || sealed.length < LABEL + KEY_BYTES + 12 + 1 + 16 + 2) throw new PairError('kind')
    const tag = enc(m)
    return { part: join(enc(PART), tag, enc(inner), sealed.subarray(0, LABEL), sealed.subarray(LABEL + KEY_BYTES)), key: join(enc(KEY), tag, sealed.subarray(LABEL, LABEL + KEY_BYTES)) }
}

export function which(bytes) {
    if (!(bytes instanceof Uint8Array)) return null
    for (const [kind, head] of [['part', PART], ['key', KEY]]) {
        if (!starts(bytes, head)) continue
        const m = dec(bytes.subarray(head.length, head.length + MARK)); if (!new RegExp(`^[${LETTERS}]{${MARK}}$`).test(m)) throw new PairError('damaged')
        let at = head.length + MARK
        if (kind === 'key') { if (bytes.length !== at + KEY_BYTES) throw new PairError('damaged'); return { kind, mark: m, key: bytes.slice(at) } }
        const inner = INNERS.find(x => x && starts(bytes.subarray(at), x)) ?? ''; at += inner.length
        return { kind, mark: m, inner, rest: bytes.slice(at) }
    }
    return null
}

export function rejoin(part, key) {
    if (part?.kind !== 'part' || key?.kind !== 'key') throw new PairError(part?.kind === 'key' ? 'key' : 'half')
    if (part.mark !== key.mark) throw new PairError('other')
    const { rest } = part
    if (rest.length < LABEL + 12 + 1 + 16 + 2 || rest[0] !== OPEN || key.key.length !== KEY_BYTES) throw new PairError(rest[0] !== OPEN ? 'kind' : 'damaged')
    return { sealed: join(rest.subarray(0, LABEL), key.key, rest.subarray(LABEL)), inner: part.inner, mark: part.mark }
}

export function checked(opened, m) {
    const { name, mark: inside } = untemplate(opened.template)
    if (inside !== m) throw new PairError('other')
    return name
}

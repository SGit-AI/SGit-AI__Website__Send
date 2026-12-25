/* read.mjs: from a text or a file to a public key, for /tools/read-a-key/. It asks nobody and stores nothing.
 *
 * Every public key is turned into one form, SPKI DER, the bytes inside a "PUBLIC KEY" block. So the same key has the same fingerprint in every
 * form that it comes in, and two keys are the same when these bytes are. What this page cannot read whole, it refuses, and it never shows a guess.
 * No error holds a part of what was given. */
import { keys } from './api.mjs'

const subtle = crypto.subtle
const fail = (code, message) => { throw Object.assign(new Error(message), { code }) }
const damaged = () => fail('EDAMAGED', 'This key is damaged or incomplete. Copy all of it again.')
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
const from = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16))
const sha = async bytes => new Uint8Array(await subtle.digest('SHA-256', bytes))
export const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
function base64(text) {
    const s = text.replace(/\s+/g, '').replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/')
    if (!s || !/^[A-Za-z0-9+/]+$/.test(s) || s.length % 4 === 1) damaged()
    return Uint8Array.from(atob(s), c => c.charCodeAt(0))
}

/** The fingerprint, short as Send and sgit write it, and long as two people read it to each other: the start of SHA-256 of the SPKI DER. */
export async function prints(der) {
    const all = hex(await sha(der))
    return { short: `sha256:${all.slice(0, 16)}`, long: all.slice(0, 32).match(/.{4}/g).join(' ') }
}

// ---------- DER ----------
/** One piece at `at`: its tag, what is in it, and where the next one starts. */
function piece(b, at) {
    let n = b[at + 1], start = at + 2
    if (n & 0x80) { const k = n & 0x7f; if (!k || k > 3) damaged(); n = 0; for (let i = 0; i < k; i++) n = n * 256 + b[start++]; if (n < 128 || n < 256 ** (k - 1)) damaged() }
    if (!(start + n <= b.length)) damaged()
    return { tag: b[at], in: b.subarray(start, start + n), end: start + n }
}
/** The pieces that fill the bytes, all of them. */
function pieces(b) { const out = []; for (let at = 0; at < b.length;) { const p = piece(b, at); out.push(p); at = p.end } return out }
function der(tag, ...parts) {
    const inside = parts.flatMap(p => [...p]), n = inside.length
    return Uint8Array.from([tag, ...(n < 128 ? [n] : n < 256 ? [0x81, n] : n < 65536 ? [0x82, n >> 8, n & 255] : [0x83, n >> 16, n >> 8 & 255, n & 255]), ...inside])
}
const SEQUENCE = 0x30, INTEGER = 2, BITS = 3, OCTETS = 4, NOTHING = 5, OID = 6
const integer = bytes => { let i = 0; while (i < bytes.length - 1 && !bytes[i]) i++; const n = bytes.subarray(i); return der(INTEGER, n[0] & 0x80 ? [0] : [], n) }

const RSA = '2a864886f70d010101', EC = '2a8648ce3d0201'
const CURVES = { '2a8648ce3d030107': ['P-256', 32], '2b81040022': ['P-384', 48], '2b81040023': ['P-521', 66], '2b8104000a': ['secp256k1', 32] }
const SMALL = { '2b6570': ['Ed25519, for signing', 32, 256], '2b6571': ['Ed448, for signing', 57, 456], '2b656e': ['X25519, for encryption', 32, 256], '2b656f': ['X448, for encryption', 56, 448] }
const rsaSpki = (n, e) => der(SEQUENCE, der(SEQUENCE, der(OID, from(RSA)), der(NOTHING)), der(BITS, [0], der(SEQUENCE, integer(n), integer(e))))
const ecSpki = (curve, point) => der(SEQUENCE, der(SEQUENCE, der(OID, from(EC)), der(OID, from(Object.keys(CURVES).find(k => CURVES[k][0] === curve) ?? fail('EKIND', UNKNOWN)))), der(BITS, [0], point))
const smallSpki = (oid, point) => der(SEQUENCE, der(SEQUENCE, der(OID, from(oid))), der(BITS, [0], point))
const UNKNOWN = 'This is a key of a kind that this page does not know. We did not read it.'

/** { der, kind, size, fits } of a public key as SPKI DER. fits: Send can lock something for it. */
async function describe(bytes) {
    const whole = piece(bytes, 0); if (whole.tag !== SEQUENCE || whole.end !== bytes.length) damaged()
    const [how, key, ...more] = pieces(whole.in); if (how?.tag !== SEQUENCE || key?.tag !== BITS || key.in[0] !== 0 || more.length) damaged()
    const [id, about] = pieces(how.in), oid = id?.tag === OID ? hex(id.in) : damaged(), point = key.in.subarray(1)
    if (oid === RSA) {
        const list = pieces(point), numbers = list[0]?.tag === SEQUENCE && list.length === 1 ? pieces(list[0].in) : damaged()
        if (numbers.length !== 2 || numbers.some(n => n.tag !== INTEGER || !n.in.length || n.in[0] & 0x80)) damaged()
        const [n, e] = numbers.map(x => BigInt('0x' + hex(x.in))), size = n.toString(2).length
        if (!(n & e & 1n) || size < 512) damaged()
        return { der: rsaSpki(...numbers.map(x => x.in)), kind: 'RSA', size: `${size.toLocaleString('en-GB')} bits`, fits: size === 4096 && e === 65537n }
    }
    if (oid === EC) {
        const [curve, bytesOf] = about?.tag === OID && CURVES[hex(about.in)] || fail('EKIND', UNKNOWN)
        if (point[0] !== 4) fail('EKIND', 'This key is written in a short form that this page does not read. We cannot compare it.')
        if (point.length !== 2 * bytesOf + 1) damaged()
        if (curve.startsWith('P-')) try { await subtle.importKey('spki', bytes, { name: 'ECDSA', namedCurve: curve }, true, ['verify']) } catch (e) { if (e.name !== 'NotSupportedError') damaged() }      // is it a point of this curve?
        return { der: bytes, kind: `Elliptic curve (EC), ${curve}`, size: `${curve === 'P-521' ? 521 : bytesOf * 8} bits`, fits: false }
    }
    if (SMALL[oid]) { const [kind, n, size] = SMALL[oid]; if (point.length !== n) damaged(); return { der: bytes, kind, size: `${size} bits`, fits: false } }
    return fail('EKIND', UNKNOWN)
}

// ---------- the forms that a public key comes in ----------
const block = name => new RegExp(`-----BEGIN ${name}-----([\\s\\S]*?)-----END ${name}-----`, 'g')
const SSH = /(?:^|[\s"])(ssh-rsa|ssh-ed25519|ecdsa-sha2-nistp(?:256|384|521)) +(AAAA[A-Za-z0-9+/]+=*)/g
const NONE = 'There is no key in this that we can find.'
const spkiOf = async publicKey => new Uint8Array(await subtle.exportKey('spki', publicKey))
const rsaNumbers = bytes => { const whole = piece(bytes, 0), numbers = pieces(whole.in); if (whole.tag !== SEQUENCE || whole.end !== bytes.length || numbers.length !== 2) damaged(); return numbers.map(n => n.in) }
const spkiOfJwk = ({ kty, crv, n, e, x, y }) => kty === 'RSA' && n && e ? rsaSpki(base64(n), base64(e))
    : kty === 'EC' && x && y ? ecSpki(crv, [4, ...base64(x), ...base64(y)])
    : kty === 'OKP' && x ? smallSpki(Object.keys(SMALL).find(k => SMALL[k][0].startsWith(crv + ',')) ?? fail('EKIND', UNKNOWN), base64(x)) : fail('EKIND', UNKNOWN)

/** The key in one line of OpenSSH, and the fingerprint that `ssh-keygen -l` says. */
async function fromSsh(name, text) {
    const b = base64(text), parts = []
    for (let at = 0; at < b.length;) { const n = (b[at] << 24 | b[at + 1] << 16 | b[at + 2] << 8 | b[at + 3]) >>> 0; if (!(at + 4 + n <= b.length)) damaged(); parts.push(b.subarray(at + 4, at += 4 + n)) }
    if (new TextDecoder().decode(parts[0]) !== name || parts.length !== (name === 'ssh-ed25519' ? 2 : 3)) damaged()
    const der = name === 'ssh-rsa' ? rsaSpki(parts[2], parts[1]) : name === 'ssh-ed25519' ? smallSpki('2b6570', parts[1]) : ecSpki(`P-${name.slice(-3)}`, parts[2])
    return { ...await describe(der), ssh: 'SHA256:' + btoa(String.fromCharCode(...await sha(b))).replace(/=+$/, '') }
}

/** A public key from a text: a PEM block, a line of OpenSSH, a JWK, the bundle of sgit, or the text or link of Send. */
export async function readText(input) {
    const text = String(input).trim()
    if (/(?:^|[#\s])to\.[\w-]{20}/.test(text) || (text.startsWith('{') && /"encrypt"\s*:/.test(text))) return describe(await spkiOf((await keys.readPublicKey(text)).publicKey))
    if (text.startsWith('{')) { let o; try { o = JSON.parse(text) } catch { damaged() } return describe(typeof o.kty === 'string' ? spkiOfJwk(o) : fail('ENOKEY', NONE)) }
    const found = [...[...text.matchAll(block('PUBLIC KEY'))].map(m => () => describe(base64(m[1]))),
        ...[...text.matchAll(block('RSA PUBLIC KEY'))].map(m => () => describe(rsaSpki(...rsaNumbers(base64(m[1]))))),
        ...[...text.matchAll(SSH)].map(m => () => fromSsh(m[1], m[2]))]
    if (found.length > 1) fail('EMORE', 'There is more than one key in this. Paste one of them.')
    if (found.length) return found[0]()
    if (/-----BEGIN (RSA )?PUBLIC KEY/.test(text)) damaged()
    if (/-----BEGIN CERTIFICATE/.test(text)) fail('EKIND', 'This is a certificate. There is a public key in it, but this page reads only the key by itself.')
    if (/-----BEGIN PGP PUBLIC/.test(text)) fail('EKIND', 'This is a PGP key. This page does not read that kind.')
    if (/(?:^|[#\s])s\.[\w-]{20}/.test(text)) fail('ENOKEY', 'This is not a key. It is something that Send encrypted: a secret, or the backup of a key.')
    if (/^(sha256|SHA256):[\w+/]+$/.test(text) || /^([0-9a-f]{4} ){7}[0-9a-f]{4}$/i.test(text)) fail('ENOKEY', 'This is a fingerprint, and not a key. Paste the key, and compare the fingerprint with your eyes.')
    const bare = /^[A-Za-z0-9+/=\s_-]{60,}$/.test(text) && bareDer(text)
    return bare ? describe(bare) : fail('ENOKEY', NONE)
}
const bareDer = text => { try { const b = base64(text); return b[0] === SEQUENCE ? b : null } catch { return null } }
export const readBytes = bytes => describe(bytes)
/** Is the whole of it one piece of DER? A text can begin with the same byte, which is the digit 0. */
export const isDer = b => { try { return b[0] === SEQUENCE && piece(b, 0).end === b.length } catch { return false } }

// ---------- a private key: seen before anything else happens with it ----------
const PRIVATE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY|BEGIN SSH2 ENCRYPTED PRIVATE|PuTTY-User-Key-File-\d|\bprivate\.[\w-]{20}/
/** DER that starts with a version number is a private key, PKCS#8, PKCS#1 or SEC 1. A public one starts with a sequence. */
export const privateBytes = b => { try { return b[0] === SEQUENCE && pieces(piece(b, 0).in)[0]?.tag === INTEGER && pieces(piece(b, 0).in).length > 2 } catch { return false } }
export function isPrivate(text) {
    if (PRIVATE.test(text) || (/"kty"/.test(text) && /"(d|k)"\s*:/.test(text))) return true
    const bare = /^[A-Za-z0-9+/=\s_-]{60,}$/.test(text.trim()) && bareDer(text)
    return !!bare && privateBytes(bare)
}

/** Do these two belong together? We try it: what the public half locks, the private one opens, or what the private one signs, the public one confirms. */
async function pair(how, privateKey, jwk) {
    const signs = how.name !== 'RSA-OAEP', publicKey = await subtle.importKey('jwk', jwk, how, true, [signs ? 'verify' : 'encrypt']), way = { name: how.name, hash: 'SHA-256' }, text = crypto.getRandomValues(new Uint8Array(32))
    return signs ? subtle.verify(way, publicKey, await subtle.sign(way, privateKey, text), text) : same(new Uint8Array(await subtle.decrypt(way, privateKey, await subtle.encrypt(way, publicKey, text))), text)
}

/**
 * The public half that belongs to a private key, or null when we cannot say it for certain. The browser reads the private key and gives the
 * numbers of its public half, and then the two are tried on each other. A public half that only stands beside the private key is never believed.
 */
export async function publicHalf(given) {
    try {
        if (typeof given === 'string' && /\bprivate\.[\w-]{20}/.test(given)) return await describe(await spkiOf((await keys.importPrivateKey(given)).publicKey))
        let b = given
        if (typeof given === 'string') {
            const pkcs8 = [...given.matchAll(block('PRIVATE KEY'))], pkcs1 = [...given.matchAll(block('RSA PRIVATE KEY'))]
            if (pkcs8.length + pkcs1.length > 1) return null
            b = pkcs8.length ? base64(pkcs8[0][1]) : pkcs1.length ? der(SEQUENCE, der(INTEGER, [0]), der(SEQUENCE, der(OID, from(RSA)), der(NOTHING)), der(OCTETS, base64(pkcs1[0][1]))) : bareDer(given)
        }
        if (!b) return null
        for (const [how, use] of [[{ name: 'RSA-OAEP', hash: 'SHA-256' }, 'decrypt'], ...['P-256', 'P-384', 'P-521'].map(namedCurve => [{ name: 'ECDSA', namedCurve }, 'sign']), [{ name: 'Ed25519' }, 'sign']])
            try {
                const privateKey = await subtle.importKey('pkcs8', b, how, true, [use]), { kty, crv, n, e, x, y } = await subtle.exportKey('jwk', privateKey), jwk = JSON.parse(JSON.stringify({ kty, crv, n, e, x, y }))
                if (await pair(how, privateKey, jwk)) return await describe(spkiOfJwk(jwk))
            } catch { /* not this kind */ }
    } catch { /* not a key that we can read */ }
    return null
}

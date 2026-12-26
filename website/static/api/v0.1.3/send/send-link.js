/* send-link.js, api.send.sgit.ai v0.1.3
 *
 * The share link grammar. Everything that identifies or unlocks a thing travels in the URL fragment, after "#",
 * which a browser never sends to the server that serves the page. These shapes are recognised:
 *
 *   #<transfer_id>/<key>      a transfer, with its 43-character key: the link is the whole credential
 *   #<transfer_id>/s.<locked> a transfer, with its key locked by a passphrase or to one person, see sealKey in send-secret.js
 *   #<transfer_id>            a transfer, link only: the key travels by a second channel
 *   #<word-word-1234>         a friendly token: one string derives the transfer id and the key
 *   #<credential>:<vault_id>  a vault: a vault key (read and write) or a read key (read only), prefixed or bare
 *   #s.<sealed secret>        a sealed secret: the link holds the encrypted secret itself, see send-secret.js
 *   #to.<public key>          somebody's public key: the page that sends puts them in as the recipient, see send-keys.js
 *   #private.<private key>    a private key in our short form, which does not belong in a link: named, so that a page can warn
 *
 * Parsing rules, the ones send.sgraph.ai's download page has: split on the first "/", and truncate at "|", which is
 * reserved. A vault key is told from a read key by its declared prefix first and by its shape second (64 hex
 * characters before the colon is a read key; anything else is a passphrase, which is write access).
 */
import { isFriendlyToken } from './send-friendly.js'
import { isKeyString, base64urlToBytes } from './send-crypto.js'
import { MARK, wholeLengths } from './send-secret.js'

export const RECIPIENT          = 'to.'                                          // the mark of a public key in a link
export const PRIVATE            = 'private.'                                     // the mark of a private key, a word that nobody can miss
export const PREFIX_VAULT       = 'sgit_private_vault_'
export const PREFIX_READ_PUBLIC = 'sgit_public_read_'
export const PREFIX_READ_PRIV   = 'sgit_private_read_'
export const PREFIXES           = [PREFIX_VAULT, PREFIX_READ_PRIV, PREFIX_READ_PUBLIC, 'sgit_vk1_', 'sgit_rk1_']
export const RE_TRANSFER_ID     = /^[a-z0-9]{8,32}$/i
export const RE_VAULT_ID        = /^[a-z0-9]{4,24}$/

export function stripPrefix(s) {
    const t = String(s || '').trim()
    for (const p of PREFIXES) if (t.startsWith(p)) return t.slice(p.length)
    return t
}

/** 'vault' | 'read-public' | 'read-private' | 'unknown': what the credential declares, never what it looks like. */
export function classifyCredential(s) {
    const t = String(s || '').trim()
    if (t.startsWith(PREFIX_READ_PUBLIC))                                  return 'read-public'
    if (t.startsWith(PREFIX_READ_PRIV) || t.startsWith('sgit_rk1_'))       return 'read-private'
    if (t.startsWith(PREFIX_VAULT)     || t.startsWith('sgit_vk1_'))       return 'vault'
    return 'unknown'
}

/** { kind: 'vault' | 'read', secret, vaultId, declared, credential } or null when it is not a vault credential. */
export function parseVaultCredential(s) {
    const raw  = String(s || '').trim()
    const bare = stripPrefix(raw)
    const i    = bare.lastIndexOf(':')
    if (i <= 0) return null
    const secret = bare.slice(0, i), vaultId = bare.slice(i + 1)
    if (!RE_VAULT_ID.test(vaultId) || !secret) return null
    const declared = classifyCredential(raw)
    const kind = declared === 'vault' ? 'vault'
               : declared.startsWith('read') ? 'read'
               : (/^[a-f0-9]{64}$/.test(secret) ? 'read' : 'vault')          // the shape, only when nothing was declared
    return { kind, secret, vaultId, declared, credential: raw }
}

/** The fragment of a URL or a bare hash, parsed. Never throws: unknown shapes come back as { kind: 'unknown' }. */
export function parseFragment(input) {
    let h = String(input || '')
    const at = h.indexOf('#')
    if (at >= 0) h = h.slice(at + 1)
    try { h = decodeURIComponent(h) } catch (e) { /* keep as is */ }
    h = h.trim()
    const bar = h.indexOf('|')
    if (bar >= 0) h = h.slice(0, bar)
    if (!h) return { kind: 'empty' }
    if (isFriendlyToken(h)) return { kind: 'friendly', token: h }
    const vault = parseVaultCredential(h)
    if (vault) return { ...vault, kind: vault.kind === 'vault' ? 'vault-key' : 'read-key' }
    if (h.startsWith(MARK)) return { kind: 'secret', sealed: h.replace(/\s+/g, '') }                // damaged ones too: secret.inspect says so
    if (/^to\.[\w\s-]+$/.test(h)) return { kind: 'recipient', to: h.replace(/\s+/g, '') }             // damaged ones too: keys.readPublicKey says so
    if (/^private\.[\w\s-]+$/.test(h)) return { kind: 'private-key', privateKey: h.replace(/\s+/g, '') }
    const slash = h.indexOf('/')
    const id  = slash >= 0 ? h.slice(0, slash) : h
    const key = slash >= 0 ? h.slice(slash + 1) : ''
    if (RE_TRANSFER_ID.test(id) && (!key || isKeyString(key))) return { kind: 'transfer', transferId: id, key: key || null }
    const part = RE_TRANSFER_ID.test(id) ? parseKeyPart(key) : null
    if (part) return { kind: 'transfer', transferId: id, ...part }
    return { kind: 'unknown', raw: h }
}

/**
 * The key part of a link, what stands after the last "/": { key } for the 43 characters, { key: null, sealedKey } for a
 * locked one, or null for anything else. One rule for every place where a file can live. A damaged locked key is
 * still one: secret.openKey says that it is damaged, and that is a better answer than "not a link".
 */
export function parseKeyPart(input) {
    const k = String(input ?? '').trim()
    if (isKeyString(k)) return { key: k }
    if (/^s\.[\w\s-]*$/.test(k)) return { key: null, sealedKey: k.replace(/\s+/g, '') }
    return null
}

/**
 * The sealed secret in a block of text with other words around it, as "s.…" for secret.fromText, or null when there is
 * none. Spaces and line breaks inside it are taken out. Its checksum says where it ends, so words may follow it. With
 * more than one, the last whole one is taken. When none is whole the last damaged one comes back, so that the page
 * can say "damaged". Never throws.
 */
export function findSecret(input) {
    const s = String(input ?? '')
    let damaged = null
    for (let at = s.lastIndexOf(MARK); at >= 0; at = at ? s.lastIndexOf(MARK, at - 1) : -1) {
        if (at && /[\w-]/.test(s[at - 1])) continue                                // the end of a word, "secrets.", is not the mark
        const run   = /^[\w\s-]*/.exec(s.slice(at + MARK.length))[0]
        const parts = run.split(/\s+/).filter(Boolean), body = parts.join('')
        if (!body) continue
        const whole = wholeLengths(base64urlToBytes(body.length % 4 === 1 ? body.slice(0, -1) : body))
        const good  = n => n % 4 !== 1 && whole.has(Math.floor(n * 3 / 4))
        if (good(body.length)) return MARK + body
        let n = 0
        for (const p of parts) if (good(n += p.length)) return MARK + body.slice(0, n)
        damaged ??= MARK + body
    }
    return damaged
}

const base = (b) => String(b || '').replace(/[#?].*$/, '').replace(/\/?$/, '/')

/** The link for a transfer: with its key, with its locked key ("s.…"), or link only. */
export function transferLink({ openUrl, transferId, key = null }) {
    if (!RE_TRANSFER_ID.test(transferId || '')) throw new TypeError('transferLink: transferId')
    return `${base(openUrl)}#${transferId}${key ? '/' + key : ''}`
}

/** The link for a friendly token. */
export function friendlyLink({ openUrl, token }) {
    if (!isFriendlyToken(token)) throw new TypeError('friendlyLink: not a friendly token')
    return `${base(openUrl)}#${token}`
}

/** The link for a vault credential: pass a read key to share reading, never a vault key on a page. */
export function vaultLink({ openUrl, credential }) {
    if (!parseVaultCredential(credential)) throw new TypeError('vaultLink: not a vault credential')
    return `${base(openUrl)}#${String(credential).trim()}`
}

/** The read key with the public prefix, as a page may print it. */
export function publicReadKey(readKeyHex, vaultId) {
    if (!/^[a-f0-9]{64}$/.test(readKeyHex) || !RE_VAULT_ID.test(vaultId)) throw new TypeError('publicReadKey')
    return `${PREFIX_READ_PUBLIC}${readKeyHex}:${vaultId}`
}

/** The vault key with the private prefix, as sgit prints it. Never put this in a page, a repository or a log. */
export function privateVaultKey(passphrase, vaultId) {
    if (!passphrase || !RE_VAULT_ID.test(vaultId)) throw new TypeError('privateVaultKey')
    return `${PREFIX_VAULT}${passphrase}:${vaultId}`
}

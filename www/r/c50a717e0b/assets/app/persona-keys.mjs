/* app/persona-keys.mjs, with its comments: website/assets/app/persona-keys.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { makeSigningKey, makeCard } from '../secret/key-card.mjs'

export async function nameOf(key) {
    const all = new Uint8Array(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', key)))
    return 'Persona ' + [...all.slice(-2)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()
}

export async function makeInMemory(send, { name } = {}) {
    const t0 = performance.now()
    const [pair, signing] = await Promise.all([send.keys.makeKeyPair(), makeSigningKey()])
    name ??= await nameOf(pair.publicKey)
    const [card, fingerprint, publicText] = await Promise.all([makeCard({ encryptKey: pair.publicKey, signing, name }), send.keys.fingerprint(pair.publicKey), send.keys.publicKeyText(pair.publicKey)])
    return { name, fingerprint, publicText, pair, signing, card, ms: Math.round(performance.now() - t0) }
}

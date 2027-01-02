/* persona-keys.mjs (Issues__Send #843): the keys of a persona, made in this page's memory and nowhere else. Nothing here stores, and nothing
 * here sends: it gives back what was made, and whoever keeps it does so on purpose. The same keys as a persona has today: RSA-OAEP 4096 to
 * encrypt (send.keys.makeKeyPair), P-256 to sign, and the key card (#410) that joins them, with the name of a persona that has none yet. Lean on purpose: no page code,
 * so that it can come after the first page is quiet without making it heavier.
 *
 *   makeInMemory(send, { name })  -> { name, fingerprint, publicText, pair, signing, card, ms }
 *     name: "Persona FB27" when none is given. ms: how long it took, for the measurements of #843. */
import { makeSigningKey, makeCard } from '../secret/key-card.mjs'

/** "Persona FB27" (#1064): the same in every language, until the person gives a name. The four are the last of the whole SHA-256 of the key. Our pages show no more than its first 32, so nobody finds these in a number that people compare. A label and no
 *  proof: there are 65,536 of them, and anybody can make a key that has the same. */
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

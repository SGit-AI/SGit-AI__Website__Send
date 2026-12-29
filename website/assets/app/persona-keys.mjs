/* persona-keys.mjs (Issues__Send #843): the keys of a persona, made in this page's memory and nowhere else. Nothing here stores, and nothing
 * here sends: it gives back what was made, and whoever keeps it does so on purpose. The same keys as a persona has today: RSA-OAEP 4096 to
 * encrypt (send.keys.makeKeyPair), P-256 to sign, and the key card (#410) that joins them, with a made-up name. Lean on purpose: no page code,
 * so that it can come after the first page is quiet without making it heavier.
 *
 *   makeInMemory(send, { name })  -> { name, fingerprint, publicText, pair, signing, card, ms }
 *     name: the made-up one when none is given. ms: how long it took, for the measurements of #843. */
import { makeSigningKey, makeCard } from '../secret/key-card.mjs'
import { madeUpName } from './made-up-name.mjs'

export async function makeInMemory(send, { name = madeUpName() } = {}) {
    const t0 = performance.now()
    const [pair, signing] = await Promise.all([send.keys.makeKeyPair(), makeSigningKey()])
    const [card, fingerprint, publicText] = await Promise.all([makeCard({ encryptKey: pair.publicKey, signing, name }), send.keys.fingerprint(pair.publicKey), send.keys.publicKeyText(pair.publicKey)])
    return { name, fingerprint, publicText, pair, signing, card, ms: Math.round(performance.now() - t0) }
}

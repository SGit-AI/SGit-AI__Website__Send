/* app/persona-keys.mjs, with its comments: website/assets/app/persona-keys.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { makeSigningKey, makeCard } from '../secret/key-card.mjs'
import { madeUpName } from './made-up-name.mjs'

export async function makeInMemory(send, { name = madeUpName() } = {}) {
    const t0 = performance.now()
    const [pair, signing] = await Promise.all([send.keys.makeKeyPair(), makeSigningKey()])
    const [card, fingerprint, publicText] = await Promise.all([makeCard({ encryptKey: pair.publicKey, signing, name }), send.keys.fingerprint(pair.publicKey), send.keys.publicKeyText(pair.publicKey)])
    return { name, fingerprint, publicText, pair, signing, card, ms: Math.round(performance.now() - t0) }
}

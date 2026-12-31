/* app/lock.js, with its comments: website/assets/app/lock.js of github.com/SGit-AI/SGit-AI__Website__Send */

export async function lockFile(send, file, how, { friendlyToken = null, onProgress = () => {} } = {}) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (friendlyToken && how.opens !== 'open') throw new TypeError('words to say are a key by themselves, so they do not go with another way to open it')
    const { payload, keyString } = await send.lockFile({ bytes, filename: file.name, friendlyToken, onProgress })
    if (how.opens !== 'open') onProgress('key')
    return { payload, keyString, keyPart: await lockKey(send, keyString, how), size: bytes.length }
}
export const lockKey = async (send, keyString, how) => how.opens === 'pair' ? null : how.opens === 'open' ? keyString : send.secret.sealKey({ keyString, ...opener(how) })

export async function lockSecret(send, text, how, endsAt, template = '') {
    return send.secret.toText(await send.secret.seal({ text, template, endsAt, ...opener(how) }))
}

const opener = how => { if (how.opens === 'pair') throw new TypeError('pair'); return openerOf(how) }          // never one secret that opens alone
const openerOf = how => how.opens === 'person' ? { opens: 'person', to: how.to.publicKey } : how.opens === 'passphrase' ? { opens: 'passphrase', passphrase: how.passphrase } : { opens: 'open' }

export async function recipientFrom(send, input) {
    const { publicKey, fingerprint } = await send.keys.readPublicKey(input)
    return { publicKey, fingerprint, label: '', compare: await send.keys.compareText(publicKey) }
}

export const lockedHow = how => how.opens === 'person' ? ` (for the key ${how.to.fingerprint})` : how.opens === 'passphrase' ? ' (with a passphrase)' : ''

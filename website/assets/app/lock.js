/* lock.js: locking, apart from where the locked thing goes. It answers "Who can open it?" in one way for a file and for a
 * secret, and it never stores or sends anything.
 *
 *   how = { opens: 'open' }                                             whoever has the link or the picture
 *       | { opens: 'passphrase', passphrase }                           and also knows the passphrase
 *       | { opens: 'person', to: { publicKey, fingerprint, label } }    one person, with their key
 *
 *   lockFile(send, file, how)  ->  { payload, keyPart, size }
 *       payload    the locked bytes, for whichever place stores them: a transfer, a Google Drive, anything
 *       keyPart    what goes after the "/" in the link: the 43 characters, or the locked key "s.…"
 *                  (null with a friendly token). The bare key of a locked one is never given back, so no place can keep it
 *       size       the bytes of the file before it was locked
 *   lockSecret(send, text, how, endsAt)  ->  the text "s.…", for a picture or a block of text. Never for a link: issue 299
 */

/** The file and its name, locked under a fresh key, and that key as the link may carry it. onProgress: 'encrypt', then 'key'. */
export async function lockFile(send, file, how, { friendlyToken = null, onProgress = () => {} } = {}) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (friendlyToken && how.opens !== 'open') throw new TypeError('words to say are a key by themselves, so they do not go with another way to open it')
    const { payload, keyString } = await send.lockFile({ bytes, filename: file.name, friendlyToken, onProgress })
    if (how.opens === 'open') return { payload, keyPart: keyString, size: bytes.length }
    onProgress('key')
    return { payload, keyPart: await send.secret.sealKey({ keyString, ...opener(how) }), size: bytes.length }
}

export async function lockSecret(send, text, how, endsAt) {
    return send.secret.toText(await send.secret.seal({ text, endsAt, ...opener(how) }))
}

const opener = how => how.opens === 'person' ? { opens: 'person', to: how.to.publicKey } : how.opens === 'passphrase' ? { opens: 'passphrase', passphrase: how.passphrase } : { opens: 'open' }

/** Whose key it is, from whatever was pasted: { publicKey, fingerprint, label, compare }. A list of contacts gives the same four. compare is the longer text that two people compare. */
export async function recipientFrom(send, input) {
    const { publicKey, fingerprint } = await send.keys.readPublicKey(input)
    return { publicKey, fingerprint, label: '', compare: await send.keys.compareText(publicKey) }
}

/** How it is locked, for the label in the keyring of the sender, after the name of the file. */
export const lockedHow = how => how.opens === 'person' ? ` (for the key ${how.to.fingerprint})` : how.opens === 'passphrase' ? ' (with a passphrase)' : ''

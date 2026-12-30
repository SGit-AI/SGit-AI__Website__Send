/* lock.js: locking, apart from where the locked thing goes. It answers "Who can open it?" in one way for a file and for a
 * secret, and it never stores or sends anything.
 *
 *   how = { opens: 'open' }                                             whoever has the link or the picture
 *       | { opens: 'passphrase', passphrase }                           and also knows the passphrase
 *       | { opens: 'person', to: { publicKey, fingerprint, label } }    one person, with their key
 *       | { opens: 'pair' }                                             two pictures (#522), cut by hand-over.js
 *
 *   lockFile(send, file, how)  ->  { payload, keyPart, keyString, size }
 *       payload    the locked bytes, for whichever place stores them: a transfer, a Google Drive, anything
 *       keyPart    what goes after the "/" in the link: the 43 characters, or the locked key "s.…"
 *                  (null with a friendly token). This, and never the bare key of a locked one, is what a place may keep
 *       keyString  the bare key, for the memory of the page that sends and for nothing else: how it is handed over is chosen after the sending (issue 418, hand-over.js)
 *       size       the bytes of the file before it was locked
 *   lockSecret(send, text, how, endsAt)  ->  the text "s.…", for a picture or a block of text. Never for a link: issue 299
 */

/** The file and its name, locked under a fresh key, and that key as the link may carry it. onProgress: 'encrypt', then 'key'. */
export async function lockFile(send, file, how, { friendlyToken = null, onProgress = () => {} } = {}) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (friendlyToken && how.opens !== 'open') throw new TypeError('words to say are a key by themselves, so they do not go with another way to open it')
    const { payload, keyString } = await send.lockFile({ bytes, filename: file.name, friendlyToken, onProgress })
    if (how.opens !== 'open') onProgress('key')
    return { payload, keyString, keyPart: await lockKey(send, keyString, how), size: bytes.length }
}
/** The key of a file as a link may carry it, and as the keyring keeps it: the 43 characters, or the locked key "s.…". */
export const lockKey = async (send, keyString, how) => how.opens === 'pair' ? null : how.opens === 'open' ? keyString : send.secret.sealKey({ keyString, ...opener(how) })

export async function lockSecret(send, text, how, endsAt, template = '') {
    return send.secret.toText(await send.secret.seal({ text, template, endsAt, ...opener(how) }))
}

const opener = how => { if (how.opens === 'pair') throw new TypeError('pair'); return openerOf(how) }          // never one secret that opens alone
const openerOf = how => how.opens === 'person' ? { opens: 'person', to: how.to.publicKey } : how.opens === 'passphrase' ? { opens: 'passphrase', passphrase: how.passphrase } : { opens: 'open' }

/** Whose key it is, from whatever was pasted: { publicKey, fingerprint, label, compare }. A list of contacts gives the same four. compare is the longer text that two people compare. */
export async function recipientFrom(send, input) {
    const { publicKey, fingerprint } = await send.keys.readPublicKey(input)
    return { publicKey, fingerprint, label: '', compare: await send.keys.compareText(publicKey) }
}

/** How it is locked, for the label in the keyring of the sender, after the name of the file. */
export const lockedHow = how => how.opens === 'person' ? ` (for the key ${how.to.fingerprint})` : how.opens === 'passphrase' ? ' (with a passphrase)' : ''

/* app/passkey.mjs, with its comments: website/assets/app/passkey.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { makeOptions, getOptions, RP_ID, b64u } from '../secret/keyring.mjs'

const rpId = () => location.hostname === 'localhost' ? 'localhost' : RP_ID          // localhost: the tests of this site, with a pretend authenticator
const fault = (code, message) => Object.assign(new Error(message), { code })
export const canPasskey = () => typeof PublicKeyCredential === 'function' && !!navigator.credentials?.create

export async function register({ name = 'Send' } = {}) {
    let c
    try { c = await navigator.credentials.create({ publicKey: makeOptions({ rpId: rpId(), userId: crypto.getRandomValues(new Uint8Array(16)), name }) }) } catch (e) { throw fault('ECANCEL', 'No passkey was made. Nothing changed.') }
    if (c?.getClientExtensionResults?.().prf?.enabled !== true) throw fault('ENOPRF', 'This device cannot open a keyring with a passkey. Keep using your eight words.')
    return { credentialId: b64u(c.rawId) }
}

export async function prfFor({ prfSalt, ids }) {
    let a
    try { a = await navigator.credentials.get({ publicKey: await getOptions({ rpId: rpId(), prfSalt, credentialIds: ids }) }) } catch (e) { throw fault('ECANCEL', 'The passkey did not answer, or you cancelled. Nothing changed.') }
    const first = a?.getClientExtensionResults?.().prf?.results?.first
    if (!first) throw fault('ENOPRF', 'This passkey gave nothing to open your key with. Use your eight words.')
    return { credentialId: b64u(a.rawId), prf: new Uint8Array(first) }
}

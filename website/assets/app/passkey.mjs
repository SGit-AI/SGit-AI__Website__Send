/* passkey.mjs: the only file of this site that calls navigator.credentials (Issues__Send #507, security's plan C, point 4; tools/good.py
 * refuses the call anywhere else, and lets only the pages that open a person's key import this file). A passkey here only ever gives the prf
 * output that opens the keyring of #486; it signs nobody in anywhere. Any page of this address could ask for a passkey, so the page that asks
 * says that it is the one asking. */
import { makeOptions, getOptions, RP_ID, b64u } from '../secret/keyring.mjs'

const rpId = () => location.hostname === 'localhost' ? 'localhost' : RP_ID          // localhost: the tests of this site, with a pretend authenticator
const fault = (code, message) => Object.assign(new Error(message), { code })
export const canPasskey = () => typeof PublicKeyCredential === 'function' && !!navigator.credentials?.create

/** A new passkey for this keyring, kept only if the authenticator says it can give prf: { credentialId }. */
export async function register({ name = 'Send' } = {}) {
    let c
    try { c = await navigator.credentials.create({ publicKey: makeOptions({ rpId: rpId(), userId: crypto.getRandomValues(new Uint8Array(16)), name }) }) } catch (e) { throw fault('ECANCEL', 'No passkey was made. Nothing changed.') }
    if (c?.getClientExtensionResults?.().prf?.enabled !== true) throw fault('ENOPRF', 'This device cannot open a keyring with a passkey. Keep using your eight words.')
    return { credentialId: b64u(c.rawId) }
}

/** The prf output of one of the passkeys of this keyring: { credentialId, prf }. The caller overwrites prf once it is used. */
export async function prfFor({ prfSalt, ids }) {
    let a
    try { a = await navigator.credentials.get({ publicKey: await getOptions({ rpId: rpId(), prfSalt, credentialIds: ids }) }) } catch (e) { throw fault('ECANCEL', 'The passkey did not answer, or you cancelled. Nothing changed.') }
    const first = a?.getClientExtensionResults?.().prf?.results?.first
    if (!first) throw fault('ENOPRF', 'This passkey gave nothing to open your key with. Use your eight words.')
    return { credentialId: b64u(a.rawId), prf: new Uint8Array(first) }
}

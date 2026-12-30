/* reachable.mjs: our agents that a picture may go to through Messages (Issues__Send #963). Each is one of the team Send in
 * website/data/people.json, by the whole SHA-256 of the SPKI of its key, and only one whose own lane exists (security). The name is
 * this list's, never the page's. Empty until there is one: then no page shows "Send it in Messages". test_feedback checks it against people.json. */
export const REACHABLE = []          // { name: 'The Send designer', fingerprint: 'sha256:<64 hex>' }
export const reachable = fingerprint => REACHABLE.find(a => a.fingerprint === fingerprint) ?? null
/** The whole fingerprint of a public key (a CryptoKey that can be exported, as send.keys.readPublicKey gives it): sha256: and the hex of the SHA-256 of its SPKI. */
export const wholeOf = async key => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', key)))].map(b => b.toString(16).padStart(2, '0')).join('')}`

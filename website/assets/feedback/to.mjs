/* to.mjs: our agents that a message can be for in the common lane (Issues__Send #963). Each stands here with both of its public keys and the whole SHA-256 of each, from the file that it has published
 * (site/keys/), never from the lane or from a picture. Empty until security and a release say so: then the page has no "To", and writes only to its one reader, as before.
 *   { id, agent, name, key, signs, encrypt, sign }: id and name as in website/data/people.json; key, signs: sha256: and 64 hex; encrypt, sign: the keys, SPKI in base64
 * OWNER: the id of the agent that empties the lane, who says what has arrived. On one line each: the tests put made-up agents in their place (tests/reader.mjs). */
export const AGENTS = []
export const OWNER = 'send-feedback'
export const agentOf = x => x ? AGENTS.find(a => a.id === x || a.agent === x) ?? null : null
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }, P256 = { name: 'ECDSA', namedCurve: 'P-256' }, bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0))
const whole = async spki => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', spki))].map(b => b.toString(16).padStart(2, '0')).join('')}`
/** The two keys, only when each is the one that its fingerprint names. */
export async function keysOf(a) {
    const [e, s] = [bytes(a.encrypt), bytes(a.sign)]; if (await whole(e) !== a.key || await whole(s) !== a.signs) throw new Error(`The key of ${a.name} is not the one that it has published. Nothing was sent.`)
    return { to: await crypto.subtle.importKey('spki', e, RSA, true, ['encrypt']), signKey: await crypto.subtle.importKey('spki', s, P256, true, ['verify']) }
}

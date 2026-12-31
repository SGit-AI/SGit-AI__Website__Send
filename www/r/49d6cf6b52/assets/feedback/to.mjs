/* feedback/to.mjs, with its comments: website/assets/feedback/to.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const AGENTS = []
export const OWNER = 'send-feedback'
export const agentOf = x => x ? AGENTS.find(a => a.id === x || a.agent === x) ?? null : null
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }, P256 = { name: 'ECDSA', namedCurve: 'P-256' }, bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0))
const whole = async spki => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', spki))].map(b => b.toString(16).padStart(2, '0')).join('')}`
export async function keysOf(a) {
    const [e, s] = [bytes(a.encrypt), bytes(a.sign)]; if (await whole(e) !== a.key || await whole(s) !== a.signs) throw new Error(`The key of ${a.name} is not the one that it has published. Nothing was sent.`)
    return { to: await crypto.subtle.importKey('spki', e, RSA, true, ['encrypt']), signKey: await crypto.subtle.importKey('spki', s, P256, true, ['verify']) }
}

/* signers.mjs: whose key is it? From our own list, and never from the picture (Issues__Send #857). A picture says who it is from, and anybody can write that.
 * The whole public key is here, and not a short number of it. They are the keys that the agents publish at https://conductor.agents.sovereignweb.site/keys/<name>.json
 * (bundle.sign). A new generation of an agent has a new key: add it, and leave the old one with `until`, so that old pictures keep their name. */
export const SIGNERS = [
    { name: 'cl-1.send.crm@dinis', x: 'd8ZOP5Wj8ZK8Obq1j7P_kB41Qf_Xc9FZYkyM8JHRWHY', y: 'rYeiyLNglPmNRmSPhSSK79lO-5kp-zv4BRkq9MlXP0Y' },
    { name: 'cl-1.send.conductor@dinis', x: 'JZYHJLg3DfByHHsHKxwSvxwTrcWQIAe5QQFMPd6JQww', y: 'eeOu1CYxbNlB9-PYA0C96EVqh2iV5CVcIucKkk6TEz0' },
]
/** The name of the signer in our list, or null. */
export const signerOf = ({ x, y }) => SIGNERS.find(s => s.x === x && s.y === y)?.name ?? null
/** The number of a key that we do not know, as the maker of the format writes it: five groups of four. */
export async function numberOf({ x, y }) { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${x}.${y}`))); return [...b].slice(0, 10).map(n => n.toString(16).padStart(2, '0')).join('').match(/.{4}/g).join(' ') }

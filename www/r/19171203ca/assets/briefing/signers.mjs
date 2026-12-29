/* briefing/signers.mjs, with its comments: website/assets/briefing/signers.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const SIGNERS = [
    { name: 'cl-1.send.crm@dinis', x: 'd8ZOP5Wj8ZK8Obq1j7P_kB41Qf_Xc9FZYkyM8JHRWHY', y: 'rYeiyLNglPmNRmSPhSSK79lO-5kp-zv4BRkq9MlXP0Y' },
    { name: 'cl-1.send.conductor@dinis', x: 'JZYHJLg3DfByHHsHKxwSvxwTrcWQIAe5QQFMPd6JQww', y: 'eeOu1CYxbNlB9-PYA0C96EVqh2iV5CVcIucKkk6TEz0' },
]
export const signerOf = ({ x, y }) => SIGNERS.find(s => s.x === x && s.y === y)?.name ?? null
export async function numberOf({ x, y }) { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${x}.${y}`))); return [...b].slice(0, 10).map(n => n.toString(16).padStart(2, '0')).join('').match(/.{4}/g).join(' ') }

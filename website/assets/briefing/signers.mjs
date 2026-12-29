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

/* Does a picture use one of our names without the key that goes with it? What to compare, and how: cl-1.security.semgrep, 29 December 2026. The words are brought to one plain form
 * first: small letters with no accents and no hidden signs, and each letter that looks like another one as that one. So "l" stands for 1, i and l. */
const SAME = { l: '1i|!ıіӏιɩ', o: '0оοσө', a: 'аαɑ4@', e: 'еεєҽ3', c: 'сϲς', d: 'ԁժ', n: 'пոη', s: 'ѕ5$', p: 'рρ', r: 'гᴦ', t: 'тτ7', u: 'υսц', m: 'мμ', v: 'νѵ', x: 'хχ', y: 'уγү', k: 'кκ', b: 'ьв8', h: 'һн', g: 'ɡ9', w: 'ωա', j: 'ј' }
const LOOKS = new Map(Object.entries(SAME).flatMap(([to, all]) => [...all].map(c => [c, to]))), BIG = new Map([['Β', 'b'], ['Η', 'h'], ['Ν', 'n'], ['Υ', 'y']])          // Greek capitals whose small letter looks like another one
const words = s => [...String(s).normalize('NFKC').replace(/\p{Cf}/gu, '')].map(c => BIG.get(c) ?? c).join('').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\s@]/gu, c => LOOKS.get(c) ?? c).replace(/rn/g, 'm').replace(/vv/g, 'w').split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const plain = s => words(s).join('')
/** Names that are ours and no agent's. Whole words: "Send" alone is a word that everybody writes. */
const OTHERS = ['SGit Send', 'SGitSend', 'the Send team', 'Send team', 'team of Send', 'equipa do Send', 'equipa Send', 'Dinis Cruz'].map(name => [name, words(name).join(' ')])
/** The fewest wrong letters with which `word` stands somewhere in `text`. */
function wrong(word, text) {
    let row = new Array(text.length + 1).fill(0)
    for (let i = 1; i <= word.length; i++) { const next = [i]; for (let j = 1; j <= text.length; j++) next[j] = Math.min(row[j - 1] + (word[i - 1] !== text[j - 1]), row[j] + 1, next[j - 1] + 1); row = next }
    return Math.min(...row)
}
/** The one of ours whose name the text uses, the nearest: two of our names can be near each other. maker: the text says who made it, so short forms and two wrong letters count, and spaces between letters. */
function used(text, maker) {
    const all = plain(text), row = ` ${words(text).join(' ')} `; if (!all) return null
    let best = null, least = Infinity
    for (const { name } of SIGNERS) {
        const who = plain(name.replace(/@.*/, '')), role = plain(name.replace(/^[^.]*\.|@.*/g, '')), a = wrong(who, all), b = maker ? wrong(role, all) : Infinity, far = a <= (maker ? 2 : 1) ? a : b <= (role.length > 9 ? 2 : 0) ? b + 1 : Infinity
        if (far < least) { least = far; best = name }
    }
    return best ?? OTHERS.find(([n, w]) => row.includes(` ${w} `) && (maker || n !== 'Send team')          // "Send team photos" is a good title
         || maker && /^(sgltsend|dlnlscruz)$/.test(w.replace(' ', '')) && all.includes(w.replace(' ', '')))?.[0] ?? null
}
/** The form of the names of all our agents, also of those that sign no briefing and of those that come later: cl-1.send.design@dinis. Read as it is, and with the letters that look alike. */
function likeAnAgent(text) {
    const as = String(text).normalize('NFKC').replace(/\p{Cf}/gu, '').toLowerCase(), seen = [...as].map(c => LOOKS.get(c) ?? c).join('').replace(/rn/g, 'm'), one = plain(text)
    return /(^|[^\p{L}\p{N}])c[lg]\s*[-_\u2010-\u2015]?\s*\d+\s*[.\u00b7\u2024]\s*\p{L}/u.test(as) || /(^|[^\p{L}\p{N}])c[lg]\s*[-_\u2010-\u2015\u2212]\s*[\dloeastbgz]{1,2}\s*[.\u00b7\u2024]\s*\p{L}/u.test(seen) || /[@a]\s*dlnls/.test(seen.replace(/i/g, 'l')) && as.includes('@') || one.includes(plain('sovereignweb')) || one.includes(plain('sgit.ai'))
}
/** name: of the signer, or null. makers: who it says made it. rest: the other places where a name can stand; one of ours writes about others all the time, so there it counts only for a strange key.
 *  Gives null, or the name of ours that is used, and whether it is said to be the maker. */
export function pretends(name, makers, rest = []) {
    for (const x of makers) { const is = used(x, true); if (is && is !== name) return { is, maker: true } }
    if (!name && makers.some(likeAnAgent)) return { is: 'cl-1.name@dinis', maker: true }
    if (!name) for (const x of rest) { const is = used(x, false); if (is) return { is, maker: false } }
    return null
}

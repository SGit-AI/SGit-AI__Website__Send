/* chance.mjs: the random numbers of the password tool, and the strength of what the tools make.
 *
 * The strength is never a guess about a text. It is counted from the choices: how many different results are possible, when each of
 * them is equally likely. bits = log2 of that number. */

/** A whole number from 0 to n - 1, each equally likely. The random numbers of the browser go from 0 to 2^32 - 1. What lies above the last
 *  whole multiple of n is thrown away and drawn again, because with it the small numbers would come more often. */
export function below(n, fill = a => crypto.getRandomValues(a)) {
    if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new RangeError('below: a whole number from 1 to 2^32')
    const top = Math.floor(2 ** 32 / n) * n, one = new Uint32Array(1)
    do fill(one); while (one[0] >= top)
    return one[0] % n
}

export const KINDS = { small: 'abcdefghijklmnopqrstuvwxyz', capital: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digit: '0123456789', sign: '!#$%&*+-.=?@^_~' }
export const ALIKE = 'Il1O0o'
/** The characters of each chosen kind, as a list of texts. */
export const alphabets = (kinds, noAlike) => kinds.map(k => [...KINDS[k]].filter(c => !noAlike || !ALIKE.includes(c)).join(''))

/** One password. Each character is drawn from all chosen kinds together. When a kind is missing, the WHOLE password is thrown away and
 *  drawn again. Nothing is put in afterwards, so every password that has all kinds is equally likely, and `passwords` counts them exactly. */
export function password(length, sets, random = below) {
    const all = sets.join('')
    if (!sets.length || length < sets.length) throw new RangeError('password: too short for its kinds')
    for (;;) {
        const made = Array.from({ length }, () => all[random(all.length)])
        if (sets.every(s => made.some(c => s.includes(c)))) return made.join('')
    }
}

/** How many passwords of this length have at least one character of each kind, as a BigInt: all of them, less those without one kind, plus those without two, and so on. */
export function passwords(length, sets) {
    const all = sets.reduce((n, s) => n + s.length, 0)
    let count = 0n
    for (let out = 0; out < 1 << sets.length; out++) {
        const left = sets.filter((_, i) => out >> i & 1), n = BigInt(all - left.reduce((sum, s) => sum + s.length, 0)) ** BigInt(length)
        count += left.length % 2 ? -n : n
    }
    return count
}

/** log2 of a BigInt. */
export function bits(count) {
    const s = count.toString(2), top = s.slice(0, 53)
    return Math.log2(parseInt(top, 2)) + s.length - top.length
}

const SPEED = 1e12                                       // guesses in one second: a million million
const UNITS = [['about 1 second', 1], ['about 1 minute', 60], ['about 1 hour', 3600], ['about 1 day', 86400], ['about 1 year', 31557600]]          // each as a whole, for the page in another language
/** How long such a program needs on average, which is for half of them. */
export function howLong(count) {
    const seconds = 2 ** (bits(count) - 1) / SPEED, years = seconds / 31557600
    if (seconds < 1) return 'less than a second'
    if (years > 14e9) return 'longer than the universe is old'
    const [one, size] = UNITS.findLast(([, s]) => seconds >= s), about = seconds / size, n = about < 3 ? Number(about.toFixed(1)) : Number(about.toPrecision(about < 10 ? 1 : 2))
    if (n >= 1e9) return `about ${n / 1e9} thousand million years`
    if (n >= 1e6) return `about ${n / 1e6} million years`
    return n === 1 ? one : `about ${n.toLocaleString('en-GB')} ${one.slice(8)}s`
}

/** { bits, why, use }: the number, the one sentence that explains it, and what it is good for. */
export function strength(count, noun, more) {
    const b = bits(count)
    return {
        bits: `About ${Math.round(b)} bits`,
        why: `We count this from your choices: every ${noun} that fits them is equally likely, and a program that tries a million million of them each second needs, on average, ${howLong(count)}.`,
        use: b >= 80 ? `Good also for what somebody can copy and then guess at for years: a password manager, a disk, a backup.`
            : b >= 45 ? `Good where each guess is slow, or where somebody gets only a few tries. Too weak for what somebody can copy and then guess at for years, such as a password manager, a disk or a backup. ${more}`
            : `Weak. Only for a place that stops after a few wrong tries. ${more}`,
        level: b >= 80 ? 'strong' : b >= 45 ? 'middle' : 'weak',
    }
}

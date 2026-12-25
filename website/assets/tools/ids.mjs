/* ids.mjs: UUIDs, as RFC 9562 says (Issues__Send #415). Pure functions, so that tests/test_tools.mjs can count them in Node too.
 *   v4(): 122 random bits. v7(): the time in milliseconds first, so that they sort in the order in which they were made, and then random bits.
 *   Several v7 in the same millisecond count up in rand_a (12 bits, method 1 of RFC 9562, section 6.2), so that they still sort; when it is full, the time goes on by one.
 *   shape(bytes, { dashes, capitals, braces }): the text, as people and Windows write it. A UUID is a name, not a secret. */
const random = n => crypto.getRandomValues(new Uint8Array(n)), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('')

export function v4() {
    const b = random(16); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80; return b
}

let last = 0, counter = 0
export function v7(now = Date.now()) {
    const b = random(16)
    if (now > last) { last = now; counter = ((b[6] & 0x07) << 8) | b[7] }          // a new millisecond: rand_a starts at a random place in its lower half, so there is room to count
    else if (++counter > 0xfff) { last++; counter = ((b[6] & 0x07) << 8) | b[7] }      // the same millisecond, or a clock that went back: count on; full, then the next millisecond
    for (let i = 0, t = last; i < 6; i++, t = Math.floor(t / 256)) b[5 - i] = t % 256
    b[6] = 0x70 | (counter >> 8); b[7] = counter & 0xff; b[8] = (b[8] & 0x3f) | 0x80
    return b
}

export function shape(b, { dashes = true, capitals = false, braces = false } = {}) {
    const h = hex(b), parts = [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)], text = dashes ? parts.join('-') : h
    const cased = capitals ? text.toUpperCase() : text
    return braces ? `{${cased}}` : cased
}
export const make = (count, version, format) => Array.from({ length: count }, () => shape(version === 7 ? v7() : v4(), format))

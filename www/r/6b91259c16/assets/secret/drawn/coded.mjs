/* coded.mjs: bytes with their repair code, and how different two colours are. Taken by cl-2.send.conductor@dinis word for word from ../strip.mjs,
 * which keeps it to itself: Reed-Solomon with 64 repair bytes in each block of at most 255, then a CRC-32, then a fixed public pattern over it. */
const VERSION = 1, PARITY = 64, ENVELOPE = 6

// ---------------------------------------------------------------- Error correction: Reed-Solomon over GF(256)

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }

const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const div = (a, b) => (a ? EXP[LOG[a] + 255 - LOG[b]] : 0);

/** The value of a polynomial, highest power first. */
const valueAt = (poly, x) => poly.reduce((sum, c) => mul(sum, x) ^ c, 0);

const GENERATOR = (() => {
  let g = [1];
  for (let i = 0; i < PARITY; i++) {
    const next = [...g, 0];
    g.forEach((c, j) => { next[j + 1] ^= mul(c, EXP[i]); });
    g = next;
  }
  return g;
})();

function addParity(message) {
  const work = new Uint8Array(message.length + PARITY);
  work.set(message);
  for (let i = 0; i < message.length; i++) {
    const c = work[i];
    if (c) for (let j = 1; j <= PARITY; j++) work[i + j] ^= mul(GENERATOR[j], c);
  }
  work.set(message);
  return work;
}

const syndromes = block => Array.from({ length: PARITY }, (_, i) => valueAt(block, EXP[i]));

/** Berlekamp-Massey: the shortest polynomial (lowest power first) whose roots say where the errors are. */
function errorLocator(synd) {
  let now = [1], before = [1], errors = 0, gap = 1, last = 1;
  for (let r = 0; r < PARITY; r++) {
    let miss = synd[r];
    for (let i = 1; i <= errors; i++) miss ^= mul(now[i] ?? 0, synd[r - i]);
    if (!miss) { gap++; continue; }
    const old = now.slice(), factor = div(miss, last);
    before.forEach((c, i) => { now[i + gap] = (now[i + gap] ?? 0) ^ mul(factor, c); });
    for (let i = 0; i < now.length; i++) now[i] ??= 0;
    if (2 * errors <= r) { errors = r + 1 - errors; before = old; last = miss; gap = 1; } else gap++;
  }
  return { locator: now, errors };
}

/** Repairs one block. Returns { message, fixed }, or null when there are too many errors. */
function repair(block) {
  const synd = syndromes(block), n = block.length;
  if (synd.every(s => s === 0)) return { message: block.slice(0, n - PARITY), fixed: 0 };
  const { locator, errors } = errorLocator(synd);
  if (errors * 2 > PARITY) return null;
  const sumAt = (poly, x) => poly.reduceRight((sum, c) => mul(sum, x) ^ c, 0);     // lowest power first
  const places = [];
  for (let p = 0; p < n; p++) if (sumAt(locator, EXP[(255 - (n - 1 - p)) % 255]) === 0) places.push(p);
  if (places.length !== errors) return null;

  // Forney: how much each wrong byte is wrong by.
  const evaluator = synd.map((_, i) => locator.slice(0, i + 1).reduce((sum, c, j) => sum ^ mul(c, synd[i - j]), 0));
  const slope = locator.slice(1).map((c, i) => (i % 2 ? 0 : c));
  const fixed = block.slice();
  for (const p of places) {
    const x = EXP[n - 1 - p], inverse = div(1, x), below = sumAt(slope, inverse);
    if (!below) return null;
    fixed[p] ^= mul(x, div(sumAt(evaluator, inverse), below));
  }
  if (syndromes(fixed).some(s => s !== 0)) return null;
  return { message: fixed.slice(0, n - PARITY), fixed: places.length };
}

// ---------------------------------------------------------------- Bytes to coded bytes, and back

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

/** CRC-32 of the version, the length and the data, so a misread version or length is found as well. */
function checksum(bytes) {
  let c = 0xffffffff;
  for (const b of [VERSION, bytes.length >> 8, bytes.length & 255]) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Applies a fixed, public pattern. Then even bytes that are all zero use the four colours about equally. Twice is undone. */
function mask(bytes) {
  let s = 0x5347;
  return bytes.map(b => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return b ^ (s & 255); });
}

/** How the coded bytes that fit in a strip are split in blocks. The reader works it out from the size alone. */
export function blocksFor(total) {
  const count = Math.max(1, Math.ceil(total / 255)), length = Math.floor(total / count);
  return { count, length, room: count * (length - PARITY) };
}

export function pack(bytes, total) {
  const { count, length, room } = blocksFor(total), step = length - PARITY, sum = checksum(bytes);
  const plain = new Uint8Array(room), coded = new Uint8Array(total);
  plain.set([bytes.length >> 8, bytes.length & 255, sum >>> 24, sum >>> 16, sum >>> 8, sum]);
  plain.set(bytes, ENVELOPE);
  for (let b = 0; b < count; b++) {     // the blocks take turns, so a stain is shared between all of them
    addParity(plain.subarray(b * step, (b + 1) * step)).forEach((v, i) => { coded[i * count + b] = v; });
  }
  return mask(coded);
}

/** Returns { bytes, fixed }, or null. This is the only way bytes leave the reader: repaired AND with the right checksum. */
export function unpack(masked) {
  const { count, length, room } = blocksFor(masked.length), step = length - PARITY, coded = mask(masked);
  const plain = new Uint8Array(room);
  let fixed = 0;
  for (let b = 0; b < count; b++) {
    const done = repair(Uint8Array.from({ length }, (_, i) => coded[i * count + b]));
    if (!done) return null;
    plain.set(done.message, b * step);
    fixed += done.fixed;
  }
  const size = plain[0] * 256 + plain[1];
  if (size === 0 || size > room - ENVELOPE) return null;
  const bytes = plain.slice(ENVELOPE, ENVELOPE + size);
  const sum = ((plain[2] << 24) | (plain[3] << 16) | (plain[4] << 8) | plain[5]) >>> 0;
  return checksum(bytes) === sum ? { bytes, fixed } : null;
}


export const lightness = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

/** How different two colours are. Lightness counts most, because JPEG keeps it sharp and blurs the colour. */
export function difference(a, b) {
  const red = a[0] - b[0], green = a[1] - b[1], blue = a[2] - b[2], light = 0.299 * red + 0.587 * green + 0.114 * blue;
  return Math.sqrt(3 * light ** 2 + 0.32 * (blue - light) ** 2 + 0.51 * (red - light) ** 2);
}


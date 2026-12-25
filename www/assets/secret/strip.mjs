/* strip.mjs: draws bytes as a strip of coloured cells, and finds and reads such a strip in a picture.
   For browser and Node, no dependencies. A picture is {width, height, data}, with data as RGBA bytes: the same as ImageData.

     drawStrip(bytes, options)  -> a picture, to be placed on a card
     readStrip(picture)         -> { status, bytes, ... }, and bytes only when the status is 'ok'

   What a strip looks like, counted in square cells:

     2 cells of light border on every side
     | start mark: 8 columns | data: a multiple of 8 columns | end mark: 8 columns |
     start mark = dark 3, light 1, dark 1, light 1, dark 1, light 1.  End mark = the same in a mirror.

   The marks are bars as high as the strip, so EVERY pixel row through the strip shows both of them. The reader looks for the
   marks and tries every pair it finds. It never decides by "the longest dark line", which is what failed in the prototype.

   The data cells run down each column, then to the next column:
     24 cells  the version, three times, in dark and light only (see VERSION)
      8 cells  the four colours, twice
      ...      the data, 2 bits in a cell
      8 cells  the four colours, twice, at the very end

   This is not encryption. Whoever has the picture has the bytes. */

// The version is 4 bits, written with their opposite after them, so 1 is 0001 1110.
// A later version must keep the border, both marks and these 24 cells. Then this reader can still say "newer".
export const VERSION = 1;

export const LIMITS = {
  bytes: 4500,             // most bytes in one strip
  pixels: 50_000_000,      // a larger picture is refused before any work
  milliseconds: 2000,      // the reader stops after this
  marks: 400,              // the reader stops looking for marks after this many
  cells: 30_000,           // more data cells than a full strip has: not a strip, so no time is spent on it
};

const DEFAULT_COLOURS = ['#0b1f33', '#14b8a6', '#f59e0b', '#f6f2e9'];
const BORDER = 2, MARK = 8, MIN_ROWS = 8, MAX_ROWS = 160, HEADER = 24, CALIBRATION = 8;
const PARITY = 64;         // repair bytes in each block of at most 255: up to 32 wrong bytes in a block are repaired
const ENVELOPE = 6;        // 2 bytes of length and 4 of checksum, before the data
const START_BARS = [3, 1, 1, 1, 1], END_BARS = [1, 1, 1, 1, 3];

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
function blocksFor(total) {
  const count = Math.max(1, Math.ceil(total / 255)), length = Math.floor(total / count);
  return { count, length, room: count * (length - PARITY) };
}

function pack(bytes, total) {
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
function unpack(masked) {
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

const codedBytesIn = (rows, dataColumns) => Math.floor((rows * dataColumns - HEADER - 2 * CALIBRATION) / 4);

// ---------------------------------------------------------------- Colours

const lightness = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

/** How different two colours are. Lightness counts most, because JPEG keeps it sharp and blurs the colour. */
function difference(a, b) {
  const red = a[0] - b[0], green = a[1] - b[1], blue = a[2] - b[2], light = 0.299 * red + 0.587 * green + 0.114 * blue;
  return Math.sqrt(3 * light ** 2 + 0.32 * (blue - light) ** 2 + 0.51 * (red - light) ** 2);
}

function parseColour(text) {
  if (!/^#[0-9a-f]{6}$/i.test(text)) throw new TypeError(`Not a colour like #0b1f33: ${text}`);
  return [1, 3, 5].map(i => parseInt(text.slice(i, i + 2), 16));
}

/** Refuses colours that a chat app would make too alike. The numbers are for the card designer, see the README. */
function checkColours(names) {
  if (names.length !== 4) throw new RangeError('A strip needs four colours');
  const colours = names.map(parseColour), light = colours.map(lightness);
  if (Math.min(...light) > 80) throw new RangeError('One colour must be dark: lightness 80 or less');
  if (Math.max(...light) < 200) throw new RangeError('One colour must be light: lightness 200 or more');
  for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) {
    if (difference(colours[i], colours[j]) < 60) throw new RangeError(`${names[j]} and ${names[i]} are too alike`);
  }
  const byLightness = [...colours].sort((a, b) => lightness(a) - lightness(b));
  return { colours, dark: byLightness[0], light: byLightness[3] };
}

// ---------------------------------------------------------------- Drawing

/** The smallest grid that holds the bytes, with a shape as near as possible to the one asked for. */
function chooseGrid(size, aspect) {
  let best = null;
  for (let rows = MIN_ROWS; rows <= MAX_ROWS; rows++) {
    let data = 8;
    while (blocksFor(codedBytesIn(rows, data)).room < size + ENVELOPE) data += 8;
    const columns = data + 2 * MARK, shape = (columns + 2 * BORDER) / (rows + 2 * BORDER);
    const miss = Math.abs(Math.log(shape / aspect));
    if (!best || miss < best.miss) best = { rows, columns, data, miss };
  }
  return best;
}

/**
 * Draws bytes as a strip, with its own light border. Place it on whole pixels, and do not scale it.
 * options.width    the most pixels it may be wide: the cells become as large as fit. Or:
 * options.cell     pixels in a cell, 6 when nothing is given
 * options.aspect   the width divided by the height, about. 4 when nothing is given
 * options.colours  four colours like '#0b1f33'. The darkest and the lightest draw the marks and the border
 */
export function drawStrip(bytes, { width, cell, aspect = 4, colours = DEFAULT_COLOURS } = {}) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('The bytes must be a Uint8Array');
  if (bytes.length < 1 || bytes.length > LIMITS.bytes) throw new RangeError(`A strip holds 1 to ${LIMITS.bytes} bytes`);
  if (!(aspect >= 1 && aspect <= 20)) throw new RangeError('The aspect must be from 1 to 20');
  const palette = checkColours(colours), grid = chooseGrid(bytes.length, aspect), across = grid.columns + 2 * BORDER;
  const size = width === undefined ? cell ?? 6 : Math.floor(width / across);
  if (!Number.isInteger(size) || size < 3 || size > 64) {
    throw new RangeError(`A cell must be 3 to 64 whole pixels. This strip is ${across} cells wide`);
  }
  const picture = blank(across * size, (grid.rows + 2 * BORDER) * size, palette.light);
  const paint = (column, row, high, colour) =>
    fill(picture, (column + BORDER) * size, (row + BORDER) * size, size, high * size, colour);

  for (const c of [0, 1, 2, 4, 6]) {    // the dark columns of the start mark, and of the end mark in a mirror
    paint(c, 0, grid.rows, palette.dark);
    paint(grid.columns - 1 - c, 0, grid.rows, palette.dark);
  }
  dataCells(bytes, grid, palette).forEach((colour, i) => {
    paint(MARK + Math.floor(i / grid.rows), i % grid.rows, 1, colour);
  });
  return { ...picture, cell: size, columns: grid.columns, rows: grid.rows };
}

/** The colour of every data cell, in reading order. */
function dataCells(bytes, { rows, data }, { colours, dark, light }) {
  const byte = (VERSION << 4) | (~VERSION & 15);
  const header = Array.from({ length: HEADER }, (_, i) => ((byte >> (7 - (i % 8))) & 1 ? dark : light));
  const calibration = [...colours, ...colours];
  const coded = pack(bytes, codedBytesIn(rows, data));
  const body = [...coded].flatMap(b => [b >> 6, (b >> 4) & 3, (b >> 2) & 3, b & 3].map(v => colours[v]));
  const spare = rows * data - HEADER - 2 * CALIBRATION - body.length;     // 0 to 3 cells
  return [...header, ...calibration, ...body, ...Array(spare).fill(light), ...calibration];
}

function blank(width, height, colour) {
  const picture = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  fill(picture, 0, 0, width, height, colour);
  return picture;
}

function fill({ width, data }, left, top, wide, high, [r, g, b]) {
  for (let y = top; y < top + high; y++) {
    for (let i = (y * width + left) * 4, end = i + wide * 4; i < end; i += 4) {
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  }
}

// ---------------------------------------------------------------- Looking at pixels

/** One channel of one pixel. Outside the picture the nearest pixel counts. See-through pixels lie on white. */
function channel({ width, height, data }, x, y, c) {
  const i = (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4, a = data[i + 3];
  return a === 255 ? data[i + c] : (data[i + c] * a + 255 * (255 - a)) / 255;
}

/** Adds the colour at a point between pixels to a sum. A pixel's middle is at .5, so edges are at whole numbers. */
function addColourAt(picture, x, y, sum) {
  const left = Math.floor(x - 0.5), top = Math.floor(y - 0.5), fx = x - 0.5 - left, fy = y - 0.5 - top;
  for (let c = 0; c < 3; c++) {
    sum[c] += (channel(picture, left, top, c) * (1 - fx) + channel(picture, left + 1, top, c) * fx) * (1 - fy) +
      (channel(picture, left, top + 1, c) * (1 - fx) + channel(picture, left + 1, top + 1, c) * fx) * fy;
  }
  return sum;
}

const lightAt = (picture, x, y) => lightness(addColourAt(picture, x, y, [0, 0, 0]));

/** The colour in the middle of a cell: the mean of nine points. The outer part of a cell mixes with its neighbours. */
function cellColour(picture, x, y, size) {
  const sum = [0, 0, 0], reach = size * 0.22;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) addColourAt(picture, x + i * reach, y + j * reach, sum);
  return sum.map(v => v / 9);
}

/** Where a line of lightness values crosses the threshold, to a part of a pixel. */
function crossings(line, threshold) {
  const at = [];
  for (let x = 1; x < line.length; x++) {
    const a = line[x - 1], b = line[x];
    if (a < threshold !== b < threshold) at.push({ x: x - 0.5 + (threshold - a) / (b - a), dark: b < threshold });
  }
  return at;
}

// ---------------------------------------------------------------- Finding the marks

/** Five bars, dark first, that are 3 1 1 1 1 or 1 1 1 1 3 cells wide. Returns what they could be, or null. */
function matchBars(edges, i) {
  const left = edges[i].x, right = edges[i + 5].x, cell = (right - left) / 7;
  if (cell < 1.5) return null;
  const fits = bars => bars.every((n, k) => Math.abs((edges[i + k + 1].x - edges[i + k].x) / cell - n) < 0.6);
  if (fits(START_BARS)) return { kind: 'start', left, right, cell };
  if (fits(END_BARS)) return { kind: 'end', left, right, cell };
  return null;
}

/** Follows the thick bar up and down, then checks that the other bars are there along the whole height. */
function followMark(picture, mark, y, threshold) {
  const { cell, left, right } = mark, start = mark.kind === 'start';
  const thick = start ? left + 1.5 * cell : right - 1.5 * cell, away = start ? cell : -cell;
  const dark = (x, row) => lightAt(picture, x, row + 0.5) < threshold;
  const longest = cell * (MAX_ROWS + 2);
  let top = y, bottom = y;
  while (top > 0 && y - top < longest && dark(thick, top - 1)) top--;
  while (bottom < picture.height - 1 && bottom - y < longest && dark(thick, bottom + 1)) bottom++;
  const high = bottom + 1 - top;
  if (high < cell * (MIN_ROWS - 1) || high > longest) return null;
  let good = 0;
  for (let k = 1; k <= 9; k++) {
    const row = Math.floor(top + (high * k) / 10);
    if ([0, 2, 3, 4, 5].every(n => dark(thick + n * away, row) === (n % 2 === 1 || n === 0))) good++;
  }
  return good >= 6 ? { ...mark, thick, top, bottom: bottom + 1, threshold } : null;
}

/** Looks along every third pixel row. A mark is as high as the strip, so no row through it can miss it. */
function findMarks(picture, clock) {
  const marks = [], line = new Float32Array(picture.width);
  const known = (m, y) => marks.some(o => o.kind === m.kind && y >= o.top && y <= o.bottom && Math.abs(o.left - m.left) < o.cell);
  for (let y = 1; y < picture.height && marks.length < LIMITS.marks; y += 3) {
    clock.check();
    for (let x = 0; x < picture.width; x++) {
      line[x] = 0.299 * channel(picture, x, y, 0) + 0.587 * channel(picture, x, y, 1) + 0.114 * channel(picture, x, y, 2);
    }
    for (const threshold of [140, 75]) {      // 75 is for a picture that was dimmed as a whole
      const edges = crossings(line, threshold);
      for (let i = 0; i + 5 < edges.length; i++) {
        const bars = edges[i].dark ? matchBars(edges, i) : null;
        if (!bars || known(bars, y)) continue;
        const mark = followMark(picture, bars, y, threshold);
        if (mark) marks.push(mark);
      }
    }
  }
  return marks;
}

/** A start and an end that can belong together: the same cell size, about the same height, the end on the right. */
function pairMarks(marks) {
  const pairs = [];
  for (const start of marks) for (const end of marks) {
    if (start.kind !== 'start' || end.kind !== 'end' || end.left <= start.right) continue;
    const cell = (start.cell + end.cell) / 2, shared = Math.min(start.bottom, end.bottom) - Math.max(start.top, end.top);
    if (Math.abs(start.cell - end.cell) > cell * 0.25 || shared < cell * (MIN_ROWS / 2)) continue;
    pairs.push({ start, end, cell });
  }
  return pairs.sort((a, b) => a.start.top - b.start.top || (a.end.right - a.start.left) - (b.end.right - b.start.left));
}

// ---------------------------------------------------------------- Reading between two marks

const middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];

/** The exact box of the strip without its border: each side is measured at several places, and the middle one counts. */
function measure(picture, { start, end, cell }) {
  const top = Math.min(start.top, end.top), bottom = Math.max(start.bottom, end.bottom);
  const dark = lightAt(picture, start.thick, (top + bottom) / 2), light = lightAt(picture, start.left - cell, (top + bottom) / 2);
  const half = light - dark > 40 ? (light + dark) / 2 : start.threshold;
  /** From inside a dark bar at (x, y), the distance to its edge in one direction. */
  const toEdge = (x, y, dx, dy) => {
    let before = lightAt(picture, x, y);
    for (let d = 0.5; d < cell * 3.5; d += 0.5) {
      const now = lightAt(picture, x + dx * d, y + dy * d);
      if (now >= half) return d - 0.5 * (now - half) / Math.max(1e-6, now - before);
      before = now;
    }
    return null;
  };
  const side = (points, dx, dy, spare) => {
    const found = points.map(([x, y]) => { const d = toEdge(x, y, dx, dy); return d === null ? null : dx ? x + dx * d : y + dy * d; });
    return found.some(v => v !== null) ? middle(found.filter(v => v !== null)) : spare;
  };
  const heights = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => top + ((bottom - top) * k) / 10);
  const bars = [start.thick, end.thick].flatMap(x => [x - cell * 0.7, x, x + cell * 0.7]);
  return {
    left: side(heights.map(y => [start.thick, y]), -1, 0, start.left), right: side(heights.map(y => [end.thick, y]), 1, 0, end.right),
    top: side(bars.map(x => [x, top + cell]), 0, -1, top), bottom: side(bars.map(x => [x, bottom - cell]), 0, 1, bottom), half,
  };
}

/** The version, by a vote of its three copies. 'sure' means that all three agree, bit by bit. */
function readVersion(cells, half) {
  const bits = cells.slice(0, HEADER).map(c => (lightness(c) < half ? 1 : 0));
  let byte = 0, sure = true;
  for (let i = 0; i < 8; i++) {
    const votes = bits[i] + bits[i + 8] + bits[i + 16];
    if (votes === 1 || votes === 2) sure = false;
    byte = byte * 2 + (votes >= 2 ? 1 : 0);
  }
  const version = byte >> 4;
  return (byte & 15) === (~version & 15) ? { version, sure } : null;
}

const nearest = (colour, palette) => {
  let best = 0, least = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const d = difference(colour, palette[i]);
    if (d < least) { least = d; best = i; }
  }
  return best;
};

const meanColour = list => [0, 1, 2].map(c => list.reduce((sum, v) => sum + v[c], 0) / list.length);

/** Of four samples, the mean of the middle two. So one damaged sample does no harm. */
const middleColour = list => [0, 1, 2].map(c => { const v = list.map(s => s[c]).sort((a, b) => a - b); return (v[1] + v[2]) / 2; });

/** Learns the four colours: first from the calibration cells, then from all data cells, which even out the damage. */
function learnColours(calibration, body) {
  let palette = [0, 1, 2, 3].map(i => middleColour(calibration.filter((_, k) => k % 4 === i)));
  for (let round = 0; round < 3; round++) {
    const groups = [[], [], [], []];
    for (const colour of body) groups[nearest(colour, palette)].push(colour);
    palette = palette.map((p, i) => (groups[i].length > 4 ? meanColour(groups[i]) : p));
  }
  return palette;
}

/** Reads the box as a grid with this many columns. */
function readGrid(picture, box, columns) {
  const wide = (box.right - box.left) / columns, rows = Math.round((box.bottom - box.top) / wide);
  if (rows < MIN_ROWS || rows > MAX_ROWS || rows * columns > LIMITS.cells) return null;
  const high = (box.bottom - box.top) / rows, total = rows * (columns - 2 * MARK);
  const cellAt = i => cellColour(picture, box.left + (MARK + Math.floor(i / rows) + 0.5) * wide, box.top + ((i % rows) + 0.5) * high, Math.min(wide, high));
  const found = readVersion(Array.from({ length: HEADER }, (_, i) => cellAt(i)), box.half);
  if (found?.sure && found.version !== VERSION) return { status: 'newer', version: found.version };
  // Any other doubt about the version is no reason to stop: the checksum includes it, so it decides.

  const cells = Array.from({ length: total - HEADER }, (_, i) => cellAt(HEADER + i));
  const coded = codedBytesIn(rows, columns - 2 * MARK);
  if (blocksFor(coded).room <= ENVELOPE) return null;
  const calibration = [...cells.slice(0, CALIBRATION), ...cells.slice(-CALIBRATION)];
  const body = cells.slice(CALIBRATION, CALIBRATION + coded * 4), palette = learnColours(calibration, body);
  const twoBits = body.map(colour => nearest(colour, palette));
  const result = unpack(Uint8Array.from({ length: coded }, (_, i) =>
    (twoBits[i * 4] << 6) | (twoBits[i * 4 + 1] << 4) | (twoBits[i * 4 + 2] << 2) | twoBits[i * 4 + 3]));
  return result && { status: 'ok', version: VERSION, ...result };
}

/** Tries the nearest possible numbers of columns. They go up in eights, so a small error in the cell size does no harm. */
function readPair(picture, pair, clock) {
  const box = measure(picture, pair), guess = Math.round((box.right - box.left) / pair.cell / 8) * 8;
  let newer = null;
  for (const columns of [guess, guess - 8, guess + 8]) {
    clock.check();
    if (columns < 2 * MARK + 8) continue;
    const result = readGrid(picture, box, columns);
    const place = { box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom } };
    if (result?.status === 'ok') return { ...result, ...place };
    if (result) newer ??= { ...result, ...place };
  }
  return newer;
}

// ---------------------------------------------------------------- The reader

class OutOfTime extends Error {}

const startClock = milliseconds => {
  const end = Date.now() + milliseconds;
  return { check() { if (Date.now() > end) throw new OutOfTime(); } };
};

function whyRefused(picture) {
  const { width, height, data } = picture ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return 'This is not a picture';
  if (width * height > LIMITS.pixels) return 'The picture is too large';
  if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || data.length !== width * height * 4) return 'This is not a picture';
  return null;
}

/**
 * Finds and reads the first strip in a picture, from the top. It does not throw. The status is one of:
 *   'ok'       with bytes, fixed (how many bytes were repaired), version and box (where it is)
 *   'none'     no strip was found
 *   'damaged'  a strip was found, and it cannot be read. There are no bytes, not even a part of them
 *   'newer'    a strip of a later version, with version
 *   'refused'  not a picture, too large, or it took too long, with reason
 */
export function readStrip(picture, { milliseconds = LIMITS.milliseconds } = {}) {
  const reason = whyRefused(picture);
  if (reason) return { status: 'refused', reason };
  const clock = startClock(milliseconds);
  try {
    const marks = findMarks(picture, clock), pairs = pairMarks(marks);
    let newer = null;
    for (const pair of pairs) {
      const result = readPair(picture, pair, clock);
      if (result?.status === 'ok') return result;
      newer ??= result;
    }
    return newer ?? { status: marks.length ? 'damaged' : 'none' };     // one mark alone: the rest was cut off or covered
  } catch (error) {
    if (error instanceof OutOfTime) return { status: 'refused', reason: 'It took too long' };
    throw error;
  }
}

/* paper.mjs: a small canvas in plain JavaScript, for a program with no browser and no packages (Node 20 or newer). It has what drawn/engine.mjs of send.sgit.ai uses, and no more:
 * shapes, lines, words from a TrueType font of this computer, pixels. And PNG files, to write and to read, and JPEG, to read. The same engine then draws and reads the same pictures as on the page. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'; import path from 'node:path'; import { deflateSync, inflateSync } from 'node:zlib'; import { createRequire } from 'node:module';
const TAU = 2 * Math.PI, rgb = (c) => { const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c); if (!m) throw new Error(`a colour like #1D1029 or #1D102988, and not ${c}`); return [...[0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)), m[2] ? parseInt(m[2], 16) / 255 : 1]; };

/* ---- words: the outlines of a TrueType font */
const FOLDERS = ['/usr/share/fonts', '/usr/local/share/fonts', '/System/Library/Fonts', '/Library/Fonts', 'C:\\Windows\\Fonts'], fonts = new Map(); let files = null;
const list = (d, deep = 0) => { try { return readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? (deep < 5 ? list(p, deep + 1) : []) : /\.ttf$/i.test(f) ? [p] : []; }); } catch { return []; } };
function fontFor(css) {
  const bold = /^\s*([6-9]00|bold)/.test(css), kind = /monospace/.test(css) ? 'mono' : /(^|[^-])\bserif/.test(css) ? 'serif' : 'sans', key = kind + bold; if (fonts.has(key)) return fonts.get(key);
  files ??= FOLDERS.filter(existsSync).flatMap((d) => list(d)).filter((f) => !/italic|oblique|condensed|narrow|light|thin|emoji|symbol/i.test(f));
  const name = { sans: /DejaVuSans(-Bold)?\.|LiberationSans-|Arial( Bold)?\.|\bInter|Roboto-|OpenSans/i, serif: /DejaVuSerif|LiberationSerif|Georgia|Times/i, mono: /Mono|Courier|Consola/i }[kind], good = (f) => name.test(path.basename(f)), heavy = (f) => /bold/i.test(path.basename(f)) === bold;
  let font = null; for (const f of [...files.filter((f) => good(f) && heavy(f)), ...files.filter(good), ...files.filter((f) => /DejaVuSans\.|LiberationSans-Regular|Arial\./.test(f))]) { try { font = openFont(readFileSync(f)); break; } catch { /* the next one */ } }
  fonts.set(key, font); return font;
}
/** Is there a font here? Without one the pictures have no words on them. */
export const hasLetters = () => !!fontFor('400 10px sans-serif');
function openFont(b) {
  const t = {}; for (let i = 0, n = b.readUInt16BE(4); i < n; i++) { const p = 12 + 16 * i; t[b.toString('latin1', p, p + 4)] = b.readUInt32BE(p + 8); }
  if (t.glyf === undefined) throw new Error('no outlines'); const em = b.readUInt16BE(t.head + 18), longLoca = b.readInt16BE(t.head + 50), many = b.readUInt16BE(t.hhea + 34); let map = 0;
  for (let i = 0, n = b.readUInt16BE(t.cmap + 2); i < n; i++) { const p = t.cmap + b.readUInt32BE(t.cmap + 4 + 8 * i + 4); if (b.readUInt16BE(p) === 4) map = p; } if (!map) throw new Error('no letters');
  const segs = b.readUInt16BE(map + 6) / 2, glyphOf = (c) => { for (let i = 0; i < segs; i++) { const end = b.readUInt16BE(map + 14 + 2 * i); if (c > end) continue; const s = map + 16 + 2 * segs + 2 * i, start = b.readUInt16BE(s); if (c < start) return 0; const delta = b.readUInt16BE(s + 2 * segs), at = s + 4 * segs, off = b.readUInt16BE(at); if (!off) return (c + delta) & 65535; const g = b.readUInt16BE(at + off + 2 * (c - start)); return g ? (g + delta) & 65535 : 0; } return 0; };
  const loca = (g) => (longLoca ? b.readUInt32BE(t.loca + 4 * g) : 2 * b.readUInt16BE(t.loca + 2 * g)), wide = (g) => b.readUInt16BE(t.hmtx + 4 * Math.min(g, many - 1)), shapes = new Map();
  const shape = (g, deep = 0) => {
    if (loca(g) === loca(g + 1) || deep > 4) return []; let p = t.glyf + loca(g); const n = b.readInt16BE(p); p += 10;
    if (n < 0) { const out = []; let more = 1; while (more) { const f = b.readUInt16BE(p), sub = b.readUInt16BE(p + 2); p += 4; let dx, dy; if (f & 1) { dx = b.readInt16BE(p); dy = b.readInt16BE(p + 2); p += 4; } else { dx = b.readInt8(p); dy = b.readInt8(p + 1); p += 2; } if (!(f & 2)) dx = dy = 0; let m = [1, 0, 0, 1]; const q = () => { const v = b.readInt16BE(p) / 16384; p += 2; return v; }; if (f & 8) { const v = q(); m = [v, 0, 0, v]; } else if (f & 64) m = [q(), 0, 0, q()]; else if (f & 128) m = [q(), q(), q(), q()]; out.push(...shape(sub, deep + 1).map((r) => r.map(([x, y]) => [m[0] * x + m[2] * y + dx, m[1] * x + m[3] * y + dy]))); more = f & 32; } return out; }
    const ends = Array.from({ length: n }, (_, i) => b.readUInt16BE(p + 2 * i)); p += 2 * n; p += 2 + b.readUInt16BE(p); const total = ends.at(-1) + 1, flags = []; while (flags.length < total) { const f = b[p++]; flags.push(f); if (f & 8) for (let r = b[p++]; r; r--) flags.push(f); }
    const along = (short, same) => { let v = 0; return flags.map((f) => { if (f & short) v += f & same ? b[p++] : -b[p++]; else if (!(f & same)) { v += b.readInt16BE(p); p += 2; } return v; }); }, xs = along(2, 16), ys = along(4, 32); let from = 0;
    return ends.map((end) => { const pts = []; for (let i = from; i <= end; i++) pts.push([xs[i], ys[i], flags[i] & 1]); from = end + 1; const full = []; pts.forEach((q, i) => { const r = pts[(i + 1) % pts.length]; full.push(q); if (!q[2] && !r[2]) full.push([(q[0] + r[0]) / 2, (q[1] + r[1]) / 2, 1]); }); const s = Math.max(0, full.findIndex((q) => q[2])), ring = [...full.slice(s), ...full.slice(0, s)], out = []; ring.forEach((q, i) => { if (q[2]) { out.push([q[0], q[1]]); return; } const a = ring[i - 1], c = ring[(i + 1) % ring.length]; for (let k = 1; k < 6; k++) { const u = k / 6, v = 1 - u; out.push([v * v * a[0] + 2 * u * v * q[0] + u * u * c[0], v * v * a[1] + 2 * u * v * q[1] + u * u * c[1]]); } }); return out; });
  };
  return { em, lay: (text) => { let x = 0; const out = []; for (const ch of text) { const g = glyphOf(ch.codePointAt(0)); if (!shapes.has(g)) shapes.set(g, shape(g)); out.push([x, shapes.get(g)]); x += wide(g); } return { out, wide: x }; } };
}

/* ---- the canvas */
export function paper() {
  let W = 0, H = 0, px = null, m = [1, 0, 0, 1, 0, 0], rings = [], mask = null; const kept = [], to = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], last = () => rings.at(-1);
  /** Fills rings of points, already in pixels. Four lines in each row of pixels, and along a line the exact part of each pixel. Inside is where the edges do not cancel out. mask: how much of each pixel clip() leaves. into: a new mask to fill, in place of the picture. */
  function paint(all, colour, into) {
    const [r, g, b, thick] = into ? [0, 0, 0, 1] : rgb(colour), edges = []; let low = Infinity, high = -Infinity;
    for (const ring of all) for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; if (p[1] === q[1]) continue; const [a, z, d] = p[1] < q[1] ? [p, q, 1] : [q, p, -1]; edges.push([a[1], z[1], a[0], (z[0] - a[0]) / (z[1] - a[1]), d]); if (a[1] < low) low = a[1]; if (z[1] > high) high = z[1]; }
    if (!edges.length) return; edges.sort((p, q) => p[0] - q[0]); const top = Math.max(0, Math.floor(low)), foot = Math.min(H, Math.ceil(high)), cover = new Float32Array(W + 1); let next = 0, live = [];
    for (let y = top; y < foot; y++) {
      let x0 = W, x1 = 0;
      for (let s = 0; s < 4; s++) { const v = y + (s + .5) / 4; while (next < edges.length && edges[next][0] <= v) live.push(edges[next++]); live = live.filter((e) => e[1] > v); const hit = live.map((e) => [e[2] + (v - e[0]) * e[3], e[4]]).sort((p, q) => p[0] - q[0]); let sum = 0;
        for (let i = 0; i < hit.length; i++) { const was = sum; sum += hit[i][1]; if (was === 0 && sum !== 0) hit.from = hit[i][0]; else if (was !== 0 && sum === 0) { const a = Math.max(0, hit.from), z = Math.min(W, hit[i][0]); if (z <= a) continue; const i0 = Math.floor(a), i1 = Math.min(W - 1, Math.floor(z)); if (i0 < x0) x0 = i0; if (i1 + 1 > x1) x1 = i1 + 1; if (i0 === i1) cover[i0] += (z - a) / 4; else { cover[i0] += (i0 + 1 - a) / 4; for (let x = i0 + 1; x < i1; x++) cover[x] += .25; cover[i1] += (z - i1) / 4; } } } }
      for (let x = x0; x < x1; x++) { const at = y * W + x, c = (mask ? cover[x] * mask[at] : cover[x]) * thick; cover[x] = 0; if (c <= 0) continue; if (into) { into[at] = Math.min(1, c); continue; } const i = at * 4; if (c > .998) { px[i] = r; px[i + 1] = g; px[i + 2] = b; } else { px[i] += (r - px[i]) * c; px[i + 1] += (g - px[i + 1]) * c; px[i + 2] += (b - px[i + 2]) * c; } }
    }
  }
  const circle = (x, y, r) => Array.from({ length: 28 }, (_, i) => [x + r * Math.cos(i / 28 * TAU), y + r * Math.sin(i / 28 * TAU)]), scale = () => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  const outline = (all, w) => all.flatMap((ring) => { const h = w / 2, pts = ring.closed ? [...ring, ring[0]] : ring, out = pts.map(([x, y]) => circle(x, y, h)); for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue; const nx = -(b[1] - a[1]) / l * h, ny = (b[0] - a[0]) / l * h; out.push([[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]]); } return out; });
  /** The few commands of a path that the logo has: M L H V C Q A Z, in large letters, and arcs that are half a circle. */
  const svg = (d) => { const out = []; let at = [0, 0]; for (const [, c, rest] of d.matchAll(/([MLHVCQAZ])([^MLHVCQAZ]*)/g)) { const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number), go = (p) => { out.at(-1).push(to(...p)); at = p; }; if (c === 'Z') out.at(-1).closed = true; const step = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7 }[c];
    for (let i = 0; step && i < n.length; i += step) { const v = n.slice(i, i + step), s = at; if (c === 'M' && !i) { out.push([]); go(v); } else if (c === 'M' || c === 'L') go(v); else if (c === 'H') go([v[0], s[1]]); else if (c === 'V') go([s[0], v[0]]); else if (c === 'A') { const [x, y] = [(s[0] + v[5]) / 2, (s[1] + v[6]) / 2], a = Math.atan2(s[1] - y, s[0] - x), r = Math.hypot(s[0] - x, s[1] - y); for (let k = 1; k <= 14; k++) go([x + r * Math.cos(a + k / 14 * Math.PI), y + r * Math.sin(a + k / 14 * Math.PI)]); } else for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t; go([0, 1].map((j) => (c === 'Q' ? u * u * s[j] + 2 * u * t * v[j] + t * t * v[2 + j] : u ** 3 * s[j] + 3 * u * u * t * v[j] + 3 * u * t * t * v[2 + j] + t ** 3 * v[4 + j]))); } } } return out; };
  const ctx = {
    fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, font: '400 10px sans-serif', textAlign: 'left',
    save() { kept.push([m, mask, ctx.fillStyle, ctx.strokeStyle, ctx.lineWidth]); }, restore() { [m, mask, ctx.fillStyle, ctx.strokeStyle, ctx.lineWidth] = kept.pop(); }, scale(x, y) { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; }, translate(x, y) { const [a, b] = to(x, y); m = [m[0], m[1], m[2], m[3], a, b]; }, rotate(a) { const c = Math.cos(a), s = Math.sin(a); m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]; },
    beginPath() { rings = []; }, moveTo(x, y) { rings.push([to(x, y)]); }, lineTo(x, y) { if (!rings.length) rings.push([]); last().push(to(x, y)); }, closePath() { if (rings.length) last().closed = true; },
    arc(x, y, r, a, z, back) { if (back) z -= TAU * Math.ceil((z - a) / TAU + 1e-9); if (!rings.length || last().closed) rings.push([]); const n = Math.max(8, Math.ceil(Math.abs(z - a) * Math.sqrt(r * scale()) * 1.6)); for (let i = 0; i <= n; i++) last().push(to(x + r * Math.cos(a + (z - a) * i / n), y + r * Math.sin(a + (z - a) * i / n))); },
    rect(x, y, w, h) { rings.push(Object.assign([to(x, y), to(x + w, y), to(x + w, y + h), to(x, y + h)], { closed: true })); },
    roundRect(x, y, w, h, r) { const ring = []; for (const [cx, cy, a] of [[x + w - r, y + r, -.25], [x + w - r, y + h - r, 0], [x + r, y + h - r, .25], [x + r, y + r, .5]]) for (let i = 0; i <= 8; i++) ring.push(to(cx + r * Math.cos((a + i / 32) * TAU), cy + r * Math.sin((a + i / 32) * TAU))); ring.closed = true; rings.push(ring); },
    clip() { const next = new Float32Array(W * H); paint(rings, null, next); mask = next; }, fill(p) { paint(p?.d ? svg(p.d) : rings, ctx.fillStyle); }, stroke(p) { paint(outline(p?.d ? svg(p.d) : rings, ctx.lineWidth * scale()), ctx.strokeStyle); }, fillRect(x, y, w, h) { paint([[to(x, y), to(x + w, y), to(x + w, y + h), to(x, y + h)]], ctx.fillStyle); },
    measureText(text) { const f = fontFor(ctx.font), size = +/([\d.]+)px/.exec(ctx.font)[1]; return { width: f ? f.lay(text).wide * size / f.em : 0 }; },
    fillText(text, x, y) { const f = fontFor(ctx.font); if (!f) return; const k = +/([\d.]+)px/.exec(ctx.font)[1] / f.em, { out, wide } = f.lay(text), from = x - (ctx.textAlign === 'right' ? wide * k : ctx.textAlign === 'center' ? wide * k / 2 : 0); paint(out.flatMap(([at, shape]) => shape.map((r) => r.map(([a, b]) => to(from + (at + a) * k, y - b * k)))), ctx.fillStyle); },
    getImageData: () => ({ width: W, height: H, data: px }), putImageData() {},                                             // the engine changes the pixels where they are, and puts all of them back
  };
  const fresh = () => { px = new Uint8ClampedArray(W * H * 4).fill(255); m = [1, 0, 0, 1, 0, 0]; mask = null; };
  return { get width() { return W; }, set width(v) { W = v; fresh(); }, get height() { return H; }, set height(v) { H = v; fresh(); }, getContext: () => ctx };
}
globalThis.Path2D ??= class { constructor(d) { this.d = d; } };

/* ---- PNG */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; }), chunk = (name, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(name, 4, 'latin1'); b.set(data, 8); let c = -1; for (let i = 4; i < b.length - 4; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); b.writeUInt32BE(~c >>> 0, b.length - 4); return b; };
export function writePng({ width, height, data }) {
  const rows = Buffer.alloc((3 * width + 1) * height); for (let y = 0, i = 0, k = 0; y < height; y++) { k++; for (let x = 0; x < width; x++, i += 4) { rows[k++] = data[i]; rows[k++] = data[i + 1]; rows[k++] = data[i + 2]; } }
  const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head.set([8, 2], 8); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 7 })), chunk('IEND', Buffer.alloc(0))]);
}
/** { width, height, data } of a PNG with 8 bits, not interlaced: what a browser, a chat or a screenshot writes. See-through parts become white. */
export function readPng(b) {
  if (b.toString('latin1', 1, 4) !== 'PNG') throw new Error('This program reads PNG, JPEG and WebP pictures. Save it as one of those first.'); let at = 8, head = null, table = null, clear = null; const parts = [];
  while (at + 8 <= b.length) { const n = b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8), d = b.subarray(at + 8, at + 8 + n); if (name === 'IHDR') head = { w: d.readUInt32BE(0), h: d.readUInt32BE(4), bits: d[8], type: d[9], lace: d[12] }; if (name === 'PLTE') table = d; if (name === 'tRNS') clear = d; if (name === 'IDAT') parts.push(d); if (name === 'IEND') break; at += n + 12; }
  const many = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[head?.type]; if (!many || head.bits !== 8 || head.lace) throw new Error('This kind of PNG is not read here. Save it again as a usual PNG.'); const { w, h, type } = head; if (!w || !h || w * h > 40e6) throw new Error('This picture is too large.');
  const line = w * many, raw = inflateSync(Buffer.concat(parts), { maxOutputLength: (line + 1) * h }); if (raw.length < (line + 1) * h) throw new Error('This picture is cut off.'); const out = new Uint8ClampedArray(w * h * 4); let up = new Uint8Array(line);
  for (let y = 0; y < h; y++) { const f = raw[y * (line + 1)], now = Uint8Array.from(raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1))); for (let x = 0; x < line; x++) { const a = x >= many ? now[x - many] : 0, u = up[x], c = x >= many ? up[x - many] : 0; if (f === 1) now[x] += a; else if (f === 2) now[x] += u; else if (f === 3) now[x] += (a + u) >> 1; else if (f === 4) { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); now[x] += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } }
    for (let x = 0; x < w; x++) { const i = x * many, o = (y * w + x) * 4; let c, s = 255; if (type === 3) { c = [table[3 * now[i]], table[3 * now[i] + 1], table[3 * now[i] + 2]]; s = clear?.[now[i]] ?? 255; } else if (type === 0 || type === 4) { c = [now[i], now[i], now[i]]; if (type === 4) s = now[i + 1]; } else { c = [now[i], now[i + 1], now[i + 2]]; if (type === 6) s = now[i + 3]; } for (let k = 0; k < 3; k++) out[o + k] = c[k] + (255 - c[k]) * (1 - s / 255); out[o + 3] = 255; } up = now; }
  return { width: w, height: h, data: out };
}
/** The size that a JPEG says it has, from its frame header, before anything is unpacked. */
function jpegSize(b) { for (let at = 2; at + 9 < b.length;) { if (b[at] !== 255) return null; const m = b[at + 1]; if (m === 255) { at++; continue; } if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: b.readUInt16BE(at + 5), w: b.readUInt16BE(at + 7) }; if (m === 0xda) return null; at += 2 + b.readUInt16BE(at + 2); } return null; }
export const isJpeg = (b) => b[0] === 255 && b[1] === 216;
export const isWebp = (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP';
/** The same for a picture of each of the three kinds. The decoder of WebP is webp/webp.mjs, and it is loaded only for one. Its errors have a sentence of their own and nothing of the picture. */
export const readAny = async (b) => isWebp(b) ? (await import('./webp/webp.mjs')).webp(new Uint8Array(b.buffer, b.byteOffset, b.length)) : readPicture(b);
/** { width, height, data } of a PNG or a JPEG. The decoder is jpeg-js 0.4.4, in vendor/, with the limits of cl-1.send.skill that security read: 16 million pixels, 512 MB. */
export function readPicture(b) {
  if (!isJpeg(b)) return readPng(b); const s = jpegSize(b); if (!s || !s.w || !s.h) throw new Error('This picture is damaged.'); if (s.w * s.h > 16e6 || Math.max(s.w, s.h) > 16384) throw new Error('This picture is too large.');
  const decode = createRequire(import.meta.url)('./vendor/jpeg-js/0.4.4/decoder.js'); let p; try { p = decode(b, { useTArray: true, tolerantDecoding: false, maxResolutionInMP: 16, maxMemoryUsageInMB: 512 }); } catch { throw new Error('This picture is damaged.'); }
  return { width: p.width, height: p.height, data: new Uint8ClampedArray(p.data.buffer, p.data.byteOffset, p.data.length) };
}
/** The same picture, at most `longest` pixels on its longer side: each new pixel is the mean of the old ones under it. */
export function smaller({ width, height, data }, longest) {
  const k = longest / Math.max(width, height); if (k >= 1) return { width, height, data }; const w = Math.round(width * k), h = Math.round(height * k), out = new Uint8ClampedArray(w * h * 4);
  const from = (i, all, n) => Math.floor(i * all / n), cols = Int32Array.from({ length: w + 1 }, (_, x) => from(x, width, w));
  for (let y = 0, o = 0; y < h; y++) { const y0 = from(y, height, h), y1 = Math.max(y0 + 1, from(y + 1, height, h)); for (let x = 0; x < w; x++, o += 4) { const x0 = cols[x], x1 = Math.max(x0 + 1, cols[x + 1]), n = (x1 - x0) * (y1 - y0); let r = 0, g = 0, b = 0; for (let v = y0; v < y1; v++) for (let i = (v * width + x0) * 4, end = i + (x1 - x0) * 4; i < end; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; } out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255; } }
  return { width: w, height: h, data: out };
}

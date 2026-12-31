/* stamp.mjs: the second picture of a letter (Issues__Send 574): an envelope from the front, with a stamp and a seal, so that one sees what is in it. Dinis's wish of 27 December 2026.
 *   the envelope, full of marks   the message (and, encrypted with it, all the rest)
 *   the stamp                     the public key of the writer. No key inside: no stamp. Its pattern is the number of the key, all 16 bytes of it: four colours, 8 x 8. The same key always has the same pattern
 *   the seal                      the signature. Not signed: no seal
 * By cl-1.send.crm@dinis for the trial, brought to send.sgit.ai by cl-1.send.dev@dinis. The patches are those of index.mjs, which the reader uses.
 * The stamp and the seal are print, and no proof: a page draws the pattern again from the key that it checked. The marks are in the same places with and without them, so one drawing reads them all. */
const [L, R, T, B] = [130, 1470, 490, 1482], [SX, SY, SW, SH] = [1130, 524, 306, 372], [CX, CY] = [1284, 1296], TAU = 2 * Math.PI;
import { STAMP_PATCHES as patches } from './index.mjs';
const KEY = ['#0A1F33', '#0F857E', '#5CD6C4', '#F6F1E8'];
/** The pattern of a key: id is the 16 bytes of its number. ctx: any canvas. */
export function drawPattern(ctx, id, x, y, size) { const c = size / 8; for (let i = 0; i < 64; i++) { ctx.fillStyle = KEY[id[i >> 2] >> (6 - 2 * (i % 4)) & 3]; ctx.fillRect(x + (i % 8) * c, y + (i >> 3) * c, c, c); } }
const wave = (x, y, k) => Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [x + k * (72 * t - 36 + 7 * Math.sin(t * 9)), y - k * (26 * Math.sin(t * 13 - 1.2) * (1 - .62 * t) - 6)]; });
/** The empty place of a stamp. */
const dashes = (line, x, y, w, h, c) => { for (const [a, b, dx, dy, n] of [[x, y, 1, 0, w], [x, y + h, 1, 0, w], [x, y, 0, 1, h], [x + w, y, 0, 1, h]]) for (let i = 0; i + 16 <= n; i += 34) line([[a + dx * i, b + dy * i], [a + dx * (i + 16), b + dy * (i + 16)]], c, 6); };
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/** A line of words, smaller when it would not fit. */
const fit = (ctx, s, weight, px, x, y, room) => { do ctx.font = `${weight} ${px}px ${SANS}`; while (ctx.measureText(s).width > room && --px > 18); ctx.fillText(s, x, y); };
/** key: the 16 bytes of the number of the writer's key, or true for a stamp without a pattern, or nothing when there is no key inside. sealed: is it signed? turn: puts a word of the three boxes into another language. */
export const envelope = ({ key = true, sealed = true, turn = s => s } = {}) => ({
  id: 'letter with a stamp', name: 'Envelope with a stamp', by: 'Claude, from an idea of Dinis Cruz', patches,
  alt: `an envelope${key ? ', with a stamp that is the public key of the writer' : ''}${sealed ? `${key ? ' and' : ', with'} a red seal that is their signature` : ''}. Its small marks in four colours are the encrypted message`,
  says: ['The envelope is the message. Left part first, then', 'the small one: left to right, from the top down.'],
  moods: [{ name: 'Evening', night: true, ground: '#2B1A3D', colours: ['#1D1029', '#E4572E', '#F6B042', '#FFF6E6'], strong: '#F6B042', alarm: '#F6B042' }],
  under({ ctx, colours: [dark, , amber, cream], mix, line, path, ground, dot, rand, clear }) {
    for (let i = 0; i < 60; i++) { const x = 30 + rand() * 1540, y = 330 + rand() * 1340; if (clear(x, y, 6)) dot(x, y, 1.5 + rand() * 4, mix(ground, amber, .15 + .3 * rand())); }
    const rim = [[L, T], [R, T], [R, B], [L, B]], paper = mix(cream, amber, .3); line([...rim, rim[0]], paper, 34); path(rim, dark); line([...rim, rim[0]], dark, 8);
    const sign = mix(ground, cream, .1), soft = mix(cream, ground, .2), wide = 392, y = 1532, all = [['A message', 'for one person', 1], ['My public key', key ? 'the stamp' : 'is not inside', key], ['My signature', sealed ? 'the seal' : 'not signed', sealed]];
    all.forEach(([a, b, on], i) => { const x = 194 + i * (wide + 18), ix = x + 24, iy = y + 28, c = on ? [amber, '#5CD6C4', '#F0714F'][i] : mix(ground, cream, .3);
      ctx.fillStyle = on ? c : mix(ground, cream, .2); ctx.beginPath(); ctx.roundRect(x - 4, y - 4, wide + 8, 126, 25); ctx.fill(); ctx.fillStyle = on ? sign : ground; ctx.beginPath(); ctx.roundRect(x, y, wide, 118, 22); ctx.fill();
      if (i === 0) { line([[ix, iy], [ix + 72, iy], [ix + 72, iy + 56], [ix, iy + 56], [ix, iy]], c, 8); line([[ix, iy + 4], [ix + 36, iy + 34], [ix + 72, iy + 4]], c, 8); }
      if (i === 1) { dot(ix + 20, iy + 28, 22, c); dot(ix + 20, iy + 28, 11, on ? sign : ground); line([[ix + 42, iy + 28], [ix + 76, iy + 28], [ix + 76, iy + 48]], c, 9); line([[ix + 60, iy + 28], [ix + 60, iy + 44]], c, 9); }
      if (i === 2) line(wave(ix + 36, iy + 30, 1), c, 8);
      ctx.textAlign = 'left'; ctx.fillStyle = on ? cream : soft; fit(ctx, turn(a), 700, 32, x + 116, y + 53, wide - 132); ctx.fillStyle = soft; fit(ctx, turn(b), 400, 27, x + 116, y + 91, wide - 132); });
  },
  over({ ctx, colours: [dark, red, , cream], dot, path, mix, line, steps }) {
    if (key) {
      const [, teal, , light] = KEY, hole = 24; ctx.fillStyle = light; ctx.fillRect(SX, SY, SW, SH);                                                             // the stamp, with its teeth
      for (let i = 0; i <= Math.round(SW / hole / 1.6); i++) for (const y of [SY, SY + SH]) dot(SX + i * SW / Math.round(SW / hole / 1.6), y, 9, dark); for (let i = 1; i < Math.round(SH / hole / 1.6); i++) for (const x of [SX, SX + SW]) dot(x, SY + i * SH / Math.round(SH / hole / 1.6), 9, dark);
      ctx.fillStyle = '#CDEFDD'; ctx.fillRect(SX + 22, SY + 22, SW - 44, SH - 44); const x = SX + SW / 2, y = SY + 226;
      const bar = [[x + 28, y - 60], ...steps(24, (t) => [x + 82 - 54 * Math.cos(t * Math.PI), y - 104 - 54 * Math.sin(t * Math.PI)]), [x + 136 - 2, y - 92]].map(([a, b]) => [a - 26, b]); line(bar, KEY[0], 30); line(bar, teal, 18);          // the open lock of a key card
      ctx.fillStyle = KEY[0]; ctx.beginPath(); ctx.roundRect(x - 104, y - 78, 208, 180, 34); ctx.fill(); ctx.fillStyle = teal; ctx.beginPath(); ctx.roundRect(x - 94, y - 68, 188, 160, 26); ctx.fill();
      if (key === true) { for (const s of [-1, 1]) dot(x + s * 34, y - 8, 12, light); line(steps(16, (t) => [x + 44 * Math.cos(.35 + t * (Math.PI - .7)), y + 8 + 44 * Math.sin(.35 + t * (Math.PI - .7))]), light, 11); } else { ctx.fillStyle = light; ctx.fillRect(x - 72, y - 60, 144, 144); drawPattern(ctx, key, x - 68, y - 56, 136); }
    } else dashes(line, SX + 10, SY + 10, SW - 20, SH - 20, mix(dark, cream, .35));
    if (!sealed) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, z = a + .15; line([[CX + 118 * Math.cos(a), CY + 118 * Math.sin(a)], [CX + 118 * Math.cos(z), CY + 118 * Math.sin(z)]], mix(dark, cream, .35), 6); }
    if (sealed) { const wax = (r) => steps(120, (t) => { const a = t * TAU, q = r + 6 * Math.sin(a * 7) + 4 * Math.cos(a * 4 + 1); return [CX + q * Math.cos(a), CY + q * Math.sin(a)]; }); path(wax(134), mix(red, dark, .45)); path(wax(123), mix(red, dark, .12)); dot(CX, CY, 98, mix(red, cream, .3)); dot(CX, CY, 91, mix(red, dark, .12)); line(wave(CX, CY, 1.6), cream, 11); }
  },
});
/** For the reader. */
export const STAMPED = envelope();

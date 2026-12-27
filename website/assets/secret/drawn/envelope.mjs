/* envelope.mjs: the picture of a letter (Issues__Send 574): an envelope from behind, with a seal. Its four flaps are full of marks, and the marks are the letter.
 * By cl-1.send.crm@dinis for the trial, brought to send.sgit.ai by cl-1.send.dev@dinis; the patches are those of index.mjs, which the reader uses.
 * A drawing for drawn/engine.mjs of send.sgit.ai, in the form that drawn/index.mjs asks for. The three signs say what is in it. They are print, and no proof. */
import { ENVELOPE_PATCHES as patches } from './index.mjs';
const [L, R, T, B, X, Y, SEAL] = [130, 1470, 500, 1480, 800, 990, 132];

function under({ ctx, colours: [dark, , amber, cream], mix, line: draw, path, ground, dot, rand, clear }) {
  for (let i = 0; i < 60; i++) { const x = 30 + rand() * 1540, y = 330 + rand() * 1340; if (clear(x, y, 6)) dot(x, y, 1.5 + rand() * 4, mix(ground, amber, .15 + .3 * rand())); }
  const box = [[L, T], [R, T], [R, B], [L, B]], rim = mix(cream, amber, .3);
  draw([...box, box[0]], rim, 34); path(box, dark); draw([...box, box[0]], dark, 8);
  for (const [x, y] of box) draw([[x, y], [X, Y]], mix(dark, rim, .8), 9);
  // The three signs.
  const sign = mix(ground, cream, .1), soft = mix(cream, ground, .2), wide = 392, y = 1524;
  [['A message', 'for one person'], ['My public key', 'so you can answer'], ['My signature', 'over both']].forEach(([a, b], i) => {
    const x = 194 + i * (wide + 18), ix = x + 24, iy = y + 34;
    ctx.fillStyle = mix(ground, cream, .35); ctx.beginPath(); ctx.roundRect(x - 3, y - 3, wide + 6, 136, 25); ctx.fill(); ctx.fillStyle = sign; ctx.beginPath(); ctx.roundRect(x, y, wide, 130, 22); ctx.fill();
    if (i === 0) { draw([[ix, iy], [ix + 72, iy], [ix + 72, iy + 56], [ix, iy + 56], [ix, iy]], amber, 8); draw([[ix, iy + 4], [ix + 36, iy + 34], [ix + 72, iy + 4]], amber, 8); }
    if (i === 1) { dot(ix + 20, iy + 28, 22, amber); dot(ix + 20, iy + 28, 11, sign); draw([[ix + 42, iy + 28], [ix + 76, iy + 28], [ix + 76, iy + 48]], amber, 9); draw([[ix + 60, iy + 28], [ix + 60, iy + 44]], amber, 9); }
    if (i === 2) draw(wave(ix + 36, iy + 30, 1), amber, 8);
    ctx.textAlign = 'left'; ctx.fillStyle = cream; ctx.font = '700 32px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; ctx.fillText(a, x + 116, y + 58); ctx.fillStyle = soft; ctx.font = '400 27px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; ctx.fillText(b, x + 116, y + 96);
  });
}
/** A line that somebody wrote by hand. */
const wave = (x, y, k) => Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [x + k * (72 * t - 36 + 7 * Math.sin(t * 9)), y - k * (26 * Math.sin(t * 13 - 1.2) * (1 - .62 * t) - 6)]; });
function over({ colours: [dark, red, , cream], dot, path, mix, line: draw, steps }) {
  const wax = (r) => steps(120, (t) => { const a = t * 2 * Math.PI, q = r + 6 * Math.sin(a * 7) + 4 * Math.cos(a * 4 + 1); return [X + q * Math.cos(a), Y + q * Math.sin(a)]; });
  dot(X, Y, SEAL + 16, dark); path(wax(SEAL - 4), mix(red, dark, .45)); path(wax(SEAL - 14), mix(red, dark, .12)); dot(X, Y, 96, mix(red, cream, .3)); dot(X, Y, 89, mix(red, dark, .12)); draw(wave(X, Y, 1.55), cream, 11);
}
export const ENVELOPE = {
  id: 'envelope', name: 'Envelope', by: 'Claude, from an idea of Dinis Cruz', under, over, patches,
  alt: 'an envelope from behind, with a red seal. Its four flaps are made of small marks in four colours, and they are the encrypted letter',
  says: ['The envelope is the letter. The flaps: top, left,', 'right, bottom. Each one from its rim to the seal.'],
  moods: [{ name: 'Evening', night: true, ground: '#2B1A3D', colours: ['#1D1029', '#E4572E', '#F6B042', '#FFF6E6'], strong: '#F6B042', alarm: '#F6B042' }],
};

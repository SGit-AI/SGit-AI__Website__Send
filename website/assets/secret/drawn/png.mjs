/* png.mjs: a drawn card as a PNG with a table of at most 256 colours. A card has few colours, because engine.mjs makes them flat, so this file is about a third of what
 * canvas.toBlob gives, and a chat has less reason to squeeze it. A browser with no CompressionStream gets the larger file. */
import { atOnce } from './softly.mjs'
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n })
function chunk(name, data) {
    const out = new Uint8Array(data.length + 12), v = new DataView(out.buffer); v.setUint32(0, data.length); out.set([...name].map(c => c.charCodeAt(0)), 4); out.set(data, 8)
    let c = -1; for (let i = 4; i < out.length - 4; i++) c = CRC[(c ^ out[i]) & 255] ^ c >>> 8
    v.setUint32(out.length - 4, ~c >>> 0); return out
}
/** Every pixel as a place in a table of colours: { rows, rgb }. Most pixels have the colour of the one before, so that is asked first. */
function* tabled(data, width, height) {
    const count = new Map(), colour = i => data[i] << 16 | data[i + 1] << 8 | data[i + 2]
    let last = -1, run = 0; const add = () => { if (run) count.set(last, (count.get(last) ?? 0) + run) }
    for (let y = 0, i = 0; y < height; y++) { if (y % 32 === 31) yield; for (const end = i + 4 * width; i < end; i += 4) { const c = colour(i); if (c === last) run++; else { add(); last = c; run = 1 } } }
    add(); yield
    const table = [...count.keys()].sort((a, b) => count.get(b) - count.get(a)).slice(0, 256), rgb = table.map(c => [c >> 16, c >> 8 & 255, c & 255]), place = new Map(table.map((c, i) => [c, i]))
    /** A colour that few pixels have, and that did not get a place, becomes the nearest one. */
    const at = c => { if (!place.has(c)) { const [r, g, b] = [c >> 16, c >> 8 & 255, c & 255], far = p => (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; place.set(c, rgb.reduce((best, p, i) => far(p) < far(rgb[best]) ? i : best, 0)) } return place.get(c) }
    const rows = new Uint8Array((width + 1) * height); last = -1; let its = 0
    for (let y = 0, i = 0, k = 0; y < height; y++) { if (y % 32 === 31) yield; k++; for (let x = 0; x < width; x++, i += 4) { const c = colour(i); if (c !== last) { last = c; its = at(c) } rows[k++] = its } }
    return { rows, rgb }
}
/** inPieces: softly() of drawn/softly.mjs, for a page where somebody types meanwhile. It may answer null, and then so does this. */
export async function toPng(canvas, inPieces = atOnce) {
    if (!globalThis.CompressionStream) return new Promise(ok => canvas.toBlob(ok, 'image/png'))
    const { width, height } = canvas, { data } = canvas.getContext('2d').getImageData(0, 0, width, height), got = await inPieces(tabled(data, width, height)); if (!got) return null
    const { rows, rgb } = got
    const packed = new Uint8Array(await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), head = new Uint8Array(13), v = new DataView(head.buffer)
    v.setUint32(0, width); v.setUint32(4, height); head.set([8, 3], 8)                          // 8 bits a pixel, with a table
    return new Blob([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head), chunk('PLTE', Uint8Array.from(rgb.flat())), chunk('IDAT', packed), chunk('IEND', new Uint8Array(0))], { type: 'image/png' })
}

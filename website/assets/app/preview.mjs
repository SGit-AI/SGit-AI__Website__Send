/* preview.mjs: a small encrypted file beside a large one in somebody's Google Drive (Issues__Send #840): its name, its size, how long it is and a small picture of it, so that
 * whoever gets the link sees what it is before all of it is fetched. The browser of the sender makes it and encrypts it with the key of the large file, under a fresh IV: whoever
 * can open one can open the other, and nobody else. Google sees one more file that it cannot read. It is loaded by both sides, and only for a large file.
 *
 *   make(file)                      ->  { v, name, size, head, width?, height?, seconds?, picture? }
 *   lock(send, preview, keyString)  ->  bytes          open(send, bytes, keyString)  ->  the same, checked, or null
 *   describe(preview)               ->  the kind in words, by the first bytes of the file
 *
 * What it says is the word of the sender, as the name of any file is. So nothing in it becomes an address or a page: words are shown as text, and the picture only when it is a JPEG. */
import { pictureType, mediaType, kindOf, plainName } from './file-look.js'

export const FROM = 8 * 1024 * 1024          // a smaller file is there in a moment, and needs none
export const MOST = 400 * 1024               // of the encrypted preview
const HEAD = 64, WIDE = 640, PATIENCE = 6000
const b64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s) }
const un64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))
const late = ms => new Promise(ok => setTimeout(ok, ms, null))

async function pictured(file, head) {
    const small = (from, w, h) => { const k = Math.min(1, WIDE / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(from, 0, 0, c.width, c.height); return c }
    const jpeg = async c => { const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .7)); return b && b64(new Uint8Array(await b.arrayBuffer())) }
    if (pictureType(head)) { const i = await createImageBitmap(file); try { return { width: i.width, height: i.height, picture: await jpeg(small(i, i.width, i.height)) } } finally { i.close() } }
    if (mediaType(head)?.tag === 'video') { const { movie } = await import('./send-look.js'), urls = [], still = await movie(head, '', type => { const u = URL.createObjectURL(new Blob([file], { type })); urls.push(u); return u }).finally(() => urls.forEach(URL.revokeObjectURL)); return still && { width: still.film.width, height: still.film.height, seconds: still.film.seconds, picture: await jpeg(small(still, still.width, still.height)) } }
    return null
}
export async function make(file) {
    const head = new Uint8Array(await file.slice(0, HEAD).arrayBuffer()), more = await Promise.race([pictured(file, head).catch(() => null), late(PATIENCE)])
    return { v: 1, name: file.name, size: file.size, head: b64(head), ...more }
}
export async function lock(send, preview, keyString) {
    const whole = async p => send.crypto.encryptBytes(await send.crypto.importKey(keyString, ['encrypt']), send.envelope.wrap({ filename: 'preview.json' }, new TextEncoder().encode(JSON.stringify(p))))
    const bytes = await whole(preview); if (bytes.length <= MOST) return bytes
    const { picture, ...plain } = preview; return whole(plain)
}
const number = (x, most) => Number.isFinite(x) && x > 0 && x <= most ? x : null
export async function open(send, bytes, keyString) {
    const p = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode((await send.openFile(bytes, keyString)).bytes)); if (p?.v !== 1) return null          // a newer kind: the page does without
    const head = un64(String(p.head ?? '').slice(0, 200)); let picture = null
    try { const b = un64(String(p.picture ?? '')); if (pictureType(b) === 'image/jpeg') picture = b } catch { /* no picture */ }
    return { name: plainName(String(p.name ?? '').slice(0, 255)), size: number(p.size, 1e12), head, width: number(p.width, 1e5), height: number(p.height, 1e5), seconds: number(p.seconds, 1e7), picture }
}
const KIND = { 'image/png': 'PNG picture', 'image/jpeg': 'JPEG picture', 'image/webp': 'WebP picture', 'image/gif': 'GIF picture' }
export function describe({ head, name }) { const m = mediaType(head); return KIND[pictureType(head)] ?? (m ? `${m.name} ${m.tag === 'video' ? 'movie' : 'sound'}` : kindOf(head, name)) }
/** 7:33, or 1:02:09 */
export const clock = s => { const t = Math.round(s), two = n => String(n).padStart(2, '0'); return t < 3600 ? `${Math.floor(t / 60)}:${two(t % 60)}` : `${Math.floor(t / 3600)}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}` }

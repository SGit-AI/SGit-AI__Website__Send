/* picture.mjs: from a file that somebody gave us to pixels. The file stays in the browser.
 * The size is read from the first bytes, before anything is unpacked: a small file can hold an enormous picture. */
export const MAX_FILE = 40 * 1024 * 1024, MAX_PIXELS = 64e6
const fail = code => { throw Object.assign(new Error('This file was not read as a picture.'), { code }) }

/** { width, height } of a PNG, JPEG, WebP or GIF. null when it is one of these but cut. undefined when it is none. */
export function sizeOf(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), text = (at, n) => String.fromCharCode(...b.subarray(at, at + n))
    try {
        if (text(0, 8) === '\x89PNG\r\n\x1a\n') return { width: v.getUint32(16), height: v.getUint32(20) }
        if (/^GIF8[79]a/.test(text(0, 6))) return { width: v.getUint16(6, true), height: v.getUint16(8, true) }
        if (text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP') {
            const kind = text(12, 4)
            if (kind === 'VP8X') return { width: 1 + (v.getUint32(24, true) & 0xffffff), height: 1 + (v.getUint32(26, true) >>> 8) }
            if (kind === 'VP8L') { const n = v.getUint32(21, true); return { width: 1 + (n & 0x3fff), height: 1 + (n >>> 14 & 0x3fff) } }
            return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff }
        }
        if (b[0] === 0xff && b[1] === 0xd8) {
            for (let at = 2; ;) {
                if (v.getUint8(at) !== 0xff) return null
                const mark = v.getUint8(at + 1)
                if (mark === 0xff) { at++; continue }
                if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return { width: v.getUint16(at + 7), height: v.getUint16(at + 5) }
                if (mark === 0xda) return null
                at += 2 + v.getUint16(at + 2)
            }
        }
    } catch { return null }
}

/** { width, height, pixels(longest), close() } or an error with a code: ENOTPICTURE, EKIND, EBROKEN or ELARGE.
 *  longest: keep only a copy of about this size, so that a photo of 20 MB is neither read whole into the page nor kept unpacked. */
export async function loadPicture(file, { longest } = {}) {
    if (file.size > MAX_FILE) fail(file.type.startsWith('image/') ? 'ELARGE' : 'ENOTPICTURE')
    const bytes = async part => { try { return new Uint8Array(await part.arrayBuffer()) } catch { return fail('ENOTPICTURE') } }          // a folder, or a file that is gone
    let b = await bytes(longest ? file.slice(0, 256 * 1024) : file), size = sizeOf(b)
    if (longest && size === null && file.size > b.length) size = sizeOf(b = await bytes(file))          // a long preview stands before the size
    if (size === undefined) fail(file.type.startsWith('image/') || /\.(heic|heif|avif|svg|tiff?|bmp)$/i.test(file.name ?? '') ? 'EKIND' : 'ENOTPICTURE')
    if (!size?.width || !size.height) fail('EBROKEN')
    if (size.width * size.height > MAX_PIXELS) fail('ELARGE')
    let bitmap
    try { const k = longest / Math.max(size.width, size.height); bitmap = await (k < 1 ? createImageBitmap(file, { resizeWidth: Math.max(1, Math.round(size.width * k)), resizeQuality: 'high' }) : createImageBitmap(longest ? file : new Blob([b]))) } catch { fail('EBROKEN') }
    const { width, height } = bitmap
    return {
        width, height, close: () => bitmap.close(),
        /** On a canvas of the page, for the person to see. */
        show(canvas, longest) { const k = Math.min(1, longest / Math.max(width, height)); canvas.width = Math.max(1, Math.round(width * k)); canvas.height = Math.max(1, Math.round(height * k)); const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height) },
        pixels(longest) {
            const k = Math.min(1, longest / Math.max(width, height)), canvas = document.createElement('canvas')
            canvas.width = Math.max(1, Math.round(width * k)); canvas.height = Math.max(1, Math.round(height * k))
            const ctx = canvas.getContext('2d', { willReadFrequently: true })
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)              // see-through parts become white
            ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
            return ctx.getImageData(0, 0, canvas.width, canvas.height)
        },
    }
}

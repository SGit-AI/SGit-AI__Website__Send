/* file-picture-worker.mjs: makes a file picture off the main thread (Issues__Send #280, step 2), so that 20 MB do not freeze a phone.
 *
 *   const w = new Worker('/assets/secret/file-picture-worker.mjs', { type: 'module' })
 *   w.postMessage({ keyPart, payload, card, look: 'paper' | 'night' | 'dusk', photo: { width, height, rgba } | null, draw: 2 }, [payload.buffer])
 *   w.onmessage = ({ data }) => data.png (Uint8Array) or data.error ({ code, message })
 *
 * The card is made on the page (it needs the fonts of the page); the drawing, the dots and the PNG are made here. */
import { makePicture } from './file-picture.mjs'
import { waves, photo } from './file-picture-art.mjs'

self.onmessage = async ({ data: { keyPart, payload, card = null, look = 'paper', photo: own = null, draw = 2, width = 1500, minRows = 1100 } }) => {      // a drawing at least 1100 rows tall, so that the waves of a small file are not flat
    try {
        const png = await makePicture({ keyPart, payload, card, width, draw, minRows, art: own ? photo(own) : waves(look) })
        self.postMessage({ png }, [png.buffer])
    } catch (e) { self.postMessage({ error: { code: e.code ?? 'error', message: e.message } }) }
}

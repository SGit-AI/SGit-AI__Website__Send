/* secret/file-picture-card.mjs, with its comments: website/assets/secret/file-picture-card.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { drawLogo, own } from './drawn/engine.mjs'
import { CARDS } from './file-picture-art.mjs'
import { cardHeight } from './file-picture.mjs'

export function pictureWords({ size, opens, says = null }) {
    const s = says && own({ what: says.what, from: says.from ? `from ${says.from}` : '' }), what = s && [s.what, s.from].filter(Boolean).join(' ')          // the title that the sender typed is not given to own()
    return { ...(s ? { title: says.title || what, under: [says.title && what, says.when, says.length, says.facts].filter(Boolean).join(', ') } : own({ title: `A file for you, ${size}` })), ...own({
        who: opens === 'pair' ? 'It is encrypted. Its key is a second picture, sent another way.' : opens === 'person' ? 'It is encrypted for one person. Only their key opens it.' : opens === 'passphrase' ? 'It is encrypted. It asks for six words. The sender has them.' : 'Anyone who has this picture can open the file, for ever. It cannot be ended or taken back.',
        how: 'Open this picture at send.sgit.ai',
        pass: 'Send it as a file, not as a photo.',
    }) }
}
export const pictureAlt = what => { const w = pictureWords(what); return `A file picture from SGit Send. ${w.title}. ${w.under ? `${w.under}. ` : ''}${w.who} ${w.how}. ${w.pass} The drawing below is the file, encrypted.` }

export function pictureCard({ width = 1500, look = 'paper', size, opens = 'passphrase', says = null, canvas = null }) {
    const H = cardHeight(width), c = canvas ?? (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, H) : Object.assign(document.createElement('canvas'), { width, height: H }))
    c.width = width; c.height = H
    const x = c.getContext('2d', { willReadFrequently: true }), K = CARDS[look] ?? CARDS.paper, w = pictureWords({ size, opens, says }), k = H / 560, left = 70 * k, room = width - 140 * k
    const fit = (text, px, weight, family) => { let p = px; do { x.font = `${weight} ${Math.round(p * k)}px ${family}`; p -= 2 } while (x.measureText(text).width > room && p > 12); return x }
    x.fillStyle = K.ground; x.fillRect(0, 0, width, H)
    drawLogo(x, left, 56 * k, 1.75 * k, K.ink, K.two)
    x.fillStyle = K.ink; fit(w.title, w.under ? 78 : 84, 700, 'Georgia, serif').fillText(w.title, left, (w.under ? 226 : 258) * k)
    if (w.under) { x.fillStyle = K.ink; fit(w.under, 42, 600, 'Inter, Arial, sans-serif').fillText(w.under, left, 284 * k) }
    x.fillStyle = K.soft; fit(w.who, 36, 400, 'Inter, Arial, sans-serif').fillText(w.who, left, (w.under ? 334 : 316) * k)
    x.fillStyle = K.hi; fit(w.how, 44, 700, 'Inter, Arial, sans-serif').fillText(w.how, left, 398 * k)
    x.fillStyle = K.band; x.beginPath(); x.roundRect(left, 430 * k, room, 88 * k, 18 * k); x.fill()
    x.fillStyle = K.bandInk; fit(w.pass, 38, 700, 'Inter, Arial, sans-serif').fillText(w.pass, left + 28 * k, 487 * k)
    const d = x.getImageData(0, 0, width, H).data, rgb = new Uint8Array(width * H * 3)
    for (let i = 0, o = 0; i < d.length; i += 4, o += 3) { rgb[o] = d[i]; rgb[o + 1] = d[i + 1]; rgb[o + 2] = d[i + 2] }
    return { width, height: H, rgb }
}

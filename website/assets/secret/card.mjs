/* card.mjs: the picture with a plain code and no drawing: a QR code, or the colour code. The sender can choose it on /secret/. The usual picture is
 * a drawing that is itself the message, see message-card.mjs. What has to stay: the size, the address, how to open it, until when, and a clear place for the code.
 *
 *   title      what it is. From templates.mjs, because everyone who sees the picture reads it
 *   address    the plain address of the page that opens it
 *   until      a line of text
 *   locked     does it need a passphrase?
 *   bytes      the sealed secret, and kind: a module from kinds/ that draws it
 */
import { drawLogo } from './drawn/engine.mjs'

export const WIDTH = 1080, HEIGHT = 1350
const PAD = 72, WIDE = WIDTH - 2 * PAD, NIGHT = '#0b1f33', CREAM = '#f6f2e9', SOFT = '#4B5468', LINK = '#0A6660'
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
const HEAD = 128, TEXT = 212, CODE = { x: PAD, y: 646, width: WIDE, height: 640 }
/** Paints over the code of such a card, on a copy of it of any size, with the colour of the paper beside it. */
export function noCode(ctx, scale) {
    const [r, g, b] = ctx.getImageData(Math.floor(PAD / 2 * scale), Math.floor((CODE.y + CODE.height / 2) * scale), 1, 1).data
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(Math.floor((PAD - 24) * scale), Math.floor((CODE.y - 24) * scale), Math.ceil((CODE.width + 48) * scale), Math.ceil((HEIGHT - CODE.y + 24) * scale))
}

export async function drawCard(canvas, { title, address, until, locked, bytes, kind }) {
    canvas.width = WIDTH; canvas.height = HEIGHT
    const ctx = canvas.getContext('2d')
    const type = (size, weight = 400) => { ctx.font = `${weight} ${size}px ${FONT}` }
    const write = (text, y, colour, x = PAD) => { ctx.fillStyle = colour; ctx.fillText(text, x, y) }
    const wide = (text, size, weight) => { type(size, weight); return ctx.measureText(text).width }
    /** One line, at the largest size that fits, down to `least`. */
    const line = (text, y, colour, most, least, weight) => { while (most > least && wide(text, most, weight) > WIDE) most--; type(most, weight); write(text, y, colour) }
    ctx.textBaseline = 'alphabetic'

    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, WIDTH, HEIGHT); ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, WIDTH, HEAD)
    drawLogo(ctx, PAD, 35, 1, '#F8FCFF', '#56E6CA'); type(34); ctx.textAlign = 'right'; write('send.sgit.ai', 76, '#D3E0E7', WIDTH - PAD); ctx.textAlign = 'left'

    // Large enough to read in a chat, and in the order in which it is done. Who sent it, we cannot say.
    let y = TEXT
    const site = address.replace(/^https:\/\//, ''), steps = [['Save this picture.'], ['Open ', site], ['Choose it there.'], ...(locked ? [['Type the words. The sender has them.']] : [])]
    line(title, y, NIGHT, 76, 40, 700)
    line('Not sure who sent you this? Call them first.', y += 58, SOFT, 40, 24)
    y += 16
    steps.forEach(([text, link], i) => {
        y += 51; type(40); write(`${i + 1}.`, y, NIGHT); write(text, y, NIGHT, PAD + 52)
        if (!link) return
        const x = PAD + 52 + ctx.measureText(text).width; let size = 40
        while (size > 20 && wide(link, size, 700) > WIDE + PAD - x) size--
        type(size, 700); write(link, y, LINK, x)
    })
    if (!locked) line('Anyone who has this picture can open it.', y += 51, NIGHT, 40, 24)
    line(until, y += 56, SOFT, 34, 24)

    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(CODE.x, CODE.y, CODE.width, CODE.height, 28); ctx.fill()
    await kind.draw(ctx, bytes, { ...CODE })
}

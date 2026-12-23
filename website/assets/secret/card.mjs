/* card.mjs: the picture that is sent, drawn on a canvas. Only the drawing is here and in art.mjs, so a designer can replace
 * them (issue 167). What has to stay: the size, the address, how to open it, until when, and a clear place for the code at the bottom.
 *
 *   title      what it is. From templates.mjs, because everyone who sees the picture reads it
 *   address    the plain address of the page that opens it
 *   until      a line of text
 *   locked     does it need a passphrase?
 *   artwork    a drawing from artwork.mjs, or nothing: then it is the lake of art.mjs
 *   bytes      the sealed secret, and kind: a module from kinds/ that draws it
 */
import { drawArt, NIGHT, CREAM } from './art.mjs'

export const WIDTH = 1080, HEIGHT = 1350
const PAD = 72, WIDE = WIDTH - 2 * PAD
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
const SOFT = '#4B5468', LINK = '#0A6660'

/** Where the lines of text start, and the place of the code. A strip is low, so there is room for art above it. */
const LAYOUTS = {
    wide: { art: 540, text: 622, code: { x: 40, y: 1020, width: 1000, height: 284 } },
    square: { art: 128, text: 212, code: { x: PAD, y: 646, width: WIDE, height: 640 } },
}

export async function drawCard(canvas, { title, address, until, locked, bytes, kind, artwork }) {
    canvas.width = WIDTH; canvas.height = HEIGHT
    const ctx = canvas.getContext('2d'), place = LAYOUTS[kind.shape] ?? LAYOUTS.square, { code } = place
    const type = (size, weight = 400) => { ctx.font = `${weight} ${size}px ${FONT}` }
    const write = (text, y, colour, x = PAD) => { ctx.fillStyle = colour; ctx.fillText(text, x, y) }
    const wide = (text, size, weight) => { type(size, weight); return ctx.measureText(text).width }
    /** One line, at the largest size that fits, down to `least`. */
    const line = (text, y, colour, most, least, weight) => { while (most > least && wide(text, most, weight) > WIDE) most--; type(most, weight); write(text, y, colour) }
    ctx.textBaseline = 'alphabetic'

    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, WIDTH, HEIGHT)
    if (kind.shape === 'wide' && artwork) {
        ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, WIDTH, place.art)          // the header, the address, the date and the code keep their places
        artwork.paintArtwork(ctx, { x: PAD, y: 108, width: WIDE, height: place.art - 108 }, artwork.design, artwork.mood, bytes)
    } else if (kind.shape === 'wide') drawArt(ctx, { x: 0, y: 0, width: WIDTH, height: place.art })
    else { ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, WIDTH, place.art) }

    write('send', 80, '#fff', (type(38, 700), PAD)); write('.sgit.ai', 80, '#5fd6ca', PAD + ctx.measureText('send').width)
    write('Trial version', 80, '#fff', WIDTH - PAD - wide('Trial version', 30))

    // Large enough to read in a chat, and in the order in which it is done. Who sent it, we cannot say.
    let y = place.text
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

    if (kind.shape !== 'wide') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(code.x, code.y, code.width, code.height, 28); ctx.fill() }
    await kind.draw(ctx, bytes, { ...code })
}

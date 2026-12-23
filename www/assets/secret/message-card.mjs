/* message-card.mjs: the picture of a secret from /send/, with a drawing (issue 300). It is for whoever has it, with a passphrase, or for one person.
 *
 *   bytes      the sealed secret
 *   opens      'person', and then print is the fingerprint of their key, and name the name of a test agent, or ''. Or 'passphrase', or 'open'
 *   until      a line of text, see carry.mjs
 *   artwork    { design, mood } from the picker of artwork.mjs. Nothing chosen: Saturn
 *
 * The words are in one place, cardWords(), for the picture and for somebody who cannot see it. The sender's own name for a contact is never on it.
 * The strip takes the room that it needs, and the drawing gets the rest. The most that /send/ locks still has cells of 6 pixels, so a
 * chat may make the picture smaller: tests/test_pictures.mjs tries that for each drawing. This file loads all the drawings, so load it only to draw. */
import { drawStrip } from './strip.mjs'
import { paintArtwork, designs } from './artwork.mjs'

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", "DejaVu Serif", serif', MONO = 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace'
const W = 1080, H = 1350, PAD = 72, WIDE = W - 2 * PAD, TOP = 238, FOOT = 26, STRIP = 1000, LINES = 156
const ART = [240, 560]                                   // the drawing is at least this high, and at most
const DARK = (ground, glow) => ({ ground, ink: '#FFFFFF', soft: '#D3E0E7', glow, warn: '#FFC45C' }), LIGHT = (ground, glow) => ({ ground, ink: '#16213E', soft: '#454C63', glow, warn: '#9A2B12' })
/** The paper that goes with each drawing in its own colours, and then the two for daylight and for the night. */
const PAPERS = [DARK('#0B1A33', '#F2B06A'), LIGHT('#FDF1D6', '#A82A49'), LIGHT('#FBF3E4', '#A3480E'), DARK('#0E2433', '#8FD3E8'), DARK('#062430', '#5CD6C4'), LIGHT('#FBF0D9', '#B23A12')], DAYLIGHT = LIGHT('#F7F4EC', '#0B7570'), NIGHT = DARK('#0A1326', '#5CD6C4')

/** All that the card says, in the order in which it is read. alarm: it is not only for one person. */
export function cardWords({ opens = 'person', print = '', name = '', until }) {
    const person = opens === 'person', words = opens === 'passphrase'
    return {
        title: person ? 'An encrypted message' : words ? 'A secret with a passphrase' : 'A secret for you',
        who: name ? `For ${name}, a test agent. Everybody can open it.` : person ? 'For one person. Only their key opens it.' : words ? 'It asks for the words. The sender has them.' : 'Whoever has this can read it.',
        alarm: !!name || opens === 'open',
        how: person ? 'Choose this picture at send.sgit.ai/open/' : 'Save this picture. Then choose it at send.sgit.ai/secret/',
        note: person ? `Locked for the key ${print}` : 'Not sure who sent you this? Call them first.',
        until: `${until.replace(/\.$/, '')}. Beta.`,
    }
}
/** The same for somebody who cannot see it, with the name of the drawing. */
export function cardAlt(what) {
    const { title, who, how, note, until } = cardWords(what), { design = 0 } = what.artwork ?? {}
    return `The picture to send: a card with a drawing, ${designs[design].name}, and coloured squares below. It says: ${title}. ${who} ${how} ${note.replace(/\.?$/, '.')} ${until}`
}

/** The strip with the largest cells that fit in this height, on whole pixels, or nothing. */
function fit(bytes, height) {
    let best
    for (let aspect = 1.25; aspect <= 5; aspect += .25) {
        let s
        try { s = drawStrip(bytes, { width: STRIP, aspect }) } catch { continue }
        if (s.height <= height && !(best?.cell >= s.cell)) best = s
    }
    return best
}
/** A short secret has large cells in a low strip. A long one gets more of the card, and at last some of the drawing. */
function stripFor(bytes) {
    let best
    for (const [height, enough] of [[340, 10], [420, 8], [500, 6], [H - TOP - LINES - FOOT - ART[0], 3]]) if ((best = fit(bytes, height))?.cell >= enough) return best
    throw Object.assign(new Error('This does not fit in a picture.'), { code: 'ESIZE' })
}

export function drawMessage(canvas, what) {
    const { bytes, artwork } = what, { design = 0, mood = 0 } = artwork ?? {}, c = mood === 1 ? DAYLIGHT : mood === 2 ? NIGHT : PAPERS[design], words = cardWords(what), strip = stripFor(bytes)
    canvas.width = W; canvas.height = H
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = c.ground; ctx.fillRect(0, 0, W, H); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'
    /** One line of text, at the largest size that fits in `wide`. */
    const line = (text, x, y, wide, size, colour, weight = 400, font = SANS) => {
        do ctx.font = `${weight} ${size}px ${font}`; while (ctx.measureText(text).width > wide && --size > 14)
        ctx.fillStyle = colour; ctx.fillText(text, x, y)
    }
    ctx.fillStyle = c.glow                                                       // the two arrows of the first cards
    for (const x of [PAD, PAD + 30]) { ctx.beginPath(); for (const [a, b] of [[0, 0], [20, 0], [40, 22], [20, 44], [0, 44], [20, 22]]) ctx.lineTo(x + a, 38 + b); ctx.fill() }
    line('SGit Send', PAD + 86, 73, 300, 36, c.ink, 700)
    ctx.textAlign = 'right'; line('send.sgit.ai', W - PAD, 72, 300, 30, c.soft); ctx.textAlign = 'left'
    line(words.title, PAD, 156, WIDE, 68, c.ink, 700, SERIF)
    line(words.who, PAD, 211, WIDE, 36, words.alarm ? c.warn : c.soft, words.alarm ? 700 : 400)

    const free = H - TOP - LINES - FOOT - strip.height, high = Math.min(free, ART[1]), spare = free - high, scale = Math.max(WIDE / 1800, high / 830), box = { width: 1800 * scale, height: 830 * scale }
    ctx.save(); ctx.beginPath(); ctx.rect(PAD, TOP, WIDE, high); ctx.clip()       // never out of shape: what does not fit is cut off at the sides
    paintArtwork(ctx, { x: PAD + (WIDE - box.width) / 2, y: TOP + (high - box.height) / 2, ...box }, design, mood, bytes.subarray(-1024)); ctx.restore()     // a drawing takes 1,024 bytes at most, and only the strip is read
    const art = ctx.getImageData(PAD, TOP, WIDE, high)                           // steps of 8 in each colour: nobody sees them, and the file is much smaller
    for (let i = 0; i < art.data.length; i++) if (i % 4 < 3) art.data[i] = Math.round(art.data[i] / 8) * 8
    ctx.putImageData(art, PAD, TOP)
    ctx.fillStyle = c.ground; ctx.beginPath(); ctx.rect(PAD, TOP, WIDE, high); ctx.roundRect(PAD, TOP, WIDE, high, 18); ctx.fill('evenodd')      // round corners

    const y = TOP + high + spare / 2
    line(words.how, PAD, y + 54, WIDE, 42, c.glow, 700)
    if (what.opens === 'person') line(words.note, PAD, y + 97, WIDE, 28, c.soft, 400, MONO); else line(words.note, PAD, y + 97, WIDE, 32, c.ink, 700)
    line(words.until, PAD, y + 137, WIDE, 28, c.ink)
    ctx.putImageData(new ImageData(strip.data, strip.width, strip.height), Math.round((W - strip.width) / 2), H - FOOT - strip.height)
}

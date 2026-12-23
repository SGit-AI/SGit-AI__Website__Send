/* papers.mjs: three pictures that nobody can mix up: a public key, the private key of a test agent, and a message for one
 * person. The strip of strip.mjs holds the bytes, see carry.mjs. The words say what it is, and then the shape does:
 *
 *   public     upright and light, a lock that is open and smiles, the strip below. Give it to anybody
 *   private    on its side, with the stripes and the triangle of a warning, the strip above. Only for test agents
 *   message    upright and dark, a closed envelope, the strip below. It is a secret from /send/, for one person or not
 *
 * tools/agents.mjs draws the first two for /test-agents/, and /keys/ and /send/ draw in the browser of the person. */
import { drawStrip } from './strip.mjs'

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', MONO = 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace'
const NIGHT = '#0A1F33', CREAM = '#F6F1E8', TEAL = '#0B7570', GLOW = '#5CD6C4', AMBER = '#F6A623', WARN = '#FFD21F', BLACK = '#111111'
const UPRIGHT = [1080, 1350], SIDE = [1350, 1080], BOX = { x: 40, y: 760, width: 1000, height: 560 }

/** The strip with the largest cells that fit in the box, in the middle of it, on whole pixels. */
function strip(ctx, bytes, box) {
    let best
    for (let aspect = 1.25; aspect <= 5; aspect += .25) {
        let s
        try { s = drawStrip(bytes, { width: box.width, aspect }) } catch { continue }
        if (s.height <= box.height && !(best?.cell >= s.cell)) best = s
    }
    if (!best) throw Object.assign(new Error('This does not fit in a picture.'), { code: 'ESIZE' })
    ctx.putImageData(new ImageData(best.data, best.width, best.height), Math.round(box.x + (box.width - best.width) / 2), Math.round(box.y + (box.height - best.height) / 2))
}

function paper(canvas, [width, height], ground) {
    canvas.width = width; canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = ground; ctx.fillRect(0, 0, width, height); ctx.textBaseline = 'alphabetic'
    /** One line of text, at the largest size that fits in `wide`. */
    const line = (text, x, y, wide, size, colour, weight = 400, font = FONT) => {
        do ctx.font = `${weight} ${size}px ${font}`; while (ctx.measureText(text).width > wide && --size > 14)
        ctx.fillStyle = colour; ctx.fillText(text, x, y)
    }
    return { ctx, line }
}

/** name: whose it is, or '' for "a public key". test: it is the key of a test agent. */
export function drawPublic(canvas, { bytes, name = '', print, test = false }) {
    const { ctx, line } = paper(canvas, UPRIGHT, CREAM)
    ctx.fillStyle = GLOW; ctx.beginPath(); ctx.arc(250, 285, 205, 0, 7); ctx.fill()
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'                               // the lock: its bar is open, and it smiles
    ctx.strokeStyle = NIGHT; ctx.lineWidth = 34; ctx.beginPath(); ctx.moveTo(312, 262); ctx.lineTo(312, 172); ctx.arc(383, 172, 71, Math.PI, 0); ctx.lineTo(454, 205); ctx.stroke()
    ctx.fillStyle = TEAL; ctx.beginPath(); ctx.roundRect(120, 250, 260, 205, 36); ctx.fill()
    ctx.fillStyle = CREAM; for (const x of [200, 300]) { ctx.beginPath(); ctx.arc(x, 325, 15, 0, 7); ctx.fill() }
    ctx.strokeStyle = CREAM; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(250, 350, 50, .25, Math.PI - .25); ctx.stroke()

    line('send.sgit.ai', 520, 120, 500, 34, TEAL, 700)
    line('PUBLIC KEY', 520, 225, 500, 92, NIGHT, 800)
    line(name ? `of ${name}` : 'of one person', 520, 290, 500, 48, NIGHT, 700)
    line('Give this to anybody.', 520, 370, 500, 48, TEAL, 700)
    line('With it they lock something for', 520, 420, 500, 32, NIGHT); line('the owner of this key.', 520, 460, 500, 32, NIGHT)
    line(test ? 'A test agent: everybody can open what is sent to it. Made-up content only.' : 'It opens nothing. The other half, the private key, is not in this picture.', 60, 560, 960, 32, NIGHT, test ? 700 : 400)
    line(print, 60, 625, 960, 38, NIGHT, 700, MONO)
    line('Choose this picture at send.sgit.ai/contacts/', 60, 695, 960, 36, TEAL, 700)
    strip(ctx, bytes, BOX)
}

export function drawPrivate(canvas, { bytes, name, print }) {
    const [W, H] = SIDE, { ctx, line } = paper(canvas, SIDE, WARN)
    ctx.fillStyle = BLACK                                                       // the stripes of a warning, above and below
    for (const y of [0, H - 56]) for (let x = -56; x < W; x += 112) { ctx.beginPath(); ctx.moveTo(x, y + 56); ctx.lineTo(x + 56, y); ctx.lineTo(x + 112, y); ctx.lineTo(x + 56, y + 56); ctx.fill() }
    strip(ctx, bytes, { x: 60, y: 86, width: W - 120, height: 440 })

    ctx.lineJoin = 'round'; ctx.lineWidth = 30; ctx.strokeStyle = BLACK; ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.moveTo(215, 590); ctx.lineTo(365, 850); ctx.lineTo(65, 850); ctx.closePath(); ctx.stroke(); ctx.fill()
    ctx.fillStyle = BLACK; ctx.beginPath(); ctx.moveTo(196, 660); ctx.lineTo(234, 660); ctx.lineTo(226, 770); ctx.lineTo(204, 770); ctx.fill(); ctx.beginPath(); ctx.arc(215, 806, 17, 0, 7); ctx.fill()

    line('PRIVATE KEY.', 420, 660, 870, 118, BLACK, 800)
    line('For testing. Published on purpose.', 420, 730, 870, 50, BLACK, 700)
    line('Everybody can open what is sent to it.', 420, 795, 870, 46, BLACK, 700)
    line('Never a real secret.', 420, 860, 870, 50, '#A11212', 800)
    line(`${name}, a test agent of send.sgit.ai/test-agents/`, 60, 935, W - 120, 36, BLACK, 700)
    line(print, 60, 990, W - 120, 36, BLACK, 700, MONO)
}

/** A secret. opens: 'person', and then print is the fingerprint of their key, and name the name of a test agent, or ''. Or 'passphrase', or 'open' for
 *  whoever has it. The sender's own name for a contact is never on it. */
export function drawMessage(canvas, { bytes, opens = 'person', print = '', name = '', until }) {
    const { ctx, line } = paper(canvas, UPRIGHT, NIGHT)
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.roundRect(60, 130, 370, 250, 22); ctx.fill()                 // a closed envelope, with a seal
    ctx.strokeStyle = NIGHT; ctx.lineWidth = 10; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(66, 142); ctx.lineTo(245, 280); ctx.lineTo(424, 142); ctx.stroke()
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(245, 280, 42, 0, 7); ctx.fill()

    const person = opens === 'person', words = opens === 'passphrase'
    line('send.sgit.ai', 480, 160, 540, 34, GLOW, 700)
    line(person ? 'A MESSAGE' : 'A SECRET', 480, 250, 540, 84, '#fff', 800)
    line(name ? `for ${name}, a test agent` : person ? 'for one person' : words ? 'with a passphrase' : 'for you', 480, 315, 540, 46, '#fff', 700)
    line(name ? 'Everybody can open it.' : person ? 'Only their key opens it.' : words ? 'The sender has the words.' : 'Whoever has this can read it.', 480, 375, 540, 38, name || opens === 'open' ? AMBER : GLOW, 700)
    if (person) { line('It is locked for the key', 60, 480, 960, 34, '#D3E0E7'); line(print, 60, 530, 960, 38, '#fff', 700, MONO) }
    else { line('Save this picture. Then open our page, and give it the picture.', 60, 480, 960, 34, '#D3E0E7'); line('Not sure who sent you this? Call them first.', 60, 530, 960, 38, '#fff', 700) }
    line(`Choose this picture at send.sgit.ai/${person ? 'open' : 'secret'}/`, 60, 610, 960, 38, GLOW, 700)
    line(until, 60, 670, 960, 34, '#fff')
    line('Beta', 60, 720, 960, 30, '#D3E0E7')
    strip(ctx, bytes, BOX)
}

/* art.mjs: the picture in the upper part of a card with a strip. A placeholder, drawn in code, in the colours of the strip.
 * A designer replaces it (issue 167): fill the area { x, y, width, height }, with nothing outside it. The top 120 pixels
 * should stay dark and calm, because "send.sgit.ai" is written there in a light colour. */
export const NIGHT = '#0b1f33', TEAL = '#14b8a6', AMBER = '#f59e0b', CREAM = '#f6f2e9'

/** An evening by a lake: a sun, three rows of hills, and the light on the water. */
export function drawArt(ctx, { x, y, width: w, height: h }) {
    const px = u => x + u * w, py = v => y + v * h, shore = .8
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
    const sky = ctx.createLinearGradient(0, y, 0, py(shore))
    for (const [at, colour] of [[0, NIGHT], [.4, '#12405a'], [.75, '#4d8f8f'], [1, '#f2c67c']]) sky.addColorStop(at, colour)
    ctx.fillStyle = sky; ctx.fillRect(x, y, w, h)

    const sun = [px(.68), py(.5)], r = h * .15
    const glow = ctx.createRadialGradient(...sun, r * .8, ...sun, r * 3.2)
    glow.addColorStop(0, 'rgba(245, 180, 80, .55)'); glow.addColorStop(1, 'rgba(245, 180, 80, 0)')
    ctx.fillStyle = glow; ctx.fillRect(x, y, w, h)
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(...sun, r, 0, 7); ctx.fill()

    for (const [colour, height, points] of [['#3f9d97', .6, [.02, -.12, .05, -.04, .1, -.06]], ['#17857d', .69, [-.08, .03, -.1, .02, -.02, -.12]], ['#0d4a56', .76, [.02, -.05, .01, -.1, .03, -.02]]]) {
        ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(x, py(1)); ctx.lineTo(x, py(height + points[0]))
        for (let i = 1; i < points.length; i++) { const from = (i - 1) / 5, to = i / 5, mid = px((from + to) / 2); ctx.bezierCurveTo(mid, py(height + points[i - 1]), mid, py(height + points[i]), px(to), py(height + points[i])) }
        ctx.lineTo(px(1), py(1)); ctx.fill()
    }

    ctx.fillStyle = NIGHT; ctx.fillRect(x, py(shore), w, h)
    ctx.lineCap = 'round'; ctx.lineWidth = h * .012
    for (const [colour, middle, long, down] of [[AMBER, .68, .15, .835], [AMBER, .7, .1, .87], [AMBER, .665, .07, .905], [AMBER, .685, .035, .94], [TEAL, .2, .13, .86], [TEAL, .32, .07, .91], [TEAL, .9, .06, .89]]) {
        ctx.strokeStyle = colour; ctx.beginPath(); ctx.moveTo(px(middle - long / 2), py(down)); ctx.lineTo(px(middle + long / 2), py(down)); ctx.stroke()
    }
    ctx.restore()
}

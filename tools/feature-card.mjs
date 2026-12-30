// The feature index has three lists. Keep their names in reading order.
export function featureCard(c = document.querySelector('canvas').getContext('2d')) {
    const ink = '#0a1f33', mint = '#56e6ca'
    const sky = c.createLinearGradient(0, 0, 1200, 630)
    sky.addColorStop(0, ink)
    sky.addColorStop(1, '#136762')
    c.fillStyle = sky
    c.fillRect(0, 0, 1200, 630)
    const text = (label, x, y, size, width, colour = 'white') => {
        c.fillStyle = colour
        c.font = 'bold ' + size + 'px "DejaVu Sans", Arial, sans-serif'
        c.fillText(label, x, y, width)
    }
    function box(x, y, w, h, radius, colour) {
        c.beginPath()
        c.roundRect(x, y, w, h, radius)
        c.fillStyle = colour
        c.fill()
    }
    // A stack of index cards against the hills.
    for (const [y, colour] of [[440, '#186962'], [488, '#10474e'], [555, ink]]) {
        c.fillStyle = colour
        c.beginPath()
        c.moveTo(0, y + 70)
        c.bezierCurveTo(390, y - 75, 620, y + 160, 1200, y - 175)
        c.lineTo(1200, 630)
        c.lineTo(0, 630)
        c.fill()
    }
    text('SGit Send', 76, 142, 41, 360, mint)
    text('What can', 72, 269, 85, 485)
    text('I do today?', 72, 365, 85, 490)
    text('send.sgit.ai', 77, 552, 32, 410)
    box(668, 86, 394, 330, 36, '#2ba898')
    box(636, 115, 458, 330, 36, mint)
    box(604, 146, 522, 368, 36, '#fbfdfc')
    for (const [index, label, shade] of [[0, 'Works today', '#08655e'], [1, 'On trial', '#89520b'], [2, 'Not there', '#526478']]) {
        const y = 222 + index * 108
        if (index) box(640, y - 55, 450, 2, 1, '#dce6ea')
        box(642, y - 31, 62, 62, 31, shade)
        c.strokeStyle = 'white'
        c.lineWidth = 6
        c.lineCap = c.lineJoin = 'round'
        c.beginPath()
        if (index === 0) {
            c.moveTo(658, y)
            c.lineTo(669, y + 11)
            c.lineTo(688, y - 11)
        } else if (index === 1) {
            c.arc(673, y, 14, 0, Math.PI * 2)
            c.moveTo(673, y - 6)
            c.lineTo(673, y)
            c.lineTo(679, y + 4)
        } else {
            c.moveTo(660, y)
            c.lineTo(686, y)
        }
        c.stroke()
        text(label, 728, y + 15, 45, 360, ink)
    }
}

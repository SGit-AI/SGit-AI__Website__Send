// #224. Follow the two pictures in opposite directions, even at chat size.
export function askCard(alt, c = document.querySelector('canvas').getContext('2d')) {
    c.reset()
    const parts = alt.split('. ')
    if (parts.length !== 3 || parts.some(s => !s.trim())) throw Error('Expected a title and two steps')
    const [title, send, reply] = parts
    const ink = '#092239', mint = '#71efd2', gold = '#ffcb72', white = '#fffaf1'
    const sky = c.createLinearGradient(0, 0, 1200, 630)
    sky.addColorStop(0, '#06172e')
    sky.addColorStop(1, '#18535d')
    c.fillStyle = sky
    c.fillRect(0, 0, 1200, 630)
    function box(x, y, w, h, r, colour) {
        c.fillStyle = colour
        c.beginPath()
        c.roundRect(x, y, w, h, r)
        c.fill()
    }
    function line(colour, width, ...points) {
        c.beginPath()
        for (const [x, y] of points) c.lineTo(x, y)
        c.strokeStyle = colour
        c.lineWidth = width
        c.lineJoin = c.lineCap = 'round'
        c.stroke()
    }
    function label(text, x, y, size, width, colour) {
        c.fillStyle = colour
        do { c.font = 'bold ' + size-- + 'px Arial, sans-serif' } while (size > 39 && c.measureText(text).width > width)
        if (c.measureText(text).width > width) throw Error('Preview text too wide')
        c.fillText(text, x, y)
    }
    // The hills on the request page at dusk.
    for (const [y, colour] of [[530, '#11364b'], [583, ink]]) {
        c.fillStyle = colour
        c.beginPath()
        c.moveTo(0, y)
        c.bezierCurveTo(370, y + 136, 755, y - 235, 1200, y - 92)
        c.lineTo(1200, 630)
        c.lineTo(0, 630)
        c.fill()
    }
    for (const [x, y, r] of [[583, 56, 3], [729, 79, 2], [947, 32, 3], [1111, 93, 2], [431, 31, 2]]) {
        box(x, y, r*2, r*2, r, white)
    }
    // Two staggered rows, each with its own direction and object.
    box(60, 233, 996, 147, 40, mint)
    box(144, 411, 996, 147, 40, white)
    label('SGit Send', 62, 81, 46, 330, mint)
    label(title, 56, 183, 94, 1088, white)
    label(send, 244, 326, 62, 644, ink)
    label(reply, 315, 504, 62, 660, ink)
    const arrow = (x, y, d) => {
        line(ink, 13, [x, y], [x + 82*d, y])
        line(ink, 13, [x + 51*d, y - 31], [x + 82*d, y], [x + 51*d, y + 31])
    }
    arrow(923, 306, 1)
    arrow(276, 484, -1)
    // Public key, then a sealed envelope.
    line(ink, 15, [148, 306], [210, 306], [210, 326])
    line(ink, 14, [185, 306], [185, 322])
    c.beginPath()
    c.arc(122, 306, 26, 0, 2 * Math.PI)
    c.stroke()
    box(1000, 446, 100, 76, 13, ink)
    line(white, 7, [1005, 456], [1050, 489], [1095, 456])
    box(1033, 472, 34, 34, 17, gold)
}

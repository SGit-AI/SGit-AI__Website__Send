// #224. A still at sunset, with the two limits from the film page.
export function filmCard(alt, c = document.querySelector('canvas').getContext('2d')) {
    c.reset()
    c.setTransform(1, 0, 0, 1, 0, 0)
    const mint = '#74f4cc', gold = '#ffca69', paper = '#fffaf0', ink = '#071c31'
    function box(x, y, w, h, r, colour) {
        c.fillStyle = colour
        c.beginPath()
        c.roundRect(x, y, w, h, r)
        c.fill()
    }
    function circle(x, y, r, colour) {
        c.fillStyle = colour
        c.beginPath()
        c.arc(x, y, r, 0, 2 * Math.PI)
        c.fill()
    }
    function shape(colour, points) {
        c.fillStyle = colour
        c.beginPath()
        for (const [x, y] of points) c.lineTo(x, y)
        c.closePath()
        c.fill()
    }
    function words(text, y, size, colour, x = 64) {
        if (!text) throw Error('Missing film preview text')
        c.fillStyle = colour
        c.font = 'bold ' + size + 'px Arial, sans-serif'
        while (size > 33 && c.measureText(text).width > 635 - x) c.font = 'bold ' + (--size) + 'px Arial, sans-serif'
        if (c.measureText(text).width > 635 - x) throw Error('Check film preview text')
        c.fillText(text, x, y)
    }
    const water = c.createLinearGradient(0, 0, 1200, 630)
    water.addColorStop(0, ink)
    water.addColorStop(1, '#125659')
    box(0, 0, 1200, 630, 0, water)
    const [title, picture, drive] = alt.split('. ')
    words('SGit Send', 93, 40, mint)
    words(title, 255, 94, paper)
    words(picture, 349, 43, mint)
    words(drive, 417, 43, gold)
    box(65, 550, 84, 7, 3, mint)
    words('send.sgit.ai', 564, 31, mint, 172)
    c.save()
    c.translate(902, 315)
    c.rotate(-0.11)
    box(-239, -186, 478, 396, 22, '#051522')
    box(-239, -202, 478, 396, 22, paper)
    for (const y of [-188, 159]) for (let i = 0; i < 11; i++) box(i * 41 - 217, y, 24, 17, 4, ink)
    const sky = c.createLinearGradient(0, -150, 0, 26)
    sky.addColorStop(0, '#ea7375')
    sky.addColorStop(1, '#ffda86')
    box(-239, -154, 478, 186, 0, sky)
    circle(135, -43, 54, '#fff1b9')
    box(-239, 19, 478, 125, 0, '#158283')
    for (const [x,y,w] of [[76,31,116],[100,49,75],[75,67,102],[113,85,30]]) box(x,y,w,6,3,gold)
    shape(ink, [[-239,-28],[-166,-8],[-129,-14],[-62,38],[-239,60]])
    shape(paper, [[-184,-9],[-172,-93],[-149,-93],[-137,-9]])
    shape('#c54d46', [[-176,-69],[-146,-69],[-143,-49],[-179,-49]])
    box(-178,-106,35,20,2,ink)
    box(-169,-101,17,10,2,gold)
    shape(ink, [[-184,-106],[-161,-125],[-137,-106]])
    shape('#0b4052', [[-239,103],[-159,82],[-48,108],[63,120],[165,97],[239,76],[239,144],[-239,144]])
    circle(0, -5, 78, paper)
    circle(0, -5, 70, ink)
    shape(paper, [[-20,-43],[41,-5],[-20,33]])
    c.restore()
}

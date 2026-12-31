// #224. Four seats around one briefing. The drawing belongs to the game, with no real names or files.
export function boardCard(title, c = document.querySelector('canvas').getContext('2d')) {
    c.reset()
    c.setTransform(1, 0, 0, 1, 0, 0)
    const ink = '#081e33', cream = '#fffaf0', mint = '#74f4cc', gold = '#ffca69'
    const dusk = c.createLinearGradient(0, 0, 1200, 630)
    dusk.addColorStop(0, '#081c32')
    dusk.addColorStop(1, '#105258')
    c.fillStyle = dusk
    c.fillRect(0, 0, 1200, 630)
    function disc(x, y, r, colour) {
        c.fillStyle = colour
        c.beginPath()
        c.arc(x, y, r, 0, 2 * Math.PI)
        c.fill()
    }
    function box(x, y, w, h, r, colour) {
        c.fillStyle = colour
        c.beginPath()
        c.roundRect(x, y, w, h, r)
        c.fill()
    }
    function line(text, x, y, size, colour) {
        c.fillStyle = colour
        c.font = 'bold ' + size + 'px Arial, sans-serif'
        if (!text || c.measureText(text).width > 580) throw Error('Check Boardroom heading: ' + text)
        c.fillText(text, x, y)
    }
    const [name, game] = title.split('. ')
    const cut = name.lastIndexOf(' ')
    if (cut < 0) throw Error('Expected the name of the game')
    line('SGit Send', 65, 93, 40, mint)
    const short = name.indexOf(' ') === cut
    if (short) line(name, 62, 305, 72, cream)
    else {
        line(name.slice(0, cut), 62, 242, 84, cream)
        line(name.slice(cut + 1), 62, 335, 76, cream)
    }
    line(game, 65, short ? 383 : 418, 44, mint)
    box(65, 550, 84, 7, 3, mint)
    line('send.sgit.ai', 172, 564, 31, mint)
    c.save()
    c.translate(892, 315)
    disc(0, 11, 204, ink)
    disc(0, 0, 202, gold)
    disc(0, 0, 195, '#14575e')
    disc(0, 0, 169, '#0c414c')
    // A letter in the middle of the table.
    c.save()
    c.rotate(-0.14)
    box(-96, -55, 192, 126, 14, ink)
    box(-96, -63, 192, 126, 14, cream)
    c.strokeStyle = '#18606a'
    c.lineWidth = 8
    c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(-94, -51)
    c.lineTo(0, 13)
    c.lineTo(94, -51)
    c.stroke()
    disc(0, 10, 24, ink)
    disc(0, 10, 16, gold)
    c.restore()
    for (const [x, y, jacket, skin, hair] of [
        [-145, -139, gold, '#f3bf96', '#ebeeee'], [145, -139, '#75bcff', '#925034', ink],
        [145, 139, mint, '#ffcf9f', '#9b4e30'], [-145, 139, '#c9a0ff', '#ae633c', ink]
    ]) {
        disc(x, y, 93, ink)
        disc(x, y, 85, jacket)
        disc(x, y, 78, '#14374b')
        box(x - 49, y + 16, 98, 41, [35, 35, 8, 8], jacket)
        disc(x, y - 18, 39, hair)
        disc(x, y - 10, 32, skin)
        c.beginPath()
        c.arc(x, y - 18, 39, Math.PI, Math.PI * 2)
        c.quadraticCurveTo(x + 5, y - 44, x - 39, y - 18)
        c.fillStyle = hair
        c.fill()
    }
    c.restore()
}

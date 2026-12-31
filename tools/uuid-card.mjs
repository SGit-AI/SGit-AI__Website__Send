// #224. Three fictional label fragments. Nothing is generated from a visitor's data.
export function uuidCard(title, c = document.querySelector('canvas').getContext('2d')) {
    c.reset()
    c.setTransform(1, 0, 0, 1, 0, 0)
    const ink = '#092235', paper = '#fffaf0', mint = '#74f4cc', gold = '#ffca69'
    const sea = c.createLinearGradient(0, 0, 1200, 630)
    sea.addColorStop(0, '#081c32')
    sea.addColorStop(1, '#105258')
    c.fillStyle = sea
    c.fillRect(0, 0, 1200, 630)
    function label(text, x, y, size, width, colour, family = 'Arial, sans-serif') {
        c.font = 'bold ' + size + 'px ' + family
        if (!text || c.measureText(text).width > width) throw Error('Check UUID preview text: ' + text)
        c.fillStyle = colour
        c.fillText(text, x, y)
    }
    const cut = title.indexOf(', ')
    if (cut < 1) throw Error('Expected a heading and range')
    label('SGit Send', 65, 93, 40, 400, mint)
    label(title.slice(0, cut), 62, 301, 88, 635, paper)
    label(title.slice(cut + 2), 62, 406, 82, 635, mint)
    c.fillStyle = mint
    c.fillRect(65, 550, 84, 7)
    label('send.sgit.ai', 172, 564, 31, 400, mint)
    c.save()
    c.translate(913, 315)
    c.rotate(-0.11)
    for (const [i, code] of ['a82b', '05ec', 'd731'].entries()) {
        c.save()
        c.translate(0, (i - 1) * 142)
        const tag = new Path2D()
        tag.moveTo(-166, -58)
        tag.lineTo(121, -58)
        tag.lineTo(179, 0)
        tag.lineTo(121, 58)
        tag.lineTo(-166, 58)
        tag.quadraticCurveTo(-184, 58, -184, 40)
        tag.lineTo(-184, -40)
        tag.quadraticCurveTo(-184, -58, -166, -58)
        tag.closePath()
        c.fillStyle = '#06192c'
        c.translate(0, 9)
        c.fill(tag)
        c.translate(0, -9)
        c.fillStyle = [gold, paper, mint][i]
        c.fill(tag)
        c.fillStyle = ink
        c.beginPath()
        c.arc(120, 0, 15, 0, Math.PI * 2)
        c.fill()
        label(code + '…', -150, 22, 64, 232, ink, 'monospace')
        c.restore()
    }
    c.restore()
}

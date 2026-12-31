/* picture-card.mjs: the pictures for a link to /tools/smaller-photo/, /tools/cover-part-of-a-picture/ and /tools/crop-a-photo/ (Issues__Send #224, #821). The photo and the letter are drawn here and are nobody's.
 * job: smaller, cover or crop. title: "Make a photo smaller, in KB or MB", in the language of the page: what stands before the comma is the heading. */
export function pictureCard({ job, title }, c = document.querySelector('canvas').getContext('2d')) {
    c.reset(); const ink = '#092235', paper = '#fffaf0', mint = '#74f4cc', gold = '#ffca69', font = (size, weight = 'bold') => `${weight} ${size}px Arial, sans-serif`, cut = title.indexOf(', '); if (cut < 1) throw Error(`Expected a heading and a line: ${title}`)
    const sea = c.createLinearGradient(0, 0, 1200, 630); sea.addColorStop(0, '#081c32'); sea.addColorStop(1, '#105258'); c.fillStyle = sea; c.fillRect(0, 0, 1200, 630)
    const words = (text, x, y, size, width, colour) => {          // as many lines as it needs, two at the most
        for (; size > 40; size -= 2) { c.font = font(size); const lines = []; for (const w of text.split(' ')) { const now = lines.length ? `${lines.at(-1)} ${w}` : w; if (lines.length && c.measureText(now).width <= width) lines[lines.length - 1] = now; else lines.push(w) } if (lines.length <= 3 && lines.every(l => c.measureText(l).width <= width)) { c.fillStyle = colour; lines.forEach((l, i) => c.fillText(l, x, y + i * size * 1.1)); return y + lines.length * size * 1.1 } }
        throw Error(`Check the text of the picture: ${text}`)
    }
    c.fillStyle = mint; c.font = font(40); c.fillText('SGit Send', 65, 93); const next = words(title.slice(0, cut), 62, 220, 82, 600, paper); words(title.slice(cut + 2), 64, next + 6, 50, 600, mint); c.fillStyle = mint; c.fillRect(65, 550, 84, 7); c.font = font(31); c.fillText('send.sgit.ai', 172, 564)
    const card = (x, y, w, h, fill = paper) => { c.save(); c.shadowColor = '#000a'; c.shadowBlur = 34; c.shadowOffsetY = 14; c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); c.restore() }
    /** Hills, a lake and a sun, in a white frame. */
    const photo = (x, y, w, h) => { const p = w * 0.035; card(x, y, w, h); c.save(); c.beginPath(); c.rect(x + p, y + p, w - 2 * p, h - 2 * p); c.clip(); c.translate(x, y); c.scale(w / 400, h / 300); c.fillStyle = '#8fd0e6'; c.fillRect(0, 0, 400, 300); c.fillStyle = gold; c.beginPath(); c.arc(300, 78, 34, 0, 7); c.fill(); for (const [f, ...q] of [['#4f8f86', 0, 200, 95, 95, 170, 180, 235, 115, 400, 235, 400, 300, 0, 300], ['#2c6b5c', 0, 235, 120, 205, 260, 238, 400, 215, 400, 300, 0, 300]]) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.fill() } c.restore() }
    c.save(); c.translate(925, 315); c.rotate(-0.06)
    if (job === 'smaller') {
        photo(-215, -245, 400, 300); photo(30, 95, 160, 120); const tag = (t, x, y, f) => { c.font = font(34); const w = c.measureText(t).width + 36; c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, 54, 27); c.fill(); c.fillStyle = ink; c.fillText(t, x + 18, y + 39) }; tag('4.1 MB', -190, -20, paper); tag('0.9 MB', 40, 190, mint)
        c.strokeStyle = mint; c.lineWidth = 9; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-110, 80); c.quadraticCurveTo(-90, 155, 0, 155); c.moveTo(-26, 131); c.lineTo(0, 155); c.lineTo(-26, 179); c.stroke()
    } else if (job === 'cover') {
        card(-170, -240, 350, 480); c.fillStyle = '#105258'; c.fillRect(-130, -200, 90, 22); for (const [y, w, black] of [[-140, 190], [-100, 270, 1], [-60, 150, 1], [0, 270], [36, 250], [72, 265], [108, 120, 1], [170, 200]]) { c.fillStyle = black ? '#000000' : '#c5ced4'; c.fillRect(-130, y - (black ? 6 : 0), w, black ? 30 : 16) }
        c.strokeStyle = gold; c.lineWidth = 6; c.strokeRect(-140, -116, 290, 50); c.fillStyle = paper; c.beginPath(); c.arc(150, -66, 15, 0, 7); c.fill(); c.stroke()
    } else {
        photo(-235, -200, 460, 345); c.fillStyle = '#081c32b0'; const [x, y, w, h] = [-30, -165, 200, 200]; for (const r of [[-235, -200, 460, y + 200], [-235, y + h, 460, 145 - y - h], [-235, y, x + 235, h], [x + w, y, 225 - x - w, h]]) c.fillRect(...r); c.strokeStyle = paper; c.lineWidth = 7; c.strokeRect(x, y, w, h); c.fillStyle = mint; for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { c.beginPath(); c.arc(a, b, 14, 0, 7); c.fill() }
        c.strokeStyle = mint; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.arc(-20, 205, 38, -2.6, 1.7); c.stroke(); c.beginPath(); c.moveTo(-32, 172); c.lineTo(-55, 184); c.lineTo(-68, 158); c.stroke()
    }
    c.restore()
}

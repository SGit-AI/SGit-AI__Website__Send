// #224. The words come from the page. All the drawings use the same 1200 by 630 canvas.
export function answerCard({ topic, title }, c = document.querySelector('canvas').getContext('2d')) {
    c.reset()
    const ink = '#092235', paper = '#fffaf0', mint = '#74f4cc', gold = '#ffca69', blue = '#166264'
    const ocean = c.createLinearGradient(0, 0, 1200, 630)
    ocean.addColorStop(0, '#081c32')
    ocean.addColorStop(1, '#105258')
    function box(x, y, w, h, r, colour) {
        c.fillStyle = colour
        c.beginPath()
        c.roundRect(x, y, w, h, r)
        c.fill()
    }
    function dot(x, y, r, colour) {
        c.fillStyle = colour
        c.beginPath()
        c.arc(x, y, r, 0, Math.PI * 2)
        c.fill()
    }
    function line(points, width, colour) {
        c.lineWidth = width
        c.strokeStyle = colour
        c.lineCap = c.lineJoin = 'round'
        c.beginPath()
        for (const [x, y] of points) c.lineTo(x, y)
        c.stroke()
    }
    const font = size => { c.font = 'bold ' + size + 'px "DejaVu Sans", Arial, sans-serif' }
    box(0, 0, 1200, 630, 0, ocean)
    dot(944, 310, 275, '#ffffff09')
    dot(944, 310, 224, '#ffffff0c')
    for (const [x, y, r] of [[776, 135, 12], [1120, 462, 18], [1068, 104, 8], [845, 511, 9]]) {
        line([[x-r, y], [x+r, y]], 5, mint)
        line([[x, y-r], [x, y+r]], 5, mint)
    }
    c.save()
    c.translate(949, 308)
    c.rotate(-0.09)
    function key(x, y) {
        dot(x, y, 59, gold)
        dot(x, y, 25, ink)
        line([[x+44,y],[x+209,y],[x+209,y+37]], 32, gold)
        line([[x+155,y],[x+155,y+32]], 26, gold)
    }
    function photo() {
        box(-153,-120,306,252,23,paper)
        box(-132,-99,264,191,10,blue)
        dot(56,-45,29,gold)
        line([[-106,58],[-45,-18],[22,54],[65,13],[106,57]], 25, mint)
    }
    if (topic === 'index' || topic === 'password') {
        box(-95,-131,257,178,44,mint)
        line([[75,37],[119,73],[119,29]],22,mint)
        if (topic === 'index') {
            line([[-36,-73],[99,-73]],16,blue)
            line([[-36,-31],[49,-31]],16,blue)
        }
        box(-173,-47,273,173,42,paper)
        line([[-128,105],[-128,151],[-77,109]],24,paper)
        for (let x=-108;x<=36;x+=48) dot(x,38,13,ink)
        if (topic === 'password') {
            c.translate(72,-69)
            c.scale(0.67,0.67)
            key(-104,0)
        }
    } else if (topic === 'quality') {
        c.save()
        c.rotate(0.27)
        box(-130,-157,301,247,24,gold)
        c.restore()
        photo()
    } else if (topic === 'location') {
        photo()
        dot(73,-93,78,paper)
        line([[37,-81],[73,-10],[109,-81]],44,paper)
        dot(73,-93,68,ink)
        line([[37,-81],[73,-10],[109,-81]],24,ink)
        dot(73,-93,52,gold)
        dot(73,-93,23,ink)
    } else if (topic === 'drive') {
        dot(-94,1,72,paper)
        dot(-9,-38,99,paper)
        dot(95,0,76,paper)
        box(-98,0,200,76,4,paper)
        c.beginPath()
        c.moveTo(-115,-4)
        c.bezierCurveTo(-52,-92,52,-92,115,-4)
        c.bezierCurveTo(52,84,-52,84,-115,-4)
        c.fillStyle = ink
        c.fill()
        dot(0,-4,48,gold)
        dot(0,-4,26,ink)
        dot(12,-17,10,paper)
    } else if (topic === 'api') {
        box(-174,-119,348,243,29,paper)
        box(-157,-59,314,166,17,ink)
        for (const x of [-135,-101,-67]) dot(x,-87,9,blue)
        c.scale(0.91,0.91)
        key(-82,15)
    } else throw Error(topic)
    c.restore()
    font(40)
    c.fillStyle = mint
    c.fillText('SGit Send', 65, 93)
    const words = title.replace('Google Drive', 'Google Drive').split(' ')
    let rows, size
    for (size=78;size>=54;size-=2) {
        font(size)
        // Minimise ragged edges within the available rows, including the last.
        const best = [{ cost: 0, rows: [] }]
        for (let i = 1; i <= words.length; ++i) {
            for (let j = i - 1; j >= 0; --j) {
                const t = words.slice(j, i).join(' ')
                const spare = 658 - c.measureText(t).width
                if (spare < 0) break
                if (!best[j]) continue
                const cost = best[j].cost + spare * spare
                if (!best[i] || cost < best[i].cost) best[i] = { cost, rows: [...best[j].rows, t] }
            }
        }
        rows = best[words.length]?.rows
        if (rows && rows.length * size * 1.14 <= 386) break
    }
    if (size < 54) throw Error('Title does not fit: ' + title)
    c.fillStyle = paper
    rows.forEach((t, i) => c.fillText(t, 62, 348 + (i - (rows.length - 1) / 2) * size * 1.14))
    box(65,550,84,7,3,mint)
    font(31)
    c.fillStyle = mint
    c.fillText('send.sgit.ai', 172, 564)
}

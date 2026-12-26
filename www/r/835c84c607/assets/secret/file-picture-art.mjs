/* secret/file-picture-art.mjs, with its comments: website/assets/secret/file-picture-art.mjs of github.com/SGit-AI/SGit-AI__Website__Send */

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
export const LOOKS = {
    paper: { sky: ['#dcd6c8', '#d8dcd2', '#cfe0d8'], waves: ['#b9d9d0', '#8cc7bd', '#5fb0a8', '#3a9390', '#2b7279', '#254f66'], shade: 0.28 },
    night: { sky: ['#17304a', '#1f5a70', '#48a79c'], waves: ['#7fd9c8', '#4fb9ac', '#2f8f8d', '#24707a', '#1e5166', '#1b3a54'], shade: 0.45 },
    dusk: { sky: ['#1f4a62', '#d9a066', '#f6cf92'], waves: ['#f2b56a', '#dd8f5c', '#b87468', '#7f6277', '#4d5272', '#2b3f5c'], shade: 0.45 },
}
export const CARDS = {
    paper: { ground: '#f3efe6', ink: '#0b2036', soft: '#3d4f5c', hi: '#2b7279', two: '#2b7279', band: '#254f66', bandInk: '#ffffff' },
    night: { ground: '#0b2036', ink: '#ffffff', soft: '#cfe0e6', hi: '#56e6ca', two: '#56e6ca', band: '#f6a623', bandInk: '#0b2036' },
    dusk: { ground: '#0b2036', ink: '#ffffff', soft: '#cfe0e6', hi: '#f6c27a', two: '#f6c27a', band: '#f6a623', bandInk: '#0b2036' },
}

export function waves(look = 'paper') {
    const L = LOOKS[look] ?? LOOKS.paper, sky = L.sky.map(hex), cols = L.waves.map(hex), n = cols.length
    return (width, rows) => {
        const s = Math.max(0.6, Math.min(2.5, rows / 900)), surf = []      // s: taller pictures get taller waves
        for (let k = 0; k < n; k++) {
            const y0 = rows * (0.47 + k * 0.092), amp = (40 + k * 9) * s, len = 560 + k * 90, ph = k * 1.9, line = new Float32Array(width)
            for (let x = 0; x < width; x++) line[x] = y0 + Math.sin(x / len * 6.283 + ph) * amp + Math.sin(x / len * 12.9 + ph * 2.1) * amp * 0.28
            surf.push(line)
        }
        const blur = 34 * s, lift = 10 * s, crest = 9 * s
        return (y, out) => {
            const t = Math.min(1, y / (rows * 0.8)) * 2, i = Math.min(1, Math.floor(t)), f = t - i, base = [0, 1, 2].map(c => sky[i][c] + (sky[i + 1][c] - sky[i][c]) * f)
            for (let x = 0, o = 0; x < width; x++, o += 3) {
                let k = -1; while (k + 1 < n && y >= surf[k + 1][x]) k++
                let r, g, b
                if (k < 0) [r, g, b] = base; else [r, g, b] = cols[k]
                if (k >= 0 && y - surf[k][x] < crest) { r += (255 - r) * 0.33; g += (255 - g) * 0.33; b += (255 - b) * 0.33 }      // the light along the crest
                if (k + 1 < n) { const d = surf[k + 1][x] - lift - y; if (d < blur * 2) { const a = L.shade * Math.exp(-Math.max(0, d) / (blur * 0.6)); r *= 1 - a; g *= 1 - a; b *= 1 - a } }      // the shadow of the wave in front
                out[o] = r; out[o + 1] = g; out[o + 2] = b
            }
        }
    }
}

export function photo({ width: pw, height: ph, rgba }) {
    return (width, rows) => {
        const k = Math.max(width / pw, rows / ph), ox = (pw * k - width) / 2, oy = (ph * k - rows) / 2
        return (y, out) => {
            const sy = Math.min(ph - 1, Math.floor((y + oy) / k))
            for (let x = 0, o = 0; x < width; x++, o += 3) { const p = (sy * pw + Math.min(pw - 1, Math.floor((x + ox) / k))) * 4; out[o] = rgba[p]; out[o + 1] = rgba[p + 1]; out[o + 2] = rgba[p + 2] }
        }
    }
}

const curve = (a, b, c, n = 12) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map(k => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]) })
const PAPER = [[[3, 3], [38, 14], [29, 30]], [[6, 61], [27, 40], [22, 51]], [[25, 49], [30, 39], [46, 39]]]
const COLOUR = [[[32, 30], [40, 15], [47, 25]], [[2, 38], [51, 26], ...curve([51, 26], [57, 24], [63, 30]), ...curve([63, 30], [56, 28], [47, 37])]]
function across(shape, y) {
    const at = []; for (let i = 0; i < shape.length; i++) { const [x1, y1] = shape[i], [x2, y2] = shape[(i + 1) % shape.length]; if (y1 <= y !== y2 <= y) at.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1)) }
    return at.sort((a, b) => a - b)
}
export function swift(look = 'paper', colours = ['#f8f6f0', '#56e6ca']) {
    const under = waves(look), shade = (LOOKS[look] ?? LOOKS.paper).shade, [paper, colour] = colours.map(hex)
    return (width, rows) => {
        const k = Math.min(width * 0.62, rows * 0.56) / 61, ox = width * 0.47 - 32 * k, oy = rows * 0.36 - 32 * k, put = s => s.map(([x, y]) => [x * k + ox, y * k + oy])
        const shapes = [...PAPER.map(s => [put(s), paper]), ...COLOUR.map(s => [put(s), colour])], paint = under(width, rows)
        const g = 160, cell = width / g, gh = Math.ceil(rows / cell) + 1; let soft = new Float32Array(g * gh)
        for (let j = 0; j < gh; j++) for (const [s] of shapes) { const x = across(s, (j + 0.5) * cell); for (let i = 0; i + 1 < x.length; i += 2) for (let c = Math.max(0, Math.round(x[i] / cell)); c < Math.min(g, Math.round(x[i + 1] / cell)); c++) soft[j * g + c] = 1 }
        for (let n = 0; n < 3; n++) { const to = new Float32Array(g * gh); for (let j = 1; j < gh - 1; j++) for (let i = 1; i < g - 1; i++) { let sum = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) sum += soft[(j + b) * g + i + a]; to[j * g + i] = sum / 9 } soft = to }
        const dx = width * 0.008, dy = width * 0.02, strong = Math.min(0.6, shade * 1.8)
        return (y, out) => {
            paint(y, out)
            const v = (y - dy) / cell - 0.5, j = Math.floor(v), f = v - j
            if (j >= 0 && j + 1 < gh) for (let x = 0, o = 0; x < width; x++, o += 3) {
                const u = (x - dx) / cell - 0.5, i = Math.floor(u), e = u - i; if (i < 0 || i + 1 >= g) continue
                const p = j * g + i, m = (soft[p] * (1 - e) + soft[p + 1] * e) * (1 - f) + (soft[p + g] * (1 - e) + soft[p + g + 1] * e) * f
                if (m) { const a = 1 - m * strong; out[o] *= a; out[o + 1] *= a; out[o + 2] *= a }
            }
            for (const [s, c] of shapes) { const x = across(s, y + 0.5); for (let i = 0; i + 1 < x.length; i += 2) for (let at = Math.max(0, Math.round(x[i])), end = Math.min(width, Math.round(x[i + 1])); at < end; at++) { out[at * 3] = c[0]; out[at * 3 + 1] = c[1]; out[at * 3 + 2] = c[2] } }
        }
    }
}

export const DESIGNS = [
    { id: 'swift-paper', name: 'The swift, on paper', look: 'paper', art: () => swift('paper') },
    { id: 'swift-night', name: 'The swift, at night', look: 'night', art: () => swift('night') },
    { id: 'swift-dusk', name: 'The swift, at dusk', look: 'dusk', art: () => swift('dusk') },
    { id: 'waves-paper', name: 'Waves, on paper', look: 'paper', art: () => waves('paper') },
    { id: 'waves-night', name: 'Waves, at night', look: 'night', art: () => waves('night') },
    { id: 'waves-dusk', name: 'Waves, at dusk', look: 'dusk', art: () => waves('dusk') },
]

/* file-picture-art.mjs: the drawing under the card of a file picture (Issues__Send #280, step 2). It is only what the top bits of
 * the dots show: the reader never needs it, and it can change without a change to the format. Three looks of waves, the look that
 * Dinis chose (pale paper first, then night and dusk; no sun and no moon), and a person's own photo. All of it is arithmetic on
 * numbers, no canvas, so that it runs in a worker, and the same in every browser and in the tests.
 *
 *   art = waves('paper')      ->  art(width, rows) gives rgb, 3 bytes a dot, for the part of the picture under the card
 *   art = photo({ width, height, rgba })   the same from a photo, cut to fill, as a picture fills a frame */

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
export const LOOKS = {
    paper: { sky: ['#dcd6c8', '#d8dcd2', '#cfe0d8'], waves: ['#b9d9d0', '#8cc7bd', '#5fb0a8', '#3a9390', '#2b7279', '#254f66'], shade: 0.28 },
    night: { sky: ['#17304a', '#1f5a70', '#48a79c'], waves: ['#7fd9c8', '#4fb9ac', '#2f8f8d', '#24707a', '#1e5166', '#1b3a54'], shade: 0.45 },
    dusk: { sky: ['#1f4a62', '#d9a066', '#f6cf92'], waves: ['#f2b56a', '#dd8f5c', '#b87468', '#7f6277', '#4d5272', '#2b3f5c'], shade: 0.45 },
}
/** The colour that a card above the drawing is in, for each look: dark ink on paper, the dark bar on the others. */
export const CARDS = {
    paper: { ground: '#f3efe6', ink: '#0b2036', soft: '#3d4f5c', hi: '#2b7279', two: '#2b7279', band: '#254f66', bandInk: '#ffffff' },
    night: { ground: '#0b2036', ink: '#ffffff', soft: '#cfe0e6', hi: '#56e6ca', two: '#56e6ca', band: '#f6a623', bandInk: '#0b2036' },
    dusk: { ground: '#0b2036', ink: '#ffffff', soft: '#cfe0e6', hi: '#f6c27a', two: '#f6c27a', band: '#f6a623', bandInk: '#0b2036' },
}

/** Six waves under a sky, each with a soft shadow on what is behind it and a light line along its crest. */
export function waves(look = 'paper') {
    const L = LOOKS[look] ?? LOOKS.paper, sky = L.sky.map(hex), cols = L.waves.map(hex), n = cols.length
    return (width, rows) => {
        const out = new Uint8Array(width * rows * 3), s = Math.max(0.6, Math.min(2.5, rows / 900)), surf = []      // s: taller pictures get taller waves
        for (let k = 0; k < n; k++) {
            const y0 = rows * (0.47 + k * 0.092), amp = (40 + k * 9) * s, len = 560 + k * 90, ph = k * 1.9, line = new Float32Array(width)
            for (let x = 0; x < width; x++) line[x] = y0 + Math.sin(x / len * 6.283 + ph) * amp + Math.sin(x / len * 12.9 + ph * 2.1) * amp * 0.28
            surf.push(line)
        }
        const blur = 34 * s, lift = 10 * s, crest = 9 * s
        for (let y = 0, o = 0; y < rows; y++) {
            const t = Math.min(1, y / (rows * 0.8)) * 2, i = Math.min(1, Math.floor(t)), f = t - i, base = [0, 1, 2].map(c => sky[i][c] + (sky[i + 1][c] - sky[i][c]) * f)
            for (let x = 0; x < width; x++, o += 3) {
                let k = -1; while (k + 1 < n && y >= surf[k + 1][x]) k++
                let r, g, b
                if (k < 0) [r, g, b] = base; else [r, g, b] = cols[k]
                if (k >= 0 && y - surf[k][x] < crest) { r += (255 - r) * 0.33; g += (255 - g) * 0.33; b += (255 - b) * 0.33 }      // the light along the crest
                if (k + 1 < n) { const d = surf[k + 1][x] - lift - y; if (d < blur * 2) { const a = L.shade * Math.exp(-Math.max(0, d) / (blur * 0.6)); r *= 1 - a; g *= 1 - a; b *= 1 - a } }      // the shadow of the wave in front
                out[o] = r; out[o + 1] = g; out[o + 2] = b
            }
        }
        return out
    }
}

/** A person's own photo as the drawing: scaled to cover width × rows and cut in the middle, the nearest dot taken. With two bits
 *  drawing, four levels a colour remain, dithered: a photo shows as a soft poster of itself. */
export function photo({ width: pw, height: ph, rgba }) {
    return (width, rows) => {
        const out = new Uint8Array(width * rows * 3), k = Math.max(width / pw, rows / ph), ox = (pw * k - width) / 2, oy = (ph * k - rows) / 2
        for (let y = 0, o = 0; y < rows; y++) {
            const sy = Math.min(ph - 1, Math.floor((y + oy) / k))
            for (let x = 0; x < width; x++, o += 3) { const p = (sy * pw + Math.min(pw - 1, Math.floor((x + ox) / k))) * 4; out[o] = rgba[p]; out[o + 1] = rgba[p + 1]; out[o + 2] = rgba[p + 2] }
        }
        return out
    }
}

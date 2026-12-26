/* address.mjs: a QR code that says where to open the picture, and nothing else (issue 370). There are two, and each is the same in every picture: /open/ for a message for one
 * person, and /secret/ for the others, as the words on the picture say. The locked data is in the drawing, as always, so this code can be lost, covered or left out, and no
 * reader of ours needs it. The squares are written down here, so nothing has to load for them; tests/test_drawn.mjs makes them again with the QR code of the Send API, and
 * compares. By cl-1.send.conductor@dinis, on Dinis's idea, 24 December 2026. */
/** address, error correction, and 25 rows of 25 squares, as numbers. The first square is the highest bit. */
export const CODES = {
    open: { address: 'https://send.sgit.ai/open/', ecc: 'M', rows: [33396095, 17062977, 24505949, 24415581, 24394845, 17162561, 33379711, 37888, 21393701, 2329451, 15547981, 9693064, 8255297, 2100067, 33399309, 259704, 32805874, 109329, 33403217, 17053457, 24384498, 24442262, 24505531, 17076656, 33420233] },
    secret: { address: 'https://send.sgit.ai/secret/', ecc: 'L', rows: [33416575, 17051713, 24423005, 24410205, 24409437, 17080385, 33379711, 108544, 28620097, 15892030, 24033129, 12068431, 22406977, 27322130, 31360671, 19432237, 22887414, 83734, 33338705, 17070865, 24479730, 24487107, 24420767, 17159287, 33387465] },
}
const SIDE = 25, QUIET = 4, CELL = 8                                        // in units of the plan: 6 pixels for a square, and a white border of four squares
export const BOX = { x: 1236, y: 1696, side: (SIDE + 2 * QUIET) * CELL }

export function drawAddress(ctx, which) {
    const { x, y, side } = BOX
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y, side, side); ctx.fillStyle = '#000'
    CODES[which].rows.forEach((row, r) => { for (let c = 0; c < SIDE; c++) if (row >> SIDE - 1 - c & 1) ctx.fillRect(x + (c + QUIET) * CELL, y + (r + QUIET) * CELL, CELL, CELL) })
}

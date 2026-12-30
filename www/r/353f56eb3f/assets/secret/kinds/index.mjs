/* secret/kinds/index.mjs, with its comments: website/assets/secret/kinds/index.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import drawn from './drawn.mjs'
import strip from './strip.mjs'
import qr from './qr.mjs'

export const KINDS = [drawn, strip, qr]
export const allHere = () => Promise.all(KINDS.map(k => k.ready?.()))
export const getSoon = () => requestAnimationFrame(() => setTimeout(() => allHere().catch(() => {})))

const PROBLEMS = ['ENEWER', 'ESLOW', 'EMORE', 'EDAMAGED', 'ELOAD', 'EFOREIGN']

export async function readPicture(picture, kinds = KINDS, { brief = false } = {}) {
    const read = [], codes = new Set(); let whole = false          // whole: the four corners of one card were there, and what is between them was not read. So it is that card, covered or changed, and not several codes (#542)
    for (const kind of kinds) {
        if (brief) { if (read.length) break; await new Promise(ok => setTimeout(ok)) }          // the page can draw and listen in between
        try { read.push(...await kind.read(picture, { quick: read.length > 0, brief })) } catch (e) { codes.add(e.code); whole ||= kind.id === 'drawn' && e.code === 'EDAMAGED' }
    }
    const same = b => b.length === read[0].length && b.every((v, i) => v === read[0][i])
    const one = read.length > 0 && read.every(same), blind = codes.has('ELOAD')          // blind: a reader did not arrive, so nobody looked for a second secret. The same picture must not give another answer on another day
    if (one && !blind) return read[0]
    const code = one ? 'ELOAD' : read.length ? 'ETWO' : PROBLEMS.find(c => codes.has(c) && !(whole && c === 'EMORE')) ?? 'ENONE'
    throw Object.assign(new Error('No secret was read from this picture.'), { code })
}

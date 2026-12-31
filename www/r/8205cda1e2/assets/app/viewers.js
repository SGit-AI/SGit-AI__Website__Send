/* app/viewers.js, with its comments: website/assets/app/viewers.js of github.com/SGit-AI/SGit-AI__Website__Send */
const ascii = (b, from, to) => String.fromCharCode(...b.subarray(from, to)), end = name => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1].toLowerCase() ?? ''
export const LATE = [
    ['Markdown', (b, n, text) => text !== null && /^(md|markdown)$/.test(end(n)), 'markdown'],
    ['CSV or TSV', (b, n, text) => text !== null && /^(csv|tsv)$/.test(end(n)), 'csv'],
    ['HEIC', b => ascii(b, 4, 8) === 'ftyp' && /^(hei[cxs]|mif1)$/.test(ascii(b, 8, 12)), 'heic-show'],          // by its first bytes, whatever its name
    ['SVG', (b, n, text) => text !== null && /<svg[\s>]/.test(text.slice(0, 4096)), 'svg'],          // by its contents; svg.js checks it all, and gives it back as text when a rule cannot be held
]
export async function view(bytes, name, text, near) {
    const row = LATE.find(([, is]) => is(bytes, name, text)); if (!row) return null
    return (await import(`./${row[2]}.js`)).page(text, near, bytes, name)
}

/* viewers.js: the table of late viewers on /open/ (Issues__Send #467). Each row: what a file is, a test by its first bytes or its name, and the module
 * that shows it, loaded only for its kind. file-look.js asks this table after a picture and a movie, and before a text, so every new viewer is one row
 * here and costs the first load of /open/ nothing. A test by the name is only for a valid text: the name says how a text is laid out, never what a file is. */
const ascii = (b, from, to) => String.fromCharCode(...b.subarray(from, to)), end = name => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1].toLowerCase() ?? ''
export const LATE = [
    ['Markdown', (b, n, text) => text !== null && /^(md|markdown)$/.test(end(n)), 'markdown'],
    ['CSV or TSV', (b, n, text) => text !== null && /^(csv|tsv)$/.test(end(n)), 'csv'],
    ['HEIC', b => ascii(b, 4, 8) === 'ftyp' && /^(hei[cxs]|mif1)$/.test(ascii(b, 8, 12)), 'heic-show'],          // by its first bytes, whatever its name
    ['SVG', (b, n, text) => text !== null && /<svg[\s>]/.test(text.slice(0, 4096)), 'svg'],          // by its contents; svg.js checks it all, and gives it back as text when a rule cannot be held
]
/** The node of the first viewer that takes the file, with its kind, type and close; or null. */
export async function view(bytes, name, text, near) {
    const row = LATE.find(([, is]) => is(bytes, name, text)); if (!row) return null
    return (await import(`./${row[2]}.js`)).page(text, near, bytes, name)
}

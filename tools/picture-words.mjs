/* picture-words.mjs: the words on the made-up pictures of the site in another language, from website/lang/<language>/pictures.json (Issues__Send #820). tools/examples/home.mjs and
 * tools/home-pictures.mjs draw with it. A word that is not in the list stops them, so that no picture comes out half in English. */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
/** wordsOn(''): English, as it is. { text(s), html(s) }: html also reads the drawings inside it, which are data: addresses. */
export async function wordsOn(lang) {
    if (!lang) return { text: s => s, html: s => s }
    const list = JSON.parse(await readFile(path.join(import.meta.dirname, '../website/lang', lang, 'pictures.json'), 'utf8')), same = /^\d+\.$|^\d\d:\d\d$|^[A-Z]{1,2}$|^Ana$|^Port Marrow$/          // the number of a line, a time, initials and names
    const text = s => { const t = s.trim(); if (!t || t in list) return s.replace(t, () => list[t] ?? ''); if (same.test(t)) return s; throw new Error(`website/lang/${lang}/pictures.json has no "${t}"`) }
    const nodes = s => s.replace(/(^|>)([^<>]+)(?=<|$)/g, (_, a, b) => a + text(b))
    return { text, html: s => nodes(s).replace(/data:image\/svg\+xml;base64,([\w+/=]+)/g, (_, b) => 'data:image/svg+xml;base64,' + Buffer.from(nodes(Buffer.from(b, 'base64').toString())).toString('base64')) }
}

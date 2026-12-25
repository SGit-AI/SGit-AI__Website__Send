/* markdown.js: a Markdown file that somebody sent, shown as a page (Issues__Send #467, step 1, the rules of security on the issue). Loaded only when such
 * a file is opened, so /open/ gets no heavier.
 *
 * The text is read into a tree, and every element is made here, with createElement and textContent: never innerHTML, and HTML in the file stays text.
 *   allowed   paragraphs, headings (h2 to h4, never the page's h1), bold, italic, code, quotes, lists, rules, tables (with a limit), links and pictures
 *   links     only https: and mailto:. The host stands after the words, in its ASCII form, so a look-alike shows; when the words look like another address,
 *             the real one is shown. rel="noopener noreferrer nofollow". A relative link opens that file of the same zip, or stays text
 *   pictures  only from the same zip, by the exact path (no "..", no "/" in front, no scheme), known by their first bytes (JPEG, PNG, WebP, GIF), never SVG,
 *             never from the web: that would tell somebody that the file was opened
 *   ids       ours, md-1, md-2, never from the file
 *   limits    1 MB, the depth of quotes and lists, the number of elements and of table cells; no pattern that a made-up file can make slow: the text is
 *             walked once, line by line and character by character, and a closing mark is looked for only a short way ahead
 *
 *   await page(text, { path, picture, open })  ->  an element, or null when the text is above the limits (then it is shown as characters)
 *     picture(path) -> bytes or null, from the same zip; open(path) -> opens that file of the zip, or null. Without them, both stay text. */
import { h } from './ui.js'
import { pictureType } from './file-look.js'

export const MOST = 1024 * 1024
const DEPTH = 8, ELEMENTS = 20_000, CELLS = 10_000, ROWS = 500, INLINE = 20_000, AHEAD = 1000, PICTURES = 100, PICTURE_BYTES = 200 * 1024 * 1024, SEPARATOR = 1000

/** The path that a relative link or picture names, from the folder of the Markdown file; null when it climbs out, starts at the root or has a scheme. */
export function within(from, target) {
    const t = target.split(/[?#]/)[0]
    if (!t || t.startsWith('/') || t.startsWith('\\') || /^[a-z][a-z0-9+.-]*:/i.test(t) || t.includes('\\')) return null
    let path; try { path = decodeURIComponent(t) } catch { return null }
    const parts = [...from.split('/').slice(0, -1), ...path.split('/')].filter(p => p !== '.' && p !== '')
    return parts.includes('..') ? null : parts.join('/')
}
/** A link that may be followed: https: or mailto:, as a URL; else null. */
function outward(target) { try { const u = new URL(target); return u.protocol === 'https:' || u.protocol === 'mailto:' ? u : null } catch { return null } }
/** Signs that turn the letters round (security round 95): with them the host after a link could be made to read as another one. */
const TURNS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g
/** The line under the head of a table. No real one is long, and on a long one this pattern is slow. */
const isSeparator = line => line.length <= SEPARATOR && /^ {0,3}\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/.test(line)
/** The host that the words name, when they look like an address; else nothing. */
const hostOf = words => { try { return looksLikeAddress(words) ? new URL(/^https?:/i.test(words.trim()) ? words.trim() : `https://${words.trim()}`).hostname : '' } catch { return '' } }
const looksLikeAddress = words => /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(words.trim())

export async function page(text, { path: name = '', picture = null, open = null } = {}) {
    if (text.length > MOST) return null
    let count = 0, id = 0, over = false
    const made = (tag, set, ...inside) => { if (++count > ELEMENTS) { over = true; throw new RangeError('too many') } return h(tag, set, ...inside) }
    const urls = [], waits = [], seen = new Map(); let bytesShown = 0, turn = Promise.resolve()

    // ---------------------------------------------------------------- inline: one walk along the text, a closing mark looked for only a short way ahead
    function inline(s, out, deep = 0) {
        if (s.length > INLINE || deep > DEPTH * 2) { out.append(s); return }
        let plain = '', i = 0
        const flush = () => { if (plain) { out.append(plain); plain = '' } }
        const close = (mark, from) => { const at = s.slice(from, from + AHEAD + mark.length).indexOf(mark); return at >= 0 ? from + at : -1 }          // only a short way ahead: never a scan to the end for each mark
        while (i < s.length) {
            const c = s[i]
            if (c === '\\' && i + 1 < s.length && /[\\`*_[\]()#+\-.!>|~]/.test(s[i + 1])) { plain += s[i + 1]; i += 2; continue }
            if (c === '`') { let n = 1; while (s[i + n] === '`' && n < 3) n++; const mark = '`'.repeat(n), end = close(mark, i + n); if (end > 0) { flush(); out.append(made('code', {}, s.slice(i + n, end).trim() || s.slice(i + n, end))); i = end + n; continue } }
            if ((c === '*' || c === '_') && s[i + 1] === c && s[i + 2] && s[i + 2] !== ' ') { const end = close(c + c, i + 2); if (end > i + 2) { flush(); const b = made('strong', {}); inline(s.slice(i + 2, end), b, deep + 1); out.append(b); i = end + 2; continue } }
            if ((c === '*' || c === '_') && s[i + 1] && s[i + 1] !== ' ' && s[i + 1] !== c && !(c === '_' && /\w/.test(s[i - 1] ?? ''))) { const end = close(c, i + 1); if (end > i + 1 && s[end - 1] !== ' ') { flush(); const e = made('em', {}); inline(s.slice(i + 1, end), e, deep + 1); out.append(e); i = end + 1; continue } }
            if (c === '~' && s[i + 1] === '~') { const end = close('~~', i + 2); if (end > i + 2) { flush(); const d = made('del', {}); inline(s.slice(i + 2, end), d, deep + 1); out.append(d); i = end + 2; continue } }
            if (c === '<' && /^<(https:\/\/|mailto:)[^\s<>]+>/.test(s.slice(i, i + AHEAD))) { const end = s.indexOf('>', i); flush(); link(s.slice(i + 1, end), s.slice(i + 1, end), out); i = end + 1; continue }
            if ((c === '!' && s[i + 1] === '[') || c === '[') {
                const at = c === '!' ? i + 1 : i, mid = close('](', at + 1)
                if (mid > 0) {
                    const end = close(')', mid + 2)
                    if (end > 0) {
                        const words = s.slice(at + 1, mid), target = s.slice(mid + 2, end).trim().replace(/\s+"[^"]*"$/, '').replace(/^<(.*)>$/, '$1')
                        flush(); if (c === '!') image(words, target, out); else link(words, target, out); i = end + 1; continue
                    }
                }
            }
            if (c === '\n') { flush(); if (/ {2}$/.test(s.slice(Math.max(0, i - 2), i))) out.append(made('br', {})); else out.append(' '); i++; continue }
            plain += c; i++
        }
        flush()
    }
    function link(words, target, out) {
        const u = outward(target)
        if (u) {
            const a = made('a', { href: u.href, rel: 'noopener noreferrer nofollow', target: '_blank', class: 'md-link' }); inline(words, a)
            const shown = u.protocol === 'mailto:' ? u.pathname + u.search : u.hostname          // hostname is ASCII (punycode): a look-alike shows
            const said = hostOf(words), other = said && said.replace(/^www\./, '') !== shown.replace(/^www\./, '')          // the same host, and not only a part of it
            out.append(a, made('bdi', { class: 'md-host', dir: 'ltr' }, other ? ` (it goes to ${u.href})` : u.host === location.host ? ` (a link to Send: ${(u.host + u.pathname + u.search + u.hash).slice(0, 200)})` : ` (${shown})`)); return
        }
        const path = within(name, target)
        if (path && open) { const a = made('button', { type: 'button', class: 'md-link md-inside', title: `Open ${path} from the zip` }); inline(words, a); a.addEventListener('click', () => open(path)); out.append(a); return }
        const span = made('span', { class: 'md-dead', title: 'A link that is not followed here' }); inline(words, span); out.append(span)          // javascript:, data:, http:, the web without https, or a file not in this zip: text
    }
    function image(alt, target, out) {
        const path = within(name, target), place = made('span', { class: 'md-picture-missing' }, `[picture: ${alt || target}]`)
        out.append(place)
        if (!path || !picture || waits.length >= PICTURES) return          // never from the web
        waits.push((async () => {
            // One after another, each file once, and not more than PICTURE_BYTES in all: a page can name one large picture many times
            if (!seen.has(path)) seen.set(path, turn = turn.then(async () => {
                if (bytesShown > PICTURE_BYTES) return null
                const bytes = await picture(path).catch(() => null), type = bytes && pictureType(bytes); if (!type) return null          // JPEG, PNG, WebP or GIF by the first bytes; never SVG
                bytesShown += bytes.length; const url = URL.createObjectURL(new Blob([bytes], { type })); urls.push(url); return url
            }))
            const url = await seen.get(path); if (!url) return
            place.replaceWith(made('img', { src: url, alt: alt || path, class: 'md-picture' }))
        })().catch(() => {}))          // one that does not open stays its words
    }

    // ---------------------------------------------------------------- blocks: line by line
    function blocks(lines, out, depth) {
        if (depth > DEPTH) { out.append(made('p', {}, lines.join('\n'))); return }
        let i = 0
        while (i < lines.length) {
            const line = lines[i]
            if (!line.trim()) { i++; continue }
            const fence = /^ {0,3}(`{3,}|~{3,})/.exec(line)
            if (fence) { const code = []; i++; while (i < lines.length && !lines[i].trimStart().startsWith(fence[1])) code.push(lines[i++]); i++; out.append(made('pre', { class: 'md-code', tabindex: '0' }, made('code', {}, code.join('\n')))); continue }
            const head = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
            if (head) { const el = made(`h${Math.min(4, head[1].length + 1)}`, { id: `md-${++id}` }); inline(head[2], el); out.append(el); i++; continue }
            if (/^ {0,3}([-*_])( *\1){2,} *$/.test(line)) { out.append(made('hr', {})); i++; continue }
            if (/^ {0,3}>/.test(line)) { const inner = []; while (i < lines.length && /^ {0,3}>/.test(lines[i])) inner.push(lines[i++].replace(/^ {0,3}> ?/, '')); const q = made('blockquote', {}); blocks(inner, q, depth + 1); out.append(q); continue }
            if (/^ {4}|^\t/.test(line)) { const code = []; while (i < lines.length && (/^ {4}|^\t/.test(lines[i]) || !lines[i].trim())) code.push(lines[i++].replace(/^ {4}|^\t/, '')); out.append(made('pre', { class: 'md-code', tabindex: '0' }, made('code', {}, code.join('\n').replace(/\n+$/, '')))); continue }
            const item = /^( {0,3})([-*+]|\d{1,9}[.)])\s+/.exec(line)
            if (item) { i = list(lines, i, out, depth); continue }
            if (line.includes('|') && i + 1 < lines.length && isSeparator(lines[i + 1])) { i = table(lines, i, out); continue }
            const para = []; while (i < lines.length && lines[i].trim() && !/^ {0,3}(#{1,6}\s|>|([-*_])( *\3){2,} *$|`{3,}|~{3,})/.test(lines[i]) && !(para.length && /^ {0,3}([-*+]|\d{1,9}[.)])\s+/.test(lines[i]))) para.push(lines[i++])
            const p = made('p', {}); inline(para.join('\n'), p); out.append(p)
        }
    }
    function list(lines, i, out, depth) {
        const first = /^( {0,3})([-*+]|\d{1,9}[.)])\s+/.exec(lines[i]), ordered = /\d/.test(first[2]), indent = first[1].length
        const el = made(ordered ? 'ol' : 'ul', ordered && parseInt(first[2], 10) !== 1 ? { start: String(parseInt(first[2], 10)) } : {})
        while (i < lines.length) {
            const m = /^( *)([-*+]|\d{1,9}[.)])\s+(.*)$/.exec(lines[i]); if (!m || m[1].length !== indent || /\d/.test(m[2]) !== ordered) break
            const body = [m[3]], deeper = indent + m[2].length + 1; i++
            while (i < lines.length && (lines[i].startsWith(' '.repeat(Math.min(deeper, indent + 2))) || (!lines[i].trim() && i + 1 < lines.length && lines[i + 1].startsWith(' '.repeat(Math.min(deeper, indent + 2)))))) body.push(lines[i++].slice(Math.min(deeper, indent + 2)))
            const li = made('li', {})
            const task = /^\[([ xX])\]\s+/.exec(body[0]); if (task) { body[0] = body[0].slice(task[0].length); li.append(made('span', { class: 'md-task', 'aria-label': task[1] === ' ' ? 'not done' : 'done' }, task[1] === ' ' ? '☐ ' : '☑ ')) }          // a mark, never a field
            if (body.length === 1) inline(body[0], li); else blocks(body, li, depth + 1)
            el.append(li)
        }
        out.append(el); return i
    }
    function table(lines, i, out) {
        const cells = row => { let r = row.trim(); if (r.startsWith('|')) r = r.slice(1); if (r.endsWith('|') && !r.endsWith('\\|')) r = r.slice(0, -1); return r.split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|')) }
        const head = cells(lines[i]), aligns = cells(lines[i + 1]).map(a => a.startsWith(':') && a.endsWith(':') ? 'center' : a.endsWith(':') ? 'right' : null)
        const t = made('table', { class: 'md-table' }), cols = Math.min(head.length, 50); let used = cols
        const tr = made('tr', {}); head.slice(0, cols).forEach((c, k) => { const th = made('th', { scope: 'col' }); if (aligns[k]) th.classList.add(`md-${aligns[k]}`); inline(c, th); tr.append(th) })
        t.append(made('thead', {}, tr)); const body = made('tbody', {}); i += 2; let rows = 0
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
            if (++rows > ROWS || (used += cols) > CELLS) { while (i < lines.length && lines[i].includes('|') && lines[i].trim()) i++; out.append(made('p', { class: 'muted' }, `The table goes on. Save the file to see all of it.`)); break }
            const r = made('tr', {}), got = cells(lines[i]); for (let k = 0; k < cols; k++) { const td = made('td', {}); if (aligns[k]) td.classList.add(`md-${aligns[k]}`); inline(got[k] ?? '', td); r.append(td) }
            body.append(r); i++
        }
        t.append(body); out.append(made('div', { class: 'md-table-wrap', tabindex: '0', role: 'region', 'aria-label': 'A table in the file' }, t)); return i
    }

    const root = h('div', { class: 'md-page', id: 'file-markdown', tabindex: '0', role: 'region', 'aria-label': 'The file, shown as a page' }), from = h('p', { class: 'muted md-from' }, 'The sender wrote this page, not Send. Links show where they go, and pictures come only from the same zip.')
    try { blocks(text.replace(TURNS, '').replace(/\r\n?/g, '\n').split('\n'), root, 0) } catch (e) { if (!over) throw e; for (const u of urls) URL.revokeObjectURL(u); return null }
    await Promise.all(waits)
    if (!document.getElementById('markdown-css')) document.head.append(h('link', { rel: 'stylesheet', href: new URL('markdown.css', import.meta.url).href, id: 'markdown-css' }))
    const frame = h('div', { class: 'md-frame' }, from, root); frame.id = 'file-markdown-frame'
    frame.close = () => { for (const u of urls) URL.revokeObjectURL(u) }; frame.kind = 'Markdown page'; frame.type = 'text/markdown'
    return frame          // a frame, and a line: the sender wrote this, not Send
}

/* svg.js: an SVG that somebody sent, shown as a drawing on /open/ (Issues__Send #467, step 7), by the rules of security on the issue. Loaded only for a
 * valid text whose first element is <svg> (viewers.js). When any rule cannot be held, it gives null, and the SVG stays text, with Save, as before.
 *
 *   1  never a document: one <img> that is never put on the page, its blob: address let go as soon as it has loaded or failed; only a canvas is shown.
 *      Never object, embed, iframe, inline SVG or a link to it. Save gives the file itself
 *   2  checked before it is drawn, because a browser cannot stop a drawing that hangs: read by our own small XML reader (no DOMParser, which the
 *      Trusted Types of /open/ do not allow, and which would read more than we check), and refused with a parse error, a DOCTYPE or an ENTITY, CDATA,
 *      a processing instruction, over 1 MB, over 10,000 elements, nesting over 64, over 256 attributes on an element, one attribute over 64 KB, an
 *      element that is not on the allow-list (svg, g, defs, title, desc, path, rect, circle, ellipse, line, polyline, polygon, text, tspan,
 *      linearGradient, radialGradient, stop, symbol, use, style: nothing that animates, no marker, pattern, mask, clipPath or image), an on...
 *      attribute, a filter or a clip-path (round 111: a clip, like a use, draws its shapes again for each one that uses it, and nothing counted it), CSS with a backslash, an @ rule or image-set, any address that is not #id (url( in any case), a reference to itself, a
 *      use that holds a use, or uses that together draw over 10,000 elements (security round 108); over 256 stops in a gradient, its inherited ones
 *      too, with stops times the shapes that use it in the same budget of 10,000; opacity nested over 8 deep, through uses too (round 113)
 *   2b round 113: attributes and CSS by an allow-list as well (ATTRS_ALLOWED; the same names for CSS properties, in a style attribute and in <style>,
 *      whose selectors are only names, classes, ids, * and the combinators). What is not on it is left out when the tree is written, and does not
 *      refuse the file: so a dash pattern or a pathLength is simply not drawn. Then exactly the checked tree is drawn, written out again, with the size
 *      set here
 *   3  the size: width, height and viewBox are read; nonsense is refused; at most 2048 on the longer side, and at most 1:50. Every shape
 *      may cover the whole canvas, so the more shapes, the smaller the canvas: shapes times dots has a limit (round 114)
 *   5  it says what it is: a drawing that the sender made; links in it do not work here
 * (rule 4, in the gallery only on a press, holds in gallery.js: an SVG card keeps its sign.)
 *
 *   await page(text)  ->  an element with .kind, .type and .close, or null */
import { h } from './ui.js'

export const MOST = 1024 * 1024
const ELEMENTS = 10_000, DEPTH = 64, ATTRIBUTE = 64 * 1024, SIDE = 2048, WORK = 1500 * 2048 * 2048, RATIO = 50, WAIT = 10_000, SVG = 'http://www.w3.org/2000/svg', XLINK = 'http://www.w3.org/1999/xlink'
const ELEMENTS_ALLOWED = new Set(['svg', 'g', 'defs', 'title', 'desc', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'linearGradient', 'radialGradient', 'stop', 'symbol', 'use', 'style'])          // security round 108: an allow-list; nothing that animates, no marker, pattern, mask or image
const ATTRIBUTES = 256, USE_BUDGET = 10_000, STOPS = 256, OPACITY_DEPTH = 8
const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'fill-rule', 'fill-opacity', 'stroke-opacity', 'opacity', 'stop-color', 'stop-opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor']
const ATTRS_ALLOWED = new Set(['id', 'class', 'd', 'points', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'viewBox', 'preserveAspectRatio', 'transform', 'offset', 'gradientUnits', 'gradientTransform', 'spreadMethod', 'fx', 'fy', 'dx', 'dy', 'href', 'xlink:href', 'xml:space', 'style', 'xmlns', 'xmlns:xlink', ...PAINT])          // round 113: an allow-list; anything else is left out
const CSS_ALLOWED = new Set([...ATTRS_ALLOWED].filter(n => !/^(id|class|href|xlink:href|xml:space|style|xmlns|xmlns:xlink|viewBox|preserveAspectRatio|gradientUnits|gradientTransform|spreadMethod|points|offset)$/.test(n)))
const SELECTOR = /^[\w\s.#,*>+~-]{0,500}$/          // no pseudo-class, no attribute selector, no function: nothing that costs to match

/** Whether a text is an SVG: an optional XML head and comments, then <svg. Read from the start, without a pattern over the whole text. */
export function isSvg(text) {
    let at = 0; const skip = () => { while (at < text.length && /\s/.test(text[at])) at++ }
    skip(); if (text.startsWith('<?xml ', at)) { const e = text.indexOf('?>', at); if (e < 0 || e - at > 200) return false; at = e + 2 }
    for (let n = 0; n < 20; n++) { skip(); if (!text.startsWith('<!--', at)) break; const e = text.indexOf('-->', at); if (e < 0) return false; at = e + 3 }
    return /^<svg[\s>]/.test(text.slice(at, at + 5))
}
/** Every address in a value: url(...) and the value of an href. */
function addresses(value) {
    const low = value.toLowerCase(), got = []; for (let at = low.indexOf('url('); at >= 0; at = low.indexOf('url(', at + 4)) { const end = value.indexOf(')', at); got.push(end < 0 ? value.slice(at + 4) : value.slice(at + 4, end)) }          // URL( in capitals too
    return got.map(a => a.trim().replace(/^['"]|['"]$/g, '').trim())
}
const allowed = a => /^#[\w.:-]{1,200}$/.test(a)          // only a place inside the file
/** CSS that is refused (round 108): any backslash (an escape can hide a word), any @ rule, image-set, a filter; and a clip-path (round 111). */
const badCss = css => /[\\@]|image-set|filter|clip-path/i.test(css)
/** Declarations kept by the allow-list, written again; a quote that does not close drops its declaration. */
function declarations(text) {
    const kept = []
    for (const one of text.split(';')) {
        const colon = one.indexOf(':'); if (colon < 0) continue
        const name = one.slice(0, colon).trim().toLowerCase(), value = one.slice(colon + 1).trim()
        if (!CSS_ALLOWED.has(name) || !value || (value.split('"').length - 1) % 2 || (value.split("'").length - 1) % 2) continue
        kept.push(`${name}: ${value}`)
    }
    return kept.join('; ')
}
/** A style sheet kept by the allow-list: rules whose selector is plain, with their kept declarations; null when it does not read (a brace too many). */
function sheet(css) {
    css = css.replace(/\/\*[^]*?\*\//g, ' '); const parts = css.split('}'), rules = []
    if (parts.at(-1).trim()) return null
    for (const part of parts.slice(0, -1)) {
        const [selector, body, more] = part.split('{'); if (body === undefined || more !== undefined) return null
        if (!SELECTOR.test(selector) || !selector.trim()) continue
        const kept = declarations(body); if (kept) rules.push(`${selector.trim()} { ${kept} }`)
    }
    return rules.join('\n')
}
const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }
/** Text with its five entities and numbers made characters; null for any other entity (there is no DTD to name one). */
function decoded(t) {
    let out = '', at = 0
    for (let amp = t.indexOf('&'); amp >= 0; amp = t.indexOf('&', at)) {
        const semi = t.indexOf(';', amp); if (semi < 0 || semi - amp > 10) return null
        const name = t.slice(amp + 1, semi), code = /^#x[0-9a-f]{1,6}$/i.test(name) ? parseInt(name.slice(2), 16) : /^#[0-9]{1,7}$/.test(name) ? +name.slice(1) : null
        const c = code !== null ? (code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : null) : ENTITIES[name]; if (c == null) return null
        out += t.slice(at, amp) + c; at = semi + 1
    }
    return out + t.slice(at)
}
/** Our own small reader of XML, walked once: elements, attributes, text and comments. Anything else is refused: DOCTYPE, ENTITY, CDATA, a processing
 *  instruction (the XML head at the very start is not one), a prefixed element, an unknown entity, a tag that does not close. No DOMParser: what is
 *  drawn is exactly the tree read here, written out again. Gives { root } or { why }. */
export function read(text) {
    if (text.length > MOST) return { why: 'over 1 MB' }
    let at = 0, count = 0; const NAME = /^[A-Za-z_][\w.-]*(?::[A-Za-z_][\w.-]*)?/, stack = [], top = { children: [] }
    const ws = () => { while (at < text.length && ' \t\r\n'.includes(text[at])) at++ }
    ws(); if (text.startsWith('<?xml ', at)) { const e = text.indexOf('?>', at); if (e < 0 || e - at > 200) return { why: 'a processing instruction' }; at = e + 2 }
    for (;;) {
        const lt = text.indexOf('<', at), here = stack.at(-1) ?? top
        const words = text.slice(at, lt < 0 ? text.length : lt)
        if (words.trim()) { if (!stack.length) return { why: 'it does not read as an SVG' }; const d = decoded(words); if (d === null) return { why: 'a DOCTYPE or an ENTITY' }; here.children.push(d) }
        if (lt < 0) break
        at = lt
        if (text.startsWith('<!--', at)) { const e = text.indexOf('-->', at + 4); if (e < 0) return { why: 'it does not read as an SVG' }; at = e + 3; continue }
        if (text.startsWith('<!', at)) return { why: /^<!(DOCTYPE|ENTITY)/i.test(text.slice(at, at + 9)) ? 'a DOCTYPE or an ENTITY' : 'it does not read as an SVG' }
        if (text.startsWith('<?', at)) return { why: 'a processing instruction' }
        if (text.startsWith('</', at)) {
            const m = NAME.exec(text.slice(at + 2, at + 202)), close = m && text.indexOf('>', at); if (!m || stack.at(-1)?.name !== m[0] || text.slice(at + 2 + m[0].length, close).trim()) return { why: 'it does not read as an SVG' }
            stack.pop(); at = close + 1; if (!stack.length) { if (text.slice(at).replace(/<!-{2}[^]*?-->/g, '').trim()) return { why: 'it does not read as an SVG' }; break } continue
        }
        const m = NAME.exec(text.slice(at + 1, at + 201)); if (!m) return { why: 'it does not read as an SVG' }
        if (++count > ELEMENTS) return { why: 'over 10,000 elements' }
        if (stack.length + 1 > DEPTH) return { why: 'nesting over 64' }
        const el = { name: m[0], attrs: [], children: [] }, seen = new Set(); at += 1 + m[0].length
        for (;;) {
            ws(); if (text[at] === '>' || text.startsWith('/>', at)) break
            const a = NAME.exec(text.slice(at, at + 200)); if (!a) return { why: 'it does not read as an SVG' }; at += a[0].length; ws()
            if (text[at] !== '=') return { why: 'it does not read as an SVG' }; at++; ws(); const q = text[at]; if (q !== '"' && q !== "'") return { why: 'it does not read as an SVG' }
            const end = text.indexOf(q, at + 1); if (end < 0) return { why: 'it does not read as an SVG' }; const raw = text.slice(at + 1, end)
            if (raw.length > ATTRIBUTE) return { why: 'an attribute over 64 KB' }; if (raw.includes('<')) return { why: 'it does not read as an SVG' }
            const v = decoded(raw); if (v === null) return { why: 'a DOCTYPE or an ENTITY' }; if (seen.has(a[0])) return { why: 'it does not read as an SVG' }
            if (el.attrs.length >= ATTRIBUTES) return { why: 'over 256 attributes on an element' }
            seen.add(a[0]); el.attrs.push([a[0], v]); at = end + 1
        }
        if (el.name.includes(':')) return { why: `an element ${el.name}` }
        if (!stack.length && top.children.some(c => typeof c !== 'string')) return { why: 'it does not read as an SVG' }
        here.children.push(el)
        if (text.startsWith('/>', at)) { at += 2; if (!stack.length) break } else { at++; stack.push(el) }
    }
    if (stack.length) return { why: 'it does not read as an SVG' }
    const root = top.children.find(c => typeof c !== 'string')
    if (!root || root.name !== 'svg' || root.attrs.find(([n]) => n === 'xmlns')?.[1] !== SVG) return { why: 'it does not read as an SVG' }
    return { root }
}
/** The checked tree, or why not: read() and then the rules on what it holds. */
export function checked(text) {
    const r = read(text); if (!r.root) return r
    const ids = new Map(), all = [], walk = [r.root], sheets = []
    while (walk.length) {
        const el = walk.pop(); all.push(el); const name = el.name.toLowerCase()
        if (!ELEMENTS_ALLOWED.has(el.name)) return { why: `an element ${el.name}` }
        for (const [n0, v] of el.attrs) {
            const n = n0.toLowerCase(), local = n.split(':').pop()
            if (n.includes(':') && !/^(xlink|xml|xmlns):/.test(n)) return { why: `an attribute ${n0}` }
            if (n.startsWith('xmlns') && n !== 'xmlns' && n !== 'xmlns:xlink') return { why: `an attribute ${n0}` }
            if ((n === 'xmlns' && v !== SVG) || (n === 'xmlns:xlink' && v !== XLINK)) return { why: `an attribute ${n0}` }
            if (local.startsWith('on')) return { why: `an attribute ${n0}` }
            if (local === 'filter') return { why: 'a filter' }
            if (local === 'clip-path') return { why: 'a clip-path' }
            if (local === 'style' && badCss(v)) return { why: 'a style that is refused' }
            if (local === 'id') ids.set(v, el)
            for (const x of (local === 'href' ? [v.trim(), ...addresses(v)] : addresses(v))) if (!allowed(x)) return { why: 'an address that is not inside the file' }
        }
        if (name === 'style') {
            const css = el.children.filter(c => typeof c === 'string').join(''); if (badCss(css) || addresses(css).some(x => !allowed(x))) return { why: 'a style that is refused' }
            const kept = sheet(css); if (kept === null) return { why: 'a style that is refused' }; el.children = [kept]; sheets.push(kept)
        }
        el.attrs = el.attrs.filter(([n]) => ATTRS_ALLOWED.has(n)).map(([n, v]) => [n, n === 'style' ? declarations(v) : v])          // round 113: what is not on the list is left out
        for (const c of el.children) if (typeof c !== 'string') walk.push(c)
    }
    const holds = (outer, inner) => { const w = [outer]; while (w.length) { const e = w.pop(); if (e === inner) return true; for (const c of e.children) if (typeof c !== 'string') w.push(c) } return false }
    const hasUse = e => e.name === 'use' || e.children.some(c => typeof c !== 'string' && hasUse(c))          // at most 64 deep
    const sizes = new Map(), size = e => { if (!sizes.has(e)) sizes.set(e, 1 + e.children.reduce((n, c) => n + (typeof c === 'string' ? 0 : size(c)), 0)); return sizes.get(e) }          // the elements below one, counted once
    let budget = 0          // the sum over all uses of the size of what they point to (round 108), and of the stops of each gradient used (round 113)
    const stops = (g, seen = new Set()) => { const own = g.children.filter(c => typeof c !== 'string' && c.name === 'stop').length; if (own || seen.has(g) || seen.size > 64) return own; seen.add(g); const from = ids.get((g.attrs.find(([n]) => n.split(':').pop() === 'href')?.[1] ?? '').trim().slice(1)); return from && /Gradient$/.test(from.name) ? stops(from, seen) : 0 }          // its own stops, or those it inherits
    for (const el of all) for (const [n, v] of el.attrs) for (const x of (n.split(':').pop() === 'href' ? [v.trim()] : addresses(v))) {
        if (!x.startsWith('#')) continue
        const target = ids.get(x.slice(1)); if (!target) continue
        if (target === el || holds(target, el)) return { why: 'a reference to itself' }
        if (el.name === 'use') { if (hasUse(target)) return { why: 'a use that holds a use' }; if ((budget += size(target)) > USE_BUDGET) return { why: 'the uses draw over 10,000 elements' } }
        if (/Gradient$/.test(target.name) && el !== target && !/Gradient$/.test(el.name)) { const n = stops(target); if (n > STOPS) return { why: 'over 256 stops in a gradient' }; if ((budget += n) > USE_BUDGET) return { why: 'the uses draw over 10,000 elements' } }
    }
    for (const x of sheets.flatMap(addresses)) {          // a gradient named in <style> may be used by every element: counted so
        const target = ids.get(x.slice(1)); if (!target || !/Gradient$/.test(target.name)) continue
        const n = stops(target); if (n > STOPS) return { why: 'over 256 stops in a gradient' }; if ((budget += n * all.length) > USE_BUDGET) return { why: 'the uses draw over 10,000 elements' }
    }
    for (const g of all) if (/Gradient$/.test(g.name) && stops(g) > STOPS) return { why: 'over 256 stops in a gradient' }
    // opacity nested: each element with an opacity is a layer of its own; through a use, its target is drawn inside it. Opacity in <style> counts on every element.
    const everyOne = sheets.some(t => /(^|[\s;{])opacity\s*:/i.test(t)), has = e => everyOne || e.attrs.some(([n, v]) => n === 'opacity' || n === 'style' && /(^|;)\s*opacity\s*:/.test(v))
    const deep = (e, d) => { d += has(e) ? 1 : 0; if (d > OPACITY_DEPTH) return true; const kids = e.children.filter(c => typeof c !== 'string'); if (e.name === 'use') { const t = ids.get((e.attrs.find(([n]) => n.split(':').pop() === 'href')?.[1] ?? '').trim().slice(1)); if (t) kids.push(t) } return kids.some(c => deep(c, d)) }
    if (deep(r.root, 0)) return { why: 'opacity nested over 8 deep' }
    return { root: r.root, shapes: all.length + budget }
}
const esc = (t, q) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(q ? /"/g : /$^/, '&quot;')
/** The checked tree written out again: only what was read and checked. */
const written = el => `<${el.name}${el.attrs.map(([n, v]) => ` ${n}="${esc(v, true)}"`).join('')}>${el.children.map(c => typeof c === 'string' ? esc(c) : written(c)).join('')}</${el.name}>`
/** The size to draw at: from width and height, or the viewBox; at most SIDE on the longer side, at most 1:RATIO, and at most WORK dots for all its shapes together. Null for nonsense. */
export function sizeOf(root, shapes = 1) {
    const attr = n => root.attrs.find(([k]) => k === n)?.[1], num = v => { const m = /^\s*([0-9]*\.?[0-9]+(?:e[+-]?\d+)?)\s*(px)?\s*$/i.exec(v ?? ''); return m ? +m[1] : null }
    const vb = attr('viewBox'), box = (vb ?? '').trim().split(/[\s,]+/).map(Number)
    let w = num(attr('width')), t = num(attr('height'))
    if (attr('width') !== undefined && w === null || attr('height') !== undefined && t === null) return null
    if (vb !== undefined) { if (box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0) return null; if (w === null && t === null) [w, t] = [box[2], box[3]]; else if (w === null) w = t * box[2] / box[3]; else if (t === null) t = w * box[3] / box[2] }
    if (w === null || t === null || !(w > 0 && t > 0) || w > 1e6 || t > 1e6 || Math.max(w, t) / Math.min(w, t) > RATIO) return null
    const k = Math.min(1, SIDE / Math.max(w, t), Math.sqrt(WORK / (shapes * w * t))); return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(t * k)) }
}

export async function page(text) {
    if (!isSvg(text)) return null
    const c = checked(text); if (!c.root) return null
    const size = sizeOf(c.root, c.shapes); if (!size) return null
    c.root.attrs = [...c.root.attrs.filter(([n]) => n !== 'width' && n !== 'height'), ['width', String(size.width)], ['height', String(size.height)]]
    const blob = new Blob([written(c.root)], { type: 'image/svg+xml' }), url = URL.createObjectURL(blob), img = new Image()          // never put on the page
    const drawn = await new Promise(ok => {
        const done = good => { clearTimeout(slow); URL.revokeObjectURL(url); img.onload = img.onerror = null; ok(good) }, slow = setTimeout(() => done(false), WAIT)          // the address lives only while it loads
        img.onload = () => done(true); img.onerror = () => done(false); img.src = url
    })
    if (!drawn) return null
    const canvas = h('canvas', { width: size.width, height: size.height, class: 'file-picture svg-drawing', role: 'img', 'aria-label': 'The drawing in the file' })
    canvas.getContext('2d').drawImage(img, 0, 0, size.width, size.height); img.removeAttribute('src')
    const asText = h('pre', { id: 'file-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': 'The text in the file', hidden: true }, text.slice(0, 20_000).replace(/[\ud800-\udbff]$/, ''))
    const swap = h('button', { type: 'button', class: 'btn secondary', id: 'svg-as-text' }, 'See it as text'), wrap = h('div', { class: 'svg-wrap', id: 'file-svg' }, canvas)
    swap.addEventListener('click', () => { const t = asText.hidden; asText.hidden = !t; wrap.hidden = t; swap.textContent = t ? 'See it as a drawing' : 'See it as text' })
    if (!document.getElementById('markdown-css')) document.head.append(h('link', { rel: 'stylesheet', href: new URL('markdown.css', import.meta.url).href, id: 'markdown-css' }))          // the same room around it as a table has
    const frame = h('div', { class: 'md-frame', id: 'file-svg-frame' }, h('p', { class: 'muted md-from' }, 'A drawing that the sender made, not Send. Links in it do not work here.'), h('p', { class: 'row-actions' }, swap), wrap, asText)
    return Object.assign(frame, { kind: 'SVG drawing', type: 'image/svg+xml', close() {} })
}

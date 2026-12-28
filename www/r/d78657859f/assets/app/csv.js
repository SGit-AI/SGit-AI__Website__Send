/* app/csv.js, with its comments: website/assets/app/csv.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'

export const MOST = 1024 * 1024
const ROWS = 500, COLS = 50, CELL = 10_000, SHOWN = 20_000
const TURNS = /[\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/g          // the marks that turn text round never stand in what is shown

export function separatorOf(text) {
    const lines = [], counts = { ',': [], ';': [], '\t': [] }; let line = { ',': 0, ';': 0, '\t': 0 }, quoted = false
    for (let i = 0; i < text.length && lines.length < 10 && i < 65536; i++) {
        const c = text[i]
        if (c === '"') quoted = !quoted
        else if (!quoted && c in line) line[c]++
        else if (!quoted && c === '\n') { lines.push(line); line = { ',': 0, ';': 0, '\t': 0 } }
    }
    if (lines.length < 10) lines.push(line)
    for (const l of lines) for (const k in counts) counts[k].push(l[k])
    const score = k => { const n = counts[k]; return n[0] > 0 && n.every(x => x === n[0] || x === 0) ? n[0] * 2 + n.filter(x => x === n[0]).length : n[0] }
    return [',', ';', '\t'].reduce((best, k) => score(k) > score(best) ? k : best, ',')
}
export function rowsOf(text, sep) {
    const rows = []; let row = [], cell = '', quoted = false, more = 0, wide = false, formulas = false, i = 0
    const endCell = () => { formulas ||= formulaLike(cell); if (row.length < COLS) row.push(cell.length > CELL ? `${cell.slice(0, CELL).replace(/[\ud800-\udbff]$/, '')}…` : cell); else wide = true; cell = '' }          // a cut never splits a pair of UTF-16 units
    const endRow = () => { endCell(); if (rows.length <= ROWS) rows.push(row); else more++; row = [] }
    for (; i < text.length; i++) {
        const c = text[i]
        if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += c }
        else if (c === '"' && cell === '') quoted = true
        else if (c === sep) endCell()
        else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; endRow() }
        else cell += c
    }
    if (cell !== '' || row.length) endRow()
    return { rows, more, wide, formulas }
}
const isNumber = s => s.length <= 40 && /^[-+]?[\d.,\s]*\d%?$/.test(s.trim())
export const formulaLike = s => { const t = s.trimStart(), c = t[0]; return c === '=' || c === '@' || ((c === '+' || c === '-') && !(t.length <= 40 && /^[-+][\d.,\s()-]*\d%?$/.test(t.trimEnd()))) }

export async function page(text) {
    if (text.length > MOST) return null
    const sep = separatorOf(text), end = sep === '\t' ? 'tsv' : 'csv', { rows, more, wide, formulas } = rowsOf(text.replace(TURNS, ''), sep); if (!rows.length) return null
    const [head, ...body] = rows, cols = Math.max(...rows.map(r => r.length)), shown = body, left = more
    const numeric = Array.from({ length: cols }, (_, k) => shown.length > 0 && shown.every(r => !r[k] || isNumber(r[k])) && shown.some(r => r[k]))
    const cellOf = (tag, v, k, more) => { const c = h(tag, more ?? {}, v ?? ''); if (numeric[k]) c.classList.add('md-right'); return c }
    const table = h('table', { class: 'md-table csv-table' },
        h('thead', {}, h('tr', {}, Array.from({ length: cols }, (_, k) => cellOf('th', head[k], k, { scope: 'col' })))),
        h('tbody', {}, shown.map(r => h('tr', {}, Array.from({ length: cols }, (_, k) => cellOf('td', r[k], k))))))
    const wrap = h('div', { class: 'md-table-wrap', id: 'file-table', tabindex: '0', role: 'region', 'aria-label': 'The table in the file' }, table)
    const asText = h('pre', { id: 'file-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': 'The text in the file', hidden: true }, text.replace(TURNS, '').slice(0, SHOWN).replace(/[\ud800-\udbff]$/, ''))
    const swap = h('button', { type: 'button', class: 'btn secondary', id: 'table-as-text' }, 'See it as text')
    swap.addEventListener('click', () => { const t = asText.hidden; asText.hidden = !t; wrap.hidden = t; swap.textContent = t ? 'See it as a table' : 'See it as text' })
    const warns = formulas && h('p', { class: 'muted', id: 'table-formulas' }, 'Some cells begin with = or a sign like it. A spreadsheet app may run them as formulas: open the file there only if you trust the sender.')          // security, rounds 99 and 101
    const goesOn = (left > 0 || wide) && h('p', { class: 'muted', id: 'table-more' }, `The table goes on${left > 0 ? `: ${left.toLocaleString('en-GB')} more ${left === 1 ? 'row' : 'rows'}` : ''}${wide ? `${left > 0 ? ', and' : ':'} more than ${COLS} columns` : ''}. Save the file to see all of it.`)
    if (!document.getElementById('markdown-css')) document.head.append(h('link', { rel: 'stylesheet', href: new URL('markdown.css', import.meta.url).href, id: 'markdown-css' }))
    const frame = h('div', { class: 'md-frame', id: 'file-table-frame' }, h('p', { class: 'muted md-from' }, 'The sender wrote this table, not Send. Nothing in it is worked out.'), h('p', { class: 'row-actions' }, swap), wrap, asText, goesOn, warns)
    return Object.assign(frame, { kind: `${end === 'tsv' ? 'TSV' : 'CSV'} table, ${shown.length.toLocaleString('en-GB')}${left > 0 ? '+' : ''} ${shown.length === 1 ? 'row' : 'rows'}`, type: end === 'tsv' ? 'text/tab-separated-values' : 'text/csv', close() {} })
}

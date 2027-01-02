/* app/admin-parts.js, with its comments: website/assets/app/admin-parts.js of github.com/SGit-AI/SGit-AI__Website__Send */
export const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== false) k in n ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(Boolean)); return n }

export const words = most => x => typeof x === 'string' && x.length <= most && !/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(x), list = (f, most) => x => Array.isArray(x) && x.length <= most && x.every(f)
export const has = form => x => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.entries(form).every(([k, f]) => f(Object.hasOwn(x, k) ? x[k] : undefined)), count = x => Number.isInteger(x) && x >= 0
export const time = x => typeof x === 'string' && /^20\d\d-\d\d-\d\dT\d\d:\d\d(:\d\d)?Z$/.test(x) && !isNaN(new Date(x))
export async function read(address, form, most) {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 20000)
    try {
        const r = await fetch(address, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: stop.signal }); if (!r.ok) throw new Error('status ' + r.status)
        const parts = [], from = r.body.getReader(); let size = 0
        for (let p; !(p = await from.read()).done;) { size += p.value.length; if (size > most) { stop.abort(); throw new Error('too large') } parts.push(p.value) }
        const bytes = new Uint8Array(size); let at = 0; for (const p of parts) { bytes.set(p, at); at += p.length }
        const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); if (!form(data)) throw new Error('another form of the file')
        return { data, at: r.headers.get('last-modified') }
    } finally { clearTimeout(late) }
}

export const clock = d => d.toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'
export function ago(d) {
    const m = Math.max(0, Math.round((Date.now() - d) / 60000)), h = Math.round(m / 60)
    return el('time', { dateTime: d.toISOString(), title: clock(d) }, m < 2 ? 'just now' : m < 90 ? `${m} minutes ago` : h < 36 ? `${h} hours ago` : `${Math.round(h / 24)} days ago`)
}
export function asOf(d) { const known = !isNaN(d), old = known && Date.now() - d > 86400000; return el('span', { className: old || !known ? 'a-old' : '' }, !known ? 'It does not say from when it is' : `${old ? 'It can be old: as' : 'As'} of ${clock(d)}`) }
export const choice = (label, of, now, press) => el('div', { className: 'a-choice', role: 'group', 'aria-label': label }, of.map(([k, title, n]) => el('button', { type: 'button', 'aria-pressed': String(k === now), onclick: e => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); press(k) } }, `${title} ${n}`)))
const parts = new Map()
export function beside(part, n, some = 0) {
    parts.set(part, { n: n ?? some, open: n === null }); const all = [...parts.values()], sum = all.reduce((s, p) => s + p.n, 0), at = document.querySelector('#waits-n')
    if (at) { at.textContent = sum + (all.some(p => p.open) ? '+' : ''); at.hidden = !sum }
}
export const lost = (again, ...more) => el('div', { className: 'a-lost', role: 'alert' }, el('p', { className: 'a-bad' }, `This did not load. Last try: ${clock(new Date())}`), el('p', {}, el('button', { type: 'button', className: 'btn', onclick: again }, 'Try again'), ' ', more))

/* admin-parts.js: what the pages of Admin share that show a list and one of it: Issues (Issues__Send #515) and Activity (#1052). The form is by cl-1.send.design, the way to read by cl-1.security.semgrep.
 *
 * The files that they read are public and not signed. So what comes from one is text and never markup, a file has the form that the page says or is refused whole, and an address is made here and never taken from a file. */
export const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== false) k in n ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(Boolean)); return n }

// The form of a file. Words: no control characters but a new line and a tab, and none that turn the direction of the text
export const words = most => x => typeof x === 'string' && x.length <= most && !/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(x), list = (f, most) => x => Array.isArray(x) && x.length <= most && x.every(f)
export const has = form => x => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.entries(form).every(([k, f]) => f(Object.hasOwn(x, k) ? x[k] : undefined)), count = x => Number.isInteger(x) && x >= 0
export const time = x => typeof x === 'string' && /^20\d\d-\d\d-\d\dT\d\d:\d\d(:\d\d)?Z$/.test(x) && !isNaN(new Date(x))
/** A file, no more than `most` bytes of it, before anything reads what it says. */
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
/** How long ago, in words, with the exact time on it. */
export function ago(d) {
    const m = Math.max(0, Math.round((Date.now() - d) / 60000)), h = Math.round(m / 60)
    return el('time', { dateTime: d.toISOString(), title: clock(d) }, m < 2 ? 'just now' : m < 90 ? `${m} minutes ago` : h < 36 ? `${h} hours ago` : `${Math.round(h / 24)} days ago`)
}
/** From when a file is: "As of ...", and in the colour of a warning when it is older than a day or does not say it. */
export function asOf(d) { const known = !isNaN(d), old = known && Date.now() - d > 86400000; return el('span', { className: old || !known ? 'a-old' : '' }, !known ? 'It does not say from when it is' : `${old ? 'It can be old: as' : 'As'} of ${clock(d)}`) }
/** A row of buttons with their numbers, one of them pressed. of: [name, title, number] */
export const choice = (label, of, now, press) => el('div', { className: 'a-choice', role: 'group', 'aria-label': label }, of.map(([k, title, n]) => el('button', { type: 'button', 'aria-pressed': String(k === now), onclick: e => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); press(k) } }, `${title} ${n}`)))
/** The number beside "Waits for you" on the first page of Admin: everything that stands under it, from the two files that fill it (needs.js, admin.js). n: how many, or null for a part that did not come or not whole: then a "+" says that there can be more. */
const parts = new Map()
export function beside(part, n, some = 0) {
    parts.set(part, { n: n ?? some, open: n === null }); const all = [...parts.values()], sum = all.reduce((s, p) => s + p.n, 0), at = document.querySelector('#waits-n')
    if (at) { at.textContent = sum + (all.some(p => p.open) ? '+' : ''); at.hidden = !sum }
}
/** What stands on the page when a file did not come. */
export const lost = (again, ...more) => el('div', { className: 'a-lost', role: 'alert' }, el('p', { className: 'a-bad' }, `This did not load. Last try: ${clock(new Date())}`), el('p', {}, el('button', { type: 'button', className: 'btn', onclick: again }, 'Try again'), ' ', more))

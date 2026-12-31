/* news.mjs: what changed in Send, for a model that is asked about it (Issues__Send #1051, by cl-1.send.dev-ops). The notes are the public ones of /versions/, in English; the build hands over the newest (ask_texts in tools/sitekit.py). */
export const MOST = 5
const parts = v => v.replace(/^v/, '').split('.').map(Number), after = (a, b) => { const [x, y] = [parts(a), parts(b)]; for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
/** asked: "v0.2.70", "0.2.70" or "2026-12-30": what came after that version, or on that day and after it. "yesterday" and "today" too. Any other words: the versions that have all of them. When nothing fits, the newest, and how to ask. At most MOST; `more` says how many are left out. */
export function news(all, asked, today) {
    const before = n => new Date(Date.parse(today) - n * 86400000).toISOString().slice(0, 10), said = asked.trim().toLowerCase(), q = /^(?:since )?(?:today|hoje)$/.test(said) ? before(0) : /^(?:since |desde )?(?:yesterday|ontem)$/.test(said) ? before(1) : said, version = /^v?\d+\.\d+(?:\.\d+)?$/.test(q), day = /^\d{4}-\d\d-\d\d$/.test(q), words = q.split(/\s+/), has = v => { const t = `${v.version} ${v.title} ${v.notes}`.toLowerCase(); return words.every(w => t.includes(w)) }
    const fit = all.filter(v => version ? after(v.version, q) : day ? v.date >= q : has(v)), list = fit.length || version ? fit : all
    return { today, ...!fit.length && !version && { none: 'Nothing had these words, so here are the newest.' }, ask: 'since can be a version (v0.2.70), a day (2026-12-30), or a word to look for (Drive).', newest: all[0].version, fits: fit.length > 0, versions: list.slice(0, fit.length ? MOST : 3), more: Math.max(0, list.length - (fit.length ? MOST : 3)) }
}

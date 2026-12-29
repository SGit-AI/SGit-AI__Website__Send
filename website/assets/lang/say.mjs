/* say.mjs: puts the words of a page into another language (Issues__Send #554). It looks at what the page shows, also later, and changes the sentences that a list knows. The code of the pages
 * stays as it is, and knows nothing of it. A sentence that the list does not have stays in English: tests/test_lang.mjs says which.
 *
 * What a sender wrote is never touched: THEIRS. Only texts and four attributes are changed, and never as HTML, so a list can put no element into a page. The fifth, href, is changed only
 * from a path of ours to the same page in this language (ours()), never from what a list says (Issues__Send #291). */
const THEIRS = '#read-text, #secret-text, #words, #phrase, #pasted, #manual, #secret, #message, #block, #say-words, #ended-on, textarea, pre, code, script, style, [translate=no], #file-text, #file-markdown, #file-table table, #got strong, #zip-files strong, #zip-name, .zip-words, .zip-card-name, .zip-card-place, .zip-tile'
const NAMES = ['aria-label', 'placeholder', 'title', 'alt'], tidy = s => s.replace(/\s+/g, ' ').trim()

/** words: { 'English sentence': 'the other one' }. {} stands for what changes, for example a name or a number: 'Saved as {}.' A part of it can be a sentence of the list itself, but not where the
 * other language has {!}: a name that the sender gave. part: what else to do with a part, for example with a date. links: { whole, pages } of website/lang/pages.json, for the links of ours that the code makes (ours()). */
export function say(code, words, part = x => x, links = {}) {
    const exact = new Map(), patterns = []
    for (const [en, to] of Object.entries(words)) if (en.includes('{}')) patterns.push([new RegExp('^' + en.split('{}').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), to, en.length, (en.match(/[A-Za-z]{2,}/g) ?? []).length < 2]); else exact.set(en, to)
    /* loose: '{} of {}' is for '3 of 17', and not for half a sentence that happens to have an "of" in it */
    patterns.sort((a, b) => b[2] - a[2])                   // the longest first: it says the most
    const done = new Set(exact.values()), most = Math.max(...Object.keys(words).map(x => x.length)) + 300          // no sentence of ours is longer, with a long name in it. A text from a stranger could keep the patterns busy for minutes (security, round 181)
    function turn(text, deep = 0) {
        if (text.length > 4 * most) return null; const t = tidy(text); if (!t || t.length > most || done.has(t)) return null
        if (exact.has(t)) return exact.get(t)
        for (const [form, to, , loose] of patterns) { const m = form.exec(t); if (m && !(loose && m.slice(1).some(x => x.split(' ').length > 4 && !exact.has(x)))) { let n = 0; return to.replace(/\{([\d!]?)\}/g, (_, i) => { const it = m[i > 0 ? Number(i) : ++n]; return i === '!' ? it : deep < 2 && turn(it, deep + 1) || part(it) }) } }
        return null
    }
    /** While a secret is hidden, "Hidden" stands in its place, and that word is ours. The button beside it says which of the two it is. */
    const hidden = el => /^(read|secret)-text$/.test(el.id) && el.textContent === 'Hidden' && ['Show', 'Show the secret', turn('Show'), turn('Show the secret')].includes(document.querySelector('#hide, #reveal')?.textContent)
    const size = el => /^(zip-card-size|muted)$/.test(el.className) && !!el.closest('.zip-tile')
    const theirs = el => !!el.closest(THEIRS) && !hidden(el) && !size(el)
    function put(node) { if (!node.parentElement || theirs(node.parentElement)) return; const now = turn(node.data); if (now === null) return;          // whose it is comes first: what a sender wrote is not even looked at
        const next = /^\s*/.exec(node.data)[0] + now + /\s*$/.exec(node.data)[0]; if (next !== node.data) node.data = next }
    function name(el, a) { const v = el.getAttribute(a), now = v && turn(v); if (now && now !== v && !(theirs(el) && (a === 'title' || el.matches('.zip-tile')))) el.setAttribute(a, now) }
    function walk(n) {
        if (n.nodeType === 3) return put(n)
        if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return
        for (const a of NAMES) if (n.hasAttribute(a)) name(n, a)
        if (n.tagName === 'A') link(n)
        for (const c of n.childNodes) walk(c)
    }
    const short = code.slice(0, 2), page = ours(short, location.pathname.startsWith(`/${short}/`) ? links : { whole: links.whole })          // a page that changes by itself got its language from the address or the browser, which the next one reads too; /secret/ and its doors stay as they are
    /** A link of ours that the code made, or that a page in English has, goes to the page in this language: what tools/lang.py does to the links in the HTML of a page. Never one of a sender, or one to another language. */
    function link(a) { const v = a.getAttribute('href'), now = v && page(v); if (now && now !== v && !theirs(a) && !a.matches('[hreflang], [data-lang], [data-other]')) a.setAttribute('href', now) }
    document.documentElement.lang = code; document.title = turn(document.title) ?? document.title; walk(document.body)
    new MutationObserver(list => { for (const m of list) if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') put(m.target); else if (m.attributeName === 'href') link(m.target); else name(m.target, m.attributeName) })
        .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...NAMES, 'href'] })
    for (const a of document.querySelectorAll(`[data-lang][lang="${short}"]`)) { a.textContent = 'English'; a.lang = 'en'; a.href = '?lang=en' }
    for (const a of document.querySelectorAll('.sg-lang a')) if (a.lang === short) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current')          // the bar, on a page with one address for every language
    globalThis.sgWords = turn; globalThis.sgPage = page; document.dispatchEvent(new Event('sg-words'))          // for a line that is ready to send to a friend: forFriend() of ui.js
    return turn
}

/** '/keys/' as a page in this language has it: '/pt/keys/' for a page with an address of its own in it, '/open/?lang=pt' for one that changes by itself, and as it is for any other.
 * The same rule as link() in tools/lang.py. Only a path of ours, with one / at its start. */
export function ours(short, { whole = [], pages = [] } = {}) {
    if (!/^[a-z]{2}$/.test(short)) return href => href          // it stands at the start of an address, so it is two letters or nothing (security, 29 December 2026)
    return href => {
        const m = /^(\/(?!\/)[^?#]*)(\?[^#]*)?(#.*)?$/.exec(href); if (!m) return href
        const [, path, query = '', hash = ''] = m
        if (whole.includes(path)) return `/${short}${path}${query}${hash}`
        if (pages.includes(path) && !/[?&]lang=/.test(query)) return `${path}${query ? query + '&' : '?'}lang=${short}${hash}`
        return href
    }
}

/** A date inside a sentence: 'Saturday 2 January 2027, 19:30' is 'sábado, 2 de janeiro de 2027, 19:30'. s: the settings of a language, website/lang/<language>/settings.json. */
export function dates({ days, months, date }) {
    const form = new RegExp(`(?:(${Object.keys(days).join('|')}) )?\\b(\\d{1,2}) (${Object.keys(months).join('|')})\\b(?: (\\d{4}))?(?: at (?=\\d))?`, 'g')
    return s => s.replace(form, (all, d, n, m, y) => `${d ? date.day.replace('{}', () => days[d]) : ''}${date.month.replace('{1}', n).replace('{2}', () => months[m])}${y ? date.year.replace('{}', y) : ''}${/ at $/.test(all) ? date.at : ''}`)
}
/** What each module of tools/lang.py calls: this language, when the page is there. */
export function speak(settings, words, links) { const go = () => say(settings.code, words, dates(settings), links); if (document.body && document.readyState !== 'loading') go(); else addEventListener('DOMContentLoaded', go) }

/* zip-look.js: a zip that somebody sent, as a list on the page (issue 399). It loads only when such a file is there. zip.js reads the list and unpacks
 * one file at a time, after the press and not before. The file is then shown as if it had come alone, by the same lookAt: known by its first
 * bytes, and nothing in it runs. A zip in a zip is only a file with Save. Every file can be seen as a card too, gallery.js (#467): first when half of
 * the files or more are pictures, or when the person chose it on this page. A README.md at the top is offered first, and never opens by itself. */
import { h, bytesLabel, button } from './ui.js'
import { readZip, unpack, MOST_UNPACKED } from './zip.js'
import { notesOf, ends } from './file-look.js'
import { larger, saveRow } from './open-file.js'

const OPEN_ALL = 40                                            // with more files than this, only the first folder is unfolded
const NO_LIST = { damaged: 'damaged', large: 'too large to open here', parts: 'only one part of it' }
const STUCK = {
    encrypted: ['encrypted', 'It is encrypted with a password of its own, and this page does not open that.'],
    method: ['cannot be opened here', 'It is packed in a way that this page does not open.'],
    large: ['too large to open here', `It is larger than ${MOST_UNPACKED / 1024 / 1024} MB, and this page does not unpack more than that.`],
    damaged: ['damaged', 'It is damaged, or the zip does not tell the truth about it. So we do not show it.'],
    browser: ['cannot be opened here', 'Your browser could not open it.'] }
const PICTURE = /^(png|jpe?g|webp|gif)$/, SWIPE = 50             // a file that may be a picture, and how far a finger has to go
const inOrder = new Intl.Collator('en', { numeric: true }).compare
const files = n => `${n.toLocaleString('en-GB')} ${n === 1 ? 'file' : 'files'}`
const plain = s => s.replace(/[\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/g, '')          // the marks that turn text around never stand in what is shown
let chosen = null          // list or gallery, as the person chose it: remembered only while this page is open

/** The same as lookAt gives, for a whole zip: { node, kind, all, close }. all: true, because Save gives everything. */
export async function zipLook(bytes, name, lookAt, { forOne = false } = {}) {          // forOne: its key was sealed for a person, so it may hold their words (#844)
    let zip; try { zip = readZip(bytes) } catch (e) { if (e.name !== 'ZipError') throw e; return { node: null, kind: `ZIP file, ${NO_LIST[e.code] ?? 'damaged'}`, close() {} } }
    const says = h('p', { class: 'progress', id: 'zip-says', role: 'status' }), say = (text, bad) => { says.textContent = text; says.className = `progress${bad ? ' error' : ''}` }
    const W = forOne ? await import('./words.mjs') : null, words = W ? await W.wordsIn(bytes, zip.first) : null, told = words === null ? null : wordsOf(words, W, say)
    const all = zip.files.filter(f => !(told && f.first)).map(f => ({ ...f, folder: f.path.slice(0, -f.name.length - 1) })).sort((a, b) => inOrder(a.folder, b.folder) || inOrder(a.name, b.name))
    const count = all.length + zip.more, kind = count ? `ZIP file with ${files(count)}` : 'ZIP file with nothing in it', pictures = all.filter(f => !f.stuck && PICTURE.test(ends(f.name)))
    if (!count) return told ? { node: h('div', { class: 'zip', id: 'zip' }, told, says), kind: 'Words', all: true, close() {} } : { node: null, kind, all: true, empty: true, close() {} }

    let turn = 0, shown = null, from = null, small = null, at = -1        // turn: a slow file says nothing any more when another one was asked for. from: the button that opened this one. at: which picture, or -1 when it came from the list
    const title = h('h2', { id: 'zip-name', tabindex: '-1' }), stage = h('div', { id: 'zip-stage' }), back = button('Back', leave, 'secondary', { id: 'zip-back' })
    const place = h('span', { id: 'zip-place', role: 'status' }), around = h('span', { class: 'zip-around' }, button('‹', () => step(-1), 'secondary', { id: 'zip-before', 'aria-label': 'Previous file' }), place, button('›', () => step(1), 'secondary', { id: 'zip-next', 'aria-label': 'Next file' }))
    const one = h('div', { id: 'zip-one', hidden: true }, h('p', { class: 'row-actions' }, back, around), title, stage)
    const list = h('div', { id: 'zip-files' }, listOf(all, show), zip.more > 0 && h('p', { class: 'muted' }, `And ${zip.more.toLocaleString('en-GB')} more. Save all to see them.`)), grid = h('div', { id: 'zip-pictures', hidden: true })
    const top = all.some(f => !f.folder) ? '' : all[0].folder.split('/')[0], readme = all.find(f => !f.stuck && f.folder === top && /^readme\.md$/i.test(f.name) && all.every(x => !top || x.path.startsWith(`${top}/`)))          // at the top, or in the one folder that holds everything
    const first = readme && button(`Read this first: ${plain(readme.name)}`, () => show(readme, first), '', { id: 'zip-readme' })
    const other = button('', () => { chosen = grid.hidden; see(chosen) }, 'secondary', { id: 'zip-other' }), both = h('div', { id: 'zip-list' }, count > 1 && h('p', { class: 'muted', id: 'zip-how' }, 'Press a file to see it, or save them all.'), (first || count > 1) && h('p', { class: 'row-actions' }, first, count > 1 && other), grid, list,
        zip.helpers > 0 && h('p', { class: 'muted', id: 'zip-helpers' }, `${files(zip.helpers)} that a program added by itself ${zip.helpers === 1 ? 'is' : 'are'} not shown. Save all has ${zip.helpers === 1 ? 'it' : 'them'}.`))
    const node = h('div', { class: 'zip', id: 'zip' }, told || '', both, one, says), put = () => { shown?.close(); shown = null; stage.replaceChildren() }

    /** For a Markdown file (#467): a picture of this zip by its exact path, and a link to another file of it. Nothing outside the zip. */
    const byPath = path => all.find(f => f.path === path && !f.stuck)
    const nearby = () => ({ picture: async path => { const f = byPath(path); return f ? unpack(bytes, f) : null }, open: path => { const f = byPath(path); if (f) show(f, null) } })
    /** The pictures, or the list. Unpacks nothing by itself: the gallery asks for what is near the screen. */
    async function see(large) {
        if (large && !small) try { const { gallery } = await import('./gallery.js'); small ??= gallery(all, (f, most) => unpack(bytes, f, most), show, f => f.stuck ? STUCK[f.stuck][0] : bytesLabel(f.size)); grid.replaceChildren(small.node) } catch { return say('The gallery did not load. Try again.', true) }
        grid.hidden = !large; list.hidden = large; other.textContent = large ? 'See the list' : 'See the gallery'
    }
    async function show(file, opener) {
        const mine = ++turn, first = one.hidden, slow = setTimeout(() => { if (mine === turn) say(`Opening ${file.name}…`) }, 400)
        let data, look, why
        try { data = await unpack(bytes, file); if (mine === turn) look = await lookAt(data, file.name, { inside: true, path: file.path, ...nearby() }) } catch (e) { why = STUCK[e.name === 'ZipError' ? e.code : 'browser'] }
        clearTimeout(slow)
        if (mine !== turn) return look?.close()
        const lost = !first && stage.contains(document.activeElement)
        put(); shown = look ?? null; from = opener; at = small?.buttons.indexOf(opener) ?? -1; title.textContent = plain(file.path); say('')
        const cards = small?.files.length ?? 0; back.setAttribute('aria-label', at < 0 ? 'Back to the list' : 'Back to the gallery'); around.hidden = at < 0 || cards < 2
        place.replaceChildren(...at < 0 ? [] : [h('span', { class: 'o-hide' }, `${plain(file.name)}, file `), `${at + 1} of ${cards}`])
        const { near, after } = look ? notesOf(look, 'zip-lies') : {}
        let save = null
        stage.append(...(look ? [look.node?.tagName === 'IMG' ? larger(look.node) : look.node, ...near, h('p', { class: 'muted', id: 'zip-kind' }, `${look.kind}, ${bytesLabel(data.length)}`), ...after, save = saveRow({ bytes: data, file: file.name, type: look.type, say, ids: ['zip-save', 'zip-share'] })]
            : [h('p', { class: 'sg-warn', id: 'zip-why' }, `${why[1]} Go back and save all, and open the zip on your device.`)]).filter(Boolean))
        if (save) import('./photo-said.js').then(m => m.under(data, file.name, save)).catch(() => {})          // a photo in the zip that says where it was taken (#450)
        both.hidden = true; one.hidden = false
        if (first && !history.state?.zip) history.pushState({ zip: true }, '')          // so the Back of a phone comes to the list too, and does not leave the page
        if (first || lost) title.focus({ preventScroll: true })
        if (first) one.scrollIntoView({ block: 'nearest' })
    }
    /** The next picture, or the one before. After the last comes the first. A fast second press counts from the one that was asked for, and not from the one that still stands there. */
    let asked = -1, wanted = 0
    function step(by) { const n = small?.files.length ?? 0; if (at < 0 || n < 2) return; wanted = ((turn === asked ? wanted : at) + by + n) % n; show(small.files[wanted], small.buttons[wanted]); asked = turn }
    /** The button, and Escape: the same way as the Back of the browser, so no step is left behind. */
    function leave() { if (one.hidden) return; if (history.state?.zip) history.back(); else goBack() }
    function goBack() { if (one.hidden) return; turn++; put(); say(''); at = -1; one.hidden = true; both.hidden = false; from?.focus() }
    const keys = e => {
        if (one.hidden || !one.isConnected || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !(e.target === document.body || one.contains(e.target))) return
        if (e.key === 'Escape') leave(); else if (/^Arrow(Left|Right)$/.test(e.key) && at >= 0 && !e.target.closest('audio, video, pre, .md-table-wrap')) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1) }
    }
    document.addEventListener('keydown', keys); addEventListener('popstate', goBack)
    let finger = null                                          // one finger, over a picture that is not made larger with two
    stage.addEventListener('touchstart', e => { const t = e.touches; finger = t.length === 1 && at >= 0 && (visualViewport?.scale ?? 1) < 1.05 && e.target.closest('.file-picture') ? [t[0].clientX, t[0].clientY] : null }, { passive: true })
    stage.addEventListener('touchend', e => { if (!finger || stage.querySelector('.file-larger--wide[aria-pressed=true]')) return;     // a larger one is moved with the finger
        const [x, y] = finger, t = e.changedTouches[0], dx = t.clientX - x; finger = null; if (Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(t.clientY - y)) step(dx > 0 ? -1 : 1) })

    await see(chosen ?? (pictures.length > 0 && pictures.length * 2 >= count))
    return { node, kind, all: true, close() { turn++; put(); small?.close(); document.removeEventListener('keydown', keys); removeEventListener('popstate', goBack) } }
}

/** The files as a tree of folders: a folder inside the one that holds it, with the number of files below it (#467, step 3). A folder is folded when
 *  there are many files, all but the first. Below DEEP levels, the rest of a path stands as one folder, so a made-up path cannot make a deep page. */
const DEEP = 6
function listOf(all, show) {
    const node = () => ({ folders: new Map(), files: [], count: 0 }), root = node()
    for (const f of all) {
        let at = root; at.count++; const parts = f.folder ? f.folder.split('/') : [], keys = parts.length > DEEP ? [...parts.slice(0, DEEP), parts.slice(DEEP).join('/')] : parts
        for (const k of keys) { if (!at.folders.has(k)) at.folders.set(k, node()); at = at.folders.get(k); at.count++ }
        at.files.push(f)
    }
    const rows = list => h('ul', { class: 'zip-files' }, list.map(f => { const b = h('button', { type: 'button', onclick: () => show(f, b) }, h('span', { class: 'zip-end', 'aria-hidden': 'true' }, ends(f.name).slice(0, 4) || '?'), h('strong', {}, plain(f.name)), h('span', { class: 'muted' }, f.stuck ? STUCK[f.stuck][0] : bytesLabel(f.size))); return h('li', {}, b) }))
    let first = true
    const draw = at => [at.files.length > 0 && rows(at.files), ...[...at.folders].map(([name, sub]) => { const open = first || all.length <= OPEN_ALL; first = false; return h('details', { open, class: 'zip-folder' }, h('summary', {}, h('strong', {}, plain(name).replaceAll('/', ' / ')), ' ', h('span', { class: 'muted' }, files(sub.count))), ...draw(sub)) })].filter(Boolean)
    if (!document.getElementById('zip-look-css')) document.head.append(h('link', { rel: 'stylesheet', href: new URL('zip-look.css', import.meta.url).href, id: 'zip-look-css' }))
    return draw(root)
}

/** Their words, above the files (#844): plain text, in the direction of its letters, nothing made a link, and signs that hide or turn letters round shown as
 *  signs (words.mjs). They are not listed again among the files, so Save the words is here: nothing of the zip is hidden. */
function wordsOf(words, W, say) {
    const bytes = new TextEncoder().encode(words)
    return h('section', { id: 'zip-words', 'aria-labelledby': 'zip-words-title' },
        h('h2', { id: 'zip-words-title' }, 'Their words'),
        h('div', { class: 'zip-words', id: 'zip-words-text', dir: 'auto', translate: 'no', tabindex: '0', role: 'region', 'aria-labelledby': 'zip-words-title' }, ...W.shown(words, h)),
        h('p', { class: 'muted', id: 'zip-words-who' }, 'The sender wrote these words, not us.'),
        saveRow({ bytes, file: W.MESSAGE, type: 'text/plain', say, label: 'Save the words', ids: ['zip-words-save', 'zip-words-share'] }))
}

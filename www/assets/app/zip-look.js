/* zip-look.js: a zip that somebody sent, as a list on the page (issue 399). It loads only when such a file is there. zip.js reads the list and unpacks
 * one file at a time, after the press and not before. The file is then shown as if it had come alone, by the same lookAt: known by its first
 * bytes, and nothing in it runs. A zip in a zip is only a file with Save. */
import { h, bytesLabel, button } from './ui.js'
import { readZip, unpack, MOST_UNPACKED } from './zip.js'
import { notesOf, ends } from './file-look.js'
import { saveRow } from './open-file.js'

const OPEN_ALL = 40                                            // with more files than this, only the first folder is unfolded
const NO_LIST = { damaged: 'damaged', large: 'too large to open here', parts: 'only one part of it' }
const STUCK = {
    encrypted: ['encrypted', 'It is encrypted with a password of its own, and this page does not open that.'],
    method: ['cannot be opened here', 'It is packed in a way that this page does not open.'],
    large: ['too large to open here', `It is larger than ${MOST_UNPACKED / 1024 / 1024} MB, and this page does not unpack more than that.`],
    damaged: ['damaged', 'It is damaged, or the zip does not tell the truth about it. So we do not show it.'],
    browser: ['cannot be opened here', 'Your browser could not open it.'] }
const files = n => `${n.toLocaleString('en-GB')} ${n === 1 ? 'file' : 'files'}`

/** The same as lookAt gives, for a whole zip: { node, kind, all, close }. all: true, because Save gives everything. */
export function zipLook(bytes, name, lookAt) {
    let zip; try { zip = readZip(bytes) } catch (e) { if (e.name !== 'ZipError') throw e; return { node: null, kind: `ZIP file, ${NO_LIST[e.code] ?? 'damaged'}`, close() {} } }
    const count = zip.files.length + zip.more, kind = count ? `ZIP file with ${files(count)}` : 'ZIP file with nothing in it'
    if (!count) return { node: null, kind, all: true, empty: true, close() {} }

    let turn = 0, shown = null, from = null                    // turn: a slow file says nothing any more when another one was asked for. from: the button that opened this one
    const says = h('p', { class: 'progress', id: 'zip-says', role: 'status' }), say = (text, bad) => { says.textContent = text; says.className = `progress${bad ? ' error' : ''}` }
    const title = h('h2', { id: 'zip-name', tabindex: '-1' }), stage = h('div', { id: 'zip-stage' }), back = button('Back to the list', goBack, 'secondary', { id: 'zip-back' })
    const one = h('div', { id: 'zip-one', hidden: true, onkeydown: e => { if (e.key === 'Escape') goBack() } }, h('p', { class: 'row-actions' }, back), title, stage)
    const list = h('div', { id: 'zip-list' }, listOf(zip.files, show), zip.more > 0 && h('p', { class: 'muted' }, `And ${zip.more.toLocaleString('en-GB')} more. Save all to see them.`))
    const node = h('div', { class: 'zip', id: 'zip' }, list, one, says), put = () => { shown?.close(); shown = null; stage.replaceChildren() }

    async function show(file, opener) {
        const mine = ++turn; from = opener ?? from; say(`Opening ${file.name}…`)
        let data, look, why
        try { data = await unpack(bytes, file); if (mine !== turn) return; look = await lookAt(data, file.name, { inside: true }) } catch (e) { why = STUCK[e.name === 'ZipError' ? e.code : 'browser'] }
        if (mine !== turn) return look?.close()
        put(); shown = look ?? null; title.textContent = file.path; say('')
        const { near, after } = look ? notesOf(look, 'zip-lies') : {}
        stage.append(...(look ? [look.node, ...near, h('p', { class: 'muted', id: 'zip-kind' }, `${look.kind}, ${bytesLabel(data.length)}`), ...after, saveRow({ bytes: data, file: file.name, type: look.type, say, ids: ['zip-save', 'zip-share'] })]
            : [h('p', { class: 'sg-warn', id: 'zip-why' }, `${why[1]} Go back and save all, and open the zip on your device.`)]).filter(Boolean))
        list.hidden = true; one.hidden = false; title.focus({ preventScroll: true }); one.scrollIntoView({ block: 'nearest' })
    }
    function goBack() { turn++; put(); say(''); one.hidden = true; list.hidden = false; from?.focus() }
    return { node, kind, all: true, close() { turn++; put() } }
}

/** The files, below the folder that they are in. A folder is folded when there are many files. */
function listOf(all, show) {
    const folders = new Map(); for (const f of all) { const folder = f.path.slice(0, -f.name.length - 1); folders.has(folder) || folders.set(folder, []); folders.get(folder).push(f) }
    const some = [...folders].sort(([a], [b]) => a === b ? 0 : !a ? -1 : !b ? 1 : a.localeCompare(b, 'en', { numeric: true }))
    const rows = list => h('ul', { class: 'zip-files' }, list.map(f => { const b = h('button', { type: 'button', onclick: () => show(f, b) }, h('span', { class: 'zip-end', 'aria-hidden': 'true' }, ends(f.name).slice(0, 4) || '?'), h('strong', {}, f.name), h('span', { class: 'muted' }, f.stuck ? STUCK[f.stuck][0] : bytesLabel(f.size))); return h('li', {}, b) }))
    return some.map(([folder, list], i) => folder ? h('details', { open: !i || all.length <= OPEN_ALL }, h('summary', {}, h('strong', {}, folder.replaceAll('/', ' / ')), ' ', h('span', { class: 'muted' }, files(list.length))), rows(list)) : rows(list))
}

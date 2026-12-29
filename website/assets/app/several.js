/* several.js: a folder, or several files, on their way into one zip (issue 406). It loads when somebody gives more than one file, and zip.js with it, so no page waits for them.
 *
 *   itemsOf(entries)          what was dropped, from webkitGetAsEntry: [{ path, file }], with everything in the folders, and the paths kept
 *   itemsPicked(files)        what was chosen: files, or a folder whose files say where in it they are
 *   nameOf(items)             the name of the only folder, or "files"
 *   tidy(items)               without what a Mac or Windows leaves in a folder, as writeZip does it
 *   why(items)                why this cannot go in one zip, in words with the number, or ''. It is asked before anything is made
 *   makeZip(items, name, how) one File. how: { progress(done, all), signal }, see zip.js
 *
 * Nothing is sent here, and nothing is read but what the person gave. */
import { writeZip, leftBehind, MOST_FILES, MOST_UNPACKED, MOST_ZIP } from './zip.js'
import { bytesLabel } from './ui.js'

/** A folder gives at most a hundred of its files at a time, so it is asked until there are no more. */
async function inFolder(folder) {
    const reader = folder.createReader(), all = []
    for (let some; (some = await new Promise((ok, no) => reader.readEntries(ok, no))).length;) all.push(...some)
    return all
}
export async function itemsOf(entries) {
    const out = [], todo = [...entries]
    for (let entry; (entry = todo.shift());) {
        if (entry.isDirectory) todo.unshift(...await inFolder(entry)); else out.push({ path: entry.fullPath.replace(/^\/+/, ''), file: await new Promise((ok, no) => entry.file(ok, no)) })
        if (out.length > 3 * MOST_FILES) break                                  // more than anybody can send: why() says so, and nobody waits for the rest
    }
    return out
}
export const itemsPicked = files => files.map(file => ({ path: file.webkitRelativePath || file.name, file }))
export const tidy = items => items.filter(({ path }) => !leftBehind(path))
export function nameOf(items) {
    const tops = new Set(items.map(({ path }) => path.includes('/') ? path.split('/')[0] : '')), [top] = tops
    return tops.size === 1 && top ? top : 'files'
}
const number = n => n.toLocaleString('en-GB'), sum = items => items.reduce((n, { file }) => n + file.size, 0)
export const label = items => `${number(items.length)} ${items.length === 1 ? 'file' : 'files'}, ${bytesLabel(sum(items))}`
export function why(items) {
    const large = items.find(({ file }) => file.size > MOST_UNPACKED)
    return items.length > MOST_FILES ? `These are ${items.length > 3 * MOST_FILES ? 'more than ' : ''}${number(Math.min(items.length, 3 * MOST_FILES))} files. ${number(MOST_FILES)} can go together at most, so send them in parts.`
        : large ? `${large.path} is ${bytesLabel(large.file.size)}. One file can have ${bytesLabel(MOST_UNPACKED)} at most.`
        : sum(items) > MOST_ZIP ? `Together they are ${bytesLabel(sum(items))}. That is too much for one zip, so send them in parts.` : ''
}
/** The hidden data of each photo comes off before it goes into the zip (issue 450, ../secret/photo-data.mjs). item.photo: what came off, for the line beside the zip;
 *  item.uncleaned: a kind that is not cleaned, or a photo that did not read safely: it can hold a place, and goes as it is. The picture itself is not touched. */
export async function cleanPhotos(items, signal) {
    let data = null
    for (const item of items) {
        signal?.throwIfAborted()
        const head = new Uint8Array(await item.file.slice(0, 16).arrayBuffer().catch(() => new ArrayBuffer(0)))
        data ??= await import('../secret/photo-data.mjs'); const kind = data.kindOf(head)
        if (kind === 'zip' ? !/\.zip$/i.test(item.path) : !kind && !/^image\/(?!svg)/.test(item.file.type)) continue          // a zip in a folder is named too: nobody opens it
        if (!data.WHOLE.includes(kind)) { item.uncleaned = kind; continue }          // TIFF, GIF, RAW and movies go as they are, and the line says so
        if (kind === 'heic') { const j = await import('../secret/heic-jpeg.mjs').then(m => m.toJpeg(item.file)).catch(() => ({})); if (j.blob) { const base = item.file.name.replace(/\.(heic|heif|hif)$/i, '') || 'photo', dir = item.path.slice(0, item.path.length - item.file.name.length), taken = new Set(items.filter(i => i !== item).map(i => i.path.toLowerCase())); let name = `${base}.jpg`; for (let n = 2; taken.has((dir + name).toLowerCase()); n++) name = `${base} (${n}).jpg`; item.path = dir + name; item.file = new File([j.blob], name, { type: 'image/jpeg', lastModified: item.file.lastModified }); item.jpeg = true; continue } }          // drawn again as a JPEG where this browser can (#461); a.jpg beside a.heic: the new one gets a number
        const r = await data.strip(item.file)
        if (r.carries) continue          // signed files stand behind it (#857): it goes whole
        if (r.unchanged) { item.uncleaned = 'odd'; continue }
        if (r.notes?.length) item.preview = true          // a HEIC whose small preview stays: the line counts them (round 86)
        if (r.removed?.length) { item.file = new File([r.blob], item.file.name, { type: item.file.type, lastModified: item.file.lastModified }); item.photo = r.found }
    }
}
export async function makeZip(items, name, how) {
    await cleanPhotos(items, how?.signal)
    try { return new File([await writeZip(items, how)], `${name}.zip`, { type: 'application/zip', lastModified: Date.now() }) } catch (e) {
        if (e.name === 'AbortError' || e.code) throw e
        for (const { path, file } of items) if (await file.slice(0, 1).arrayBuffer().then(() => false, () => true)) throw Object.assign(new Error('not read'), { code: 'unread', path })          // which one it was
        throw e
    }
}

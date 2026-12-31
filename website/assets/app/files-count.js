/* files-count.js (Issues__Send #853, #1108): what is counted when files are chosen and sent. That one was chosen, and the number, the size and the type of the files, and how they went, as five
 * events that stand apart (cl-1.security.semgrep): each through SGObs.alone() with no page view number and no visitor, each at its own random moment.
 * Only words from the fixed lists below go out. Never a name, an ending, an exact size, a link or a key: the type is found here, in this browser,
 * from the kind that the browser gives the file or from its ending, and only the one word leaves. */

// five events about the files that were chosen and sent, each on its own, so that none can be joined to another or to a visit (cl-1.security.semgrep):
// SGObs.alone() (sg-obs v1.7) gives each its own random number, and no visitor. Only the words of these lists go out. countSent() below sends them.
export const SIZES = ['u1m', '1m', '2m', '4m', '8m', '16m', '32m', '64m', '128m', '256m', '512m', '1g']          // the lower end of a step that doubles; 1g is 1 GB and more
export const TYPES = ['image', 'video', 'audio', 'pdf', 'text', 'doc', 'sheet', 'slides', 'archive', 'code', 'other']
export const WAYS = ['direct', 'parts', 'drive', 'picture', 'several']
export const APART = { 'file.chosen': null, 'file.sent': null, 'file.size': SIZES, 'file.type': TYPES, 'file.way': WAYS,
    'send-a-file.failed': null, 'send-a-file.stopped': null, 'pass-a-password.type': null, 'pass-a-password.failed': null, 'pass-a-password.stopped': null,
    'make-a-card.write': null, 'make-a-card.hand-over': null, 'record-something.arrived': null, 'record-something.hand-over': null }          // the steps of a job, a full stop between the two: ../obs/jobs.mjs (#1108)

/** The step of a size that doubles: u1m under 1 MB, then 1m, 2m, 4m … 512m, and 1g from 1 GB on. Never the size itself. */
export function sizeStep(bytes) {
    const mb = 1024 * 1024
    if (!(bytes >= 0) || bytes < mb) return 'u1m'
    if (bytes >= 1024 * mb) return '1g'
    let s = 1; while (s * 2 * mb <= bytes) s *= 2
    return `${s}m`
}

/** Can this page count an event on its own? Only with an sg-obs that has alone(). */
export const alone = () => { try { return typeof window.SGObs?.alone === 'function' } catch { return false } }

/** One event on its own: a name of APART, and a value of its list (file.sent has none). Anything else is refused here. */
export function apart(name, value) {
    try {
        const list = APART[name]
        if (list === undefined || (list === null ? value !== undefined : !list.includes(value))) return false
        return alone() ? window.SGObs.alone(name, value) : false
    } catch { return false }
}


const ENDS = {
    image: 'jpg jpeg png gif webp heic heif avif bmp tif tiff svg raw dng cr2 nef arw',
    video: 'mp4 mov m4v webm mkv avi wmv 3gp mpg mpeg',
    audio: 'mp3 m4a aac wav flac ogg oga opus wma aiff amr',
    pdf: 'pdf',
    text: 'txt md markdown rtf log',
    doc: 'doc docx odt pages',
    sheet: 'xls xlsx ods csv tsv numbers',
    slides: 'ppt pptx odp key',
    archive: 'zip 7z rar tar gz tgz bz2 xz zst',
    code: 'js mjs ts json html htm css py rb go rs java c h cpp cs php sh yml yaml toml xml sql ipynb',
}
const BY_END = new Map(Object.entries(ENDS).flatMap(([kind, list]) => list.split(' ').map(e => [e, kind])))
const BY_TYPE = [
    [/^image\//, 'image'], [/^video\//, 'video'], [/^audio\//, 'audio'], [/^application\/pdf$/, 'pdf'],
    [/wordprocessingml|msword|opendocument\.text|rtf/, 'doc'], [/spreadsheetml|ms-excel|opendocument\.spreadsheet|text\/csv|tab-separated/, 'sheet'],
    [/presentationml|ms-powerpoint|opendocument\.presentation/, 'slides'], [/zip|x-7z|x-rar|x-tar|gzip|x-bzip|x-xz|zstd/, 'archive'],
    [/javascript|json|x-python|x-sh|^text\/html|^text\/css|xml|x-yaml|sql/, 'code'], [/^text\//, 'text'],
]

/** One word for the kind of a file: one of TYPES. Its ending is read here and never sent. */
export function kindOf(file) {
    const type = String(file?.type || '').toLowerCase(), end = /\.([a-z0-9]{1,8})$/i.exec(String(file?.name || ''))?.[1]?.toLowerCase()
    const found = BY_TYPE.find(([re]) => re.test(type))?.[1] ?? BY_END.get(end) ?? 'other'
    return TYPES.includes(found) ? found : 'other'
}

/** The kind of several files: theirs when they are all of one kind, else other. */
export const kindOfAll = files => { const kinds = new Set(files.map(kindOf)); return kinds.size === 1 ? [...kinds][0] : 'other' }

/** The most file.sent events for one send: more files count as this many. Two such sends fit under the cap of events of one page (event_cap of obs/config.js: 40). */
export const MOST_FILES = 15
/** Each event waits this long, at random, so that the order and the moment of arrival join nothing. */
export const WAIT = { least: 1000, spread: 7000 }

let chosen = false
/** A file is in the box and can be sent (Issues__Send #1108): once while a page is open, with no value, and on its own like the others. A page that sends one had it in the box, so countSent() says it too when nobody did. */
export function countChosen() {
    if (chosen || !alone()) return false
    chosen = true; setTimeout(() => apart('file.chosen'), WAIT.least + Math.random() * WAIT.spread); return true
}

/**
 * After a send that went. files: the files that the person chose (their number counts, at most MOST_FILES). bytes: the size of what went, all
 * together. way: direct, parts, drive, picture or several. kind: the type, when it is not theirs (a zip of them is an archive).
 * With an sg-obs that has no alone(), nothing: a file step never goes beside a visitor number, not even from an older client.
 */
export function countSent({ files, bytes, way, kind }) {
    if (!alone()) return false
    countChosen(); const list = files?.length ? files : [], n = Math.max(1, Math.min(list.length, MOST_FILES)), type = kind ?? (list.length ? kindOfAll(list) : 'other')
    const notes = [...Array.from({ length: n }, () => ['file.sent']), ['file.size', sizeStep(bytes)], ['file.type', type], ['file.way', way]]
    for (const [name, value] of notes) setTimeout(() => apart(name, value), WAIT.least + Math.random() * WAIT.spread)
    return true
}

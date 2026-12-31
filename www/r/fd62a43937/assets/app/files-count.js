/* app/files-count.js, with its comments: website/assets/app/files-count.js of github.com/SGit-AI/SGit-AI__Website__Send */

export const SIZES = ['u1m', '1m', '2m', '4m', '8m', '16m', '32m', '64m', '128m', '256m', '512m', '1g']
export const TYPES = ['image', 'video', 'audio', 'pdf', 'text', 'doc', 'sheet', 'slides', 'archive', 'code', 'other']
export const WAYS = ['direct', 'parts', 'drive', 'picture', 'several']
export const APART = { 'file.chosen': null, 'file.sent': null, 'file.size': SIZES, 'file.type': TYPES, 'file.way': WAYS,
    'send-a-file.failed': null, 'send-a-file.stopped': null, 'pass-a-password.type': null, 'pass-a-password.failed': null, 'pass-a-password.stopped': null,
    'make-a-card.write': null, 'make-a-card.hand-over': null, 'record-something.arrived': null, 'record-something.hand-over': null }

export function sizeStep(bytes) {
    const mb = 1024 * 1024
    if (!(bytes >= 0) || bytes < mb) return 'u1m'
    if (bytes >= 1024 * mb) return '1g'
    let s = 1; while (s * 2 * mb <= bytes) s *= 2
    return `${s}m`
}

export const alone = () => { try { return typeof window.SGObs?.alone === 'function' } catch { return false } }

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

export function kindOf(file) {
    const type = String(file?.type || '').toLowerCase(), end = /\.([a-z0-9]{1,8})$/i.exec(String(file?.name || ''))?.[1]?.toLowerCase()
    const found = BY_TYPE.find(([re]) => re.test(type))?.[1] ?? BY_END.get(end) ?? 'other'
    return TYPES.includes(found) ? found : 'other'
}

export const kindOfAll = files => { const kinds = new Set(files.map(kindOf)); return kinds.size === 1 ? [...kinds][0] : 'other' }

export const MOST_FILES = 15
export const WAIT = { least: 1000, spread: 7000 }

let chosen = false
export function countChosen() {
    if (chosen || !alone()) return false
    chosen = true; setTimeout(() => apart('file.chosen'), WAIT.least + Math.random() * WAIT.spread); return true
}

export function countSent({ files, bytes, way, kind }) {
    if (!alone()) return false
    countChosen(); const list = files?.length ? files : [], n = Math.max(1, Math.min(list.length, MOST_FILES)), type = kind ?? (list.length ? kindOfAll(list) : 'other')
    const notes = [...Array.from({ length: n }, () => ['file.sent']), ['file.size', sizeStep(bytes)], ['file.type', type], ['file.way', way]]
    for (const [name, value] of notes) setTimeout(() => apart(name, value), WAIT.least + Math.random() * WAIT.spread)
    return true
}

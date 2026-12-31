/* app/drive-list.mjs, with its comments: website/assets/app/drive-list.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { nameOf, google as inDrive } from './sent-list.mjs'

export const MARK = 'send-file', KEPT = 'send-kept', IDENTITY = 'send-identity', PREVIEW = 'send-preview', NAMED = /^Send, encrypted file, \d{4}-\d\d-\d\d$/
const WHOLE = /^[\w-]{43}$/
const newest = (a, b) => a < b ? 1 : a > b ? -1 : 0

export function join(files, entries) {
    const sent = entries.filter(e => inDrive(e) && e.fileId), known = new Map(sent.map(e => [e.fileId, e])), here = new Set(files.map(f => f.id)), ours = [], kept = [], others = []; let identities = 0
    for (const file of files) {
        const kind = file.appProperties?.kind, entry = known.get(file.id) ?? null
        if (kind === IDENTITY) identities++
        else if (kind === PREVIEW) continue
        else if (kind === KEPT) kept.push(file)
        else if (entry || kind === MARK) ours.push({ file, entry, sure: true })
        else if (!kind && NAMED.test(file.name)) ours.push({ file, entry: null, sure: false })
        else others.push(file)
    }
    ours.sort((a, b) => newest(a.file.createdTime, b.file.createdTime))
    return { ours, kept, others, identities, missing: sent.filter(e => !here.has(e.fileId) && !e.revoked).sort((a, b) => newest(a.created, b.created)) }
}
export const realName = ({ entry }) => entry ? nameOf(entry) : null
export function canOpen({ file, entry }) {
    if (!entry || entry.revoked || file.shared !== true) return false
    const value = String(entry.value ?? ''), address = `g.${file.id}/`
    return value.startsWith(address) && WHOLE.test(value.slice(address.length))
}

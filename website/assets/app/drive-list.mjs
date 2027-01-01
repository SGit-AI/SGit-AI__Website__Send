/* drive-list.mjs: the files of one Google Drive and what one identity sent, as one list (Issues__Send #657). Pure: it asks nobody, and keeps nothing.
 * The two are joined by the id of the file in Drive, never by a name. Google shows a page every file that was made with this sign-in, also by other sites of ours.
 *
 *   join(files, entries) -> { ours, kept, others, identities, missing }
 *       ours        [{ file, entry | null, sure }], the newest first. entry: what this identity knows of it, its real name and its key. sure: false when only the name in Drive says that Send made it
 *       kept        files that somebody keeps with Send (#508, place-drive.mjs): encrypted, shared with nobody, and not sent. Their names are in the list of the persona, and not here
 *       others      files that Send did not make, or that do not say so: to look at, and nothing else
 *       identities  how many files are an identity of Send (#605): never listed as a file
 *       missing     what this identity sent to a Drive and is not in this one: deleted, or in another account. Google does not say which */
import { nameOf, google as inDrive } from './sent-list.mjs'

export const MARK = 'send-file', KEPT = 'send-kept', IDENTITY = 'send-identity', PREVIEW = 'send-preview', NAMED = /^Send, encrypted file, \d{4}-\d\d-\d\d$/
const WHOLE = /^[\w-]{43}$/          // a key that needs nothing beside it
const newest = (a, b) => a < b ? 1 : a > b ? -1 : 0

export function join(files, entries) {
    const sent = entries.filter(e => inDrive(e) && e.fileId), known = new Map(sent.map(e => [e.fileId, e])), here = new Set(files.map(f => f.id)), ours = [], kept = [], others = []; let identities = 0
    for (const file of files) {
        const kind = file.appProperties?.kind, entry = known.get(file.id) ?? null
        if (kind === IDENTITY) identities++
        else if (kind === PREVIEW) continue          // the preview of a large file goes with it, and is no file of its own (#840)
        else if (kind === KEPT) kept.push(file)
        else if (entry || kind === MARK) ours.push({ file, entry, sure: true })
        else if (!kind && NAMED.test(file.name)) ours.push({ file, entry: null, sure: false })          // from before the mark: its name is a sign, and no proof
        else others.push(file)
    }
    ours.sort((a, b) => newest(a.file.createdTime, b.file.createdTime))
    return { ours, kept, others, identities, missing: sent.filter(e => !here.has(e.fileId) && !e.revoked).sort((a, b) => newest(a.created, b.created)) }
}
/** The name as the person knows it, or null when this identity does not know the file. */
export const realName = ({ entry }) => entry ? nameOf(entry) : null
/** /open/ takes the address and the key from the entry, when the file is shared and its key is whole: not one that needs a passphrase or somebody's own key. */
export function canOpen({ file, entry }) {
    if (!entry || entry.revoked || file.shared !== true) return false
    const value = String(entry.value ?? ''), address = `g.${file.id}/`          // what Google gave is compared as text, and never becomes a pattern (security)
    return value.startsWith(address) && WHOLE.test(value.slice(address.length))
}

/* app/files-list.mjs, with its comments: website/assets/app/files-list.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { rows, google } from './sent-list.mjs'
import { join } from './drive-list.mjs'

const day = t => new Date(t).toLocaleDateString('en-GB', { dateStyle: 'long' }), fold = s => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
const STATE = { stopped: 'stopped', ended: 'ended', gone: 'ended', works: 'on', open: 'on' }
export function lines(entries, { drive = null, ...more } = {}) {
    const out = [], byFile = new Map(), here = drive?.filter(f => !f.trashed), there = here && new Set(here.map(f => f.id))
    for (const r of rows(entries, more)) {
        const { e } = r, inDrive = google(e), first = inDrive && e.fileId && byFile.get(e.fileId)
        if (first) { first.people = [...new Set([...first.people, ...r.people])]; first.find += ' ' + r.find; continue }
        const lost = !!(inDrive && e.fileId && there && !e.revoked && !there.has(e.fileId)), line = { id: r.id, entry: e, name: r.name, when: Date.parse(e.created), at: r.at, place: inDrive ? 'drive' : 'server', state: lost ? 'lost' : STATE[r.state], people: r.people, find: r.find,
            says: lost ? 'It is not in the Google Drive that is signed in. It was deleted, it is in the bin, or it is in another account.' : inDrive && !e.revoked ? 'It works until you take it back in your Google Drive.' : r.says }
        if (inDrive && e.fileId) byFile.set(e.fileId, line); out.push(line)
    }
    for (const { file, entry, sure } of here ? join(here, entries).ours : []) if (!entry) out.push({ id: 'g.' + file.id, entry: null, name: null, when: Date.parse(file.createdTime), at: '', place: 'drive', state: 'unknown', people: [], find: fold(day(file.createdTime)),
        says: sure ? 'Send made this file, and this persona does not know it: another device or another persona sent it. So it has no name here.' : 'It has the name that Send gives, so it looks like a file of Send. This persona has no key for it.' })
    return out.sort((a, b) => b.when - a.when)
}
export function short({ state, place, entry }) {
    if (state !== 'on') return { stopped: 'Stopped', ended: 'Ended', lost: 'Not in this Google Drive', unknown: 'Not known here' }[state]
    return place === 'drive' ? 'Works until you take it back' : entry.ends ? `Should work until ${day(entry.ends)}` : entry.ends === 0 ? 'Should work, no end date' : 'Not checked'
}
export function matching(list, { text = '', place = 'all' } = {}) {
    const words = fold(text).split(/\s+/).filter(Boolean)
    return list.filter(l => (place === 'all' || l.place === place) && words.every(w => l.find.includes(w)))
}

/* account-drive.mjs: an account of this browser kept in the person's own Google Drive too (Issues__Send #507 with #508; security's plan D).
 * One file in the hidden folder of the app, keyring.json: the account's keyring file (#486), whose sealed body holds the key (as on /keys/) and
 * the account's things: the list of what was sent and the contacts. Nothing goes to Google in the clear but the outer part of that file, which
 * holds no name, no device and no count (keyring.mjs). The file is sealed again only when the key is open in a page, so a copy is saved when the
 * person opens their key; the area says what is not in the copy yet.
 *
 *   save({ storage, place, secret, contacts, device })   -> { at, version, merged }    seals the account's things and writes them, merging what
 *                                                                                      another device wrote; never over a newer key (needsUnlock)
 *   restore({ storage, place, secret })                 -> { contacts, at }            on another device: the file read, opened and checked, and
 *                                                                                      the account's storage filled from it
 *   savedOf(storage) -> { at, version } | null
 * place: drivePlace({ space: 'app' }) of places.mjs; storage: the account's (accounts.mjs). */
import * as K from '../secret/keyring.mjs'
import * as S from './sealed-key.mjs'

export const NAME = 'keyring.json', SAVED = 'send.sgit.ai.drive-saved', RING = 'send.sgit.ai.keyring.v1'
const fault = (code, message) => Object.assign(new Error(message), { code })
const read = (storage, key, or) => { try { return JSON.parse(storage.getItem(key)) ?? or } catch { return or } }
const bytes = file => new TextEncoder().encode(JSON.stringify(file))
const parse = got => JSON.parse(new TextDecoder().decode(got.bytes))
export const savedOf = storage => read(storage, SAVED, null)
const DEVICE = { id: 'this-browser', name: 'This browser' }
const UNLOCK = 'Your keyring in Drive was changed on another device with a new key. Open it again with your words or code before anything is saved: nothing was written.'

async function opened(storage, secret, now) {
    const file = read(storage, S.FILE, null); if (!file) throw fault('ENOKEY', 'Make your key first, on Keys: the copy in Drive is sealed with it.')
    try { return await K.open(file, secret, { now }) } finally { if (secret?.kind === 'passkey') secret.prf?.fill?.(0) }
}

/** Merges the file of another device into this session. A file with a newer key (gen) is never written over: the person opens it again. */
async function mergeIn(session, remote, { now, device }) {
    const m = await K.mergeFiles(session, remote, { now, device })
    if (m.needsUnlock) throw fault('ENEEDSUNLOCK', UNLOCK)
    return m.warnings ?? []
}

export async function save({ storage, place, secret, contacts = [], device = DEVICE, now = Date.now() }) {
    const session = await opened(storage, secret, now)
    try {
        for (const e of read(storage, RING, { entries: [] }).entries ?? []) K.put(session, 'sent', { ...e }, { now, device })
        for (const c of contacts) K.put(session, 'contacts', { ...c, id: c.fingerprint }, { now, device })
        await K.save(session, { now, device })
        let version = savedOf(storage)?.version ?? null, merged = false, extra = []          // extra: twins to remove once the merge is read back
        const first = await place.twins(NAME)          // looked at again at each save, as a page opens: a twin made later by another device (round 153)
        if (first.length > 1) { ({ version, extra } = await join(place, session, { now, device })); merged = true } else if (first.length === 1) await place.keep(NAME, first[0].id)
        for (let round = 0; round < 4; round++) {
            let w
            try { w = await place.write(NAME, bytes(session.file), { ifVersion: version }) }
            catch (e) {
                if (e.code === 'ECHANGED') { const theirs = await place.read(NAME); if (theirs) { await mergeIn(session, parse(theirs), { now, device }); version = theirs.version } else version = null; merged = true; continue }
                if (e.code === 'ETWO') { ({ version, extra } = await join(place, session, { now, device })); merged = true; continue }
                throw e          // a 401 or another fault: the account here stays as it was (security plan D, point 3)
            }
            if (!w.raced) {
                const back = await place.read(NAME); if (!back || back.version !== w.version) throw fault('EREADBACK', 'The copy in Drive could not be read back. Nothing here changed: try again.')
                for (const id of extra) await place.removeId(id)          // only now: the merge that holds what they had is written and read back
                storage.setItem(S.FILE, JSON.stringify(session.file)); const at = new Date(now).toISOString(); storage.setItem(SAVED, JSON.stringify({ at, version: w.version }))
                return { at, version: w.version, merged }
            }
            if ((await place.twins(NAME)).length > 1) { ({ version, extra } = await join(place, session, { now, device })); merged = true; continue }          // a twin made after the id was kept (round 153)
            for (const rev of w.between) { const b = await place.readRevision(NAME, rev); if (b) await mergeIn(session, JSON.parse(new TextDecoder().decode(b)), { now, device }) }          // theirs lies under ours
            if (!w.between.length) { const theirs = await place.read(NAME); await mergeIn(session, parse(theirs), { now, device }) }
            await K.save(session, { now, device }); version = w.version; merged = true
        }
        throw fault('EBUSY', 'Another device keeps writing your keyring in Drive. Try again in a moment.')
    } finally { K.lockSession(session) }
}

/** Two first files of one name, made by two devices at once: every device keeps the lowest id; all are merged in here, the merge is written over
 *  the lowest, and the others are removed only after that is read back (security plan D, point 3). Gives the version to write over and the rest. */
async function join(place, session, { now, device }) {
    const [keep, ...others] = await place.twins(NAME)          // sorted by id
    for (const t of [keep, ...others]) await mergeIn(session, JSON.parse(new TextDecoder().decode(t.bytes)), { now, device })
    await place.keep(NAME, keep.id)
    return { version: keep.version, extra: others.map(o => o.id) }
}

export async function restore({ storage, place, secret, now = Date.now() }) {
    const got = await place.read(NAME); if (!got) throw fault('ENONE', 'There is no copy of Your Send in this Google Drive yet.')
    const file = parse(got)
    let session
    try { session = await K.open(file, secret, { now }) } finally { if (secret?.kind === 'passkey') secret.prf?.fill?.(0) }
    try {
        const items = session.body.items, live = list => (list ?? []).filter(x => !x.deleted)
        const keys = live(items.keys).map(k => ({ fingerprint: k.id, publicText: k.publicText, created: k.created }))
        storage.setItem(S.FILE, JSON.stringify(file)); storage.setItem(S.PUBLIC, JSON.stringify(keys))
        const entries = live(items.sent).map(({ hlc, by, ...e }) => e)
        if (entries.length) storage.setItem(RING, JSON.stringify({ version: 1, entries }))
        const at = new Date(now).toISOString(); storage.setItem(SAVED, JSON.stringify({ at, version: got.version }))
        return { contacts: live(items.contacts).map(({ hlc, by, id, ...c }) => c), at }
    } finally { K.lockSession(session) }
}

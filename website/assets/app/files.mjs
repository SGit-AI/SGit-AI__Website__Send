/* files.mjs: one list over all the places where a person keeps files, and opening one of them (Issues__Send #508). No page uses it yet.
 *
 *   const files = filesOf({ places: [browserPlace(…), drivePlace(…)], lock, names })       names: namesIn(place, lock, seen), the persona's encrypted list, below
 *   for await (const x of files.list({ signal })) ...     each place when it is there, and none waits for another:
 *        { place, entries: [{ id, place, size, bytes, made, changed, version, name, kind, folder, from, for, words }] }     what nobody knows is missing, and never guessed. bytes: how large the file is as the person knows it; size: what the place holds, encrypted
 *        { place, done: true }                            the last of this place
 *        { place, fault, words }                          this place does not answer, and why. place: null: the list of the names cannot be read, so the files come without them; or, ECHANGED, it is older than one that this browser saw, and the files come with what it says
 *   files.open({ id, place }, { signal, progress })       -> { blob, name, kind, made, from }: as the file says itself. Nothing is written on the way.
 *        sure: false when neither the file nor the list says that this is the file of that id: its place gives no ids before a write, and its line is lost
 *   files.save(blob, { name, kind, folder, for, words }, { place, from, signal, progress })   -> the entry. listed: false when the file is kept and its line in the list could not be written
 *
 * lock: { seal(bytes, { id, from }) -> Blob, open(bytes, { id }) -> { bytes, bound }, sealed(bytes) -> boolean }, file-lock.mjs, made where the key of the persona is. No key comes in here or goes out: a file that this persona cannot open is ENOKEY.
 *
 * The name of a file stands twice, both times encrypted: inside the file, as it was when it was made, and in the list, as it is now. So a list that is lost costs folders and new names, and no file its name.
 * The type that a file says is given beside the bytes and never on the Blob, for a page of ours must not run what somebody put into a file. */
import { PlaceFault, no, codeOf, faultOf } from './place-fault.mjs'

const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true })
const text = (s, most) => typeof s === 'string' && s && s.length <= most && !/[\u0000-\u001f\u007f]/.test(s) ? s : undefined
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))
const SUM = /^[0-9a-f]{64}$/, sumOf = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('')
const KIND = /^[a-z]+\/[\w.+-]{1,100}$/i, FROM = /^[\w-]{1,200}$/
const wordsOf = w => { const e = w && typeof w === 'object' && !Array.isArray(w) ? Object.entries(w).filter(([k, v]) => /^[a-z]{1,30}$/.test(k) && text(String(v), 500)).slice(0, 30).map(([k, v]) => [k, String(v)]) : []; return e.length ? Object.fromEntries(e) : undefined }
/** A line of the list, with only the fields of a line, whoever wrote it. */
const lineOf = l => clean({ name: text(l?.name, 255), kind: KIND.test(l?.kind) ? l.kind : undefined, folder: text(l?.folder, 100), for: text(l?.for, 200), from: FROM.test(l?.from ?? '') ? l.from : undefined, words: wordsOf(l?.words), sum: SUM.test(l?.sum) ? l.sum : undefined, bytes: Number.isSafeInteger(l?.bytes) && l.bytes >= 0 ? l.bytes : undefined })          // sum: the SHA-256 of the encrypted file as it was written, so that a place cannot give another one
const keyOf = e => `${e.place}/${e.id}`

/** What is encrypted: the length of a small JSON, the JSON, and the bytes of the file. */
function pack(head, bytes) { const h = enc.encode(JSON.stringify({ v: 1, ...head })), out = new Uint8Array(4 + h.length + bytes.length); new DataView(out.buffer).setUint32(0, h.length); out.set(h, 4); out.set(bytes, 4 + h.length); return out }
function unpack(all) {
    try {
        const n = new DataView(all.buffer, all.byteOffset, all.length).getUint32(0); if (n > 65536 || 4 + n > all.length) no('EDAMAGED')
        const h = JSON.parse(dec.decode(all.subarray(4, 4 + n))); if (h?.v !== 1) no('ECANNOT', 'A newer version of Send made this file.')
        const { name, kind, from } = lineOf(h); return { head: clean({ name, kind, from, made: Number.isNaN(Date.parse(h.made)) ? undefined : h.made }), n: Number.isSafeInteger(h.n) && h.n > 0 ? h.n : 0, bytes: all.subarray(4 + n) }
    } catch (e) { throw e instanceof PlaceFault ? e : new PlaceFault('EDAMAGED') }
}
const bytesOf = async blob => new Uint8Array(await blob.arrayBuffer())
/** The lock says ENOKEY when this persona has not the key. Anything else that does not open is damaged. */
const unlock = async (lock, blob, id, sum) => {
    const bytes = await bytesOf(blob); if (sum && await sumOf(bytes) !== sum) no('EDAMAGED', 'This is not the file that you kept: the place gave another one. Nothing of it was opened.')
    try { return await lock.open(bytes, { id }) } catch (e) { throw e instanceof PlaceFault ? e : new PlaceFault(e?.code === 'ENOKEY' ? 'ENOKEY' : 'EDAMAGED') }
}

/** The persona's list, one encrypted file with an id that is always the same, in the place that is this persona's own: this browser. Two tabs that write at once: the place refuses the older one, which reads again and
 *  makes its change on what is there now, so no line of either is lost.
 *  seen: { get() -> number, set(number) }, kept in this browser for the persona: how often the list was written when it was last read here. A place that brings back an older one is found by it, on a device that saw
 *  the newer one; on a new device nothing can tell. The next write goes on from the higher number. */
export const LIST = 'the-list-of-the-files0', TRIES = 50
const nothingSeen = () => { let n = 0; return { get: () => n, set: x => { n = x } } }
export function namesIn(place, lock, seen = nothingSeen()) {
    let last = Promise.resolve()
    async function read() {
        const was = seen.get() || 0; let at = null          // before the place is asked: another tab may write in between, and its list is no older one
        for await (const page of place.list()) at ??= page.find(e => e.id === LIST) ?? null
        if (!at) return { version: null, lines: new Map(), n: was, old: was > 0 }
        const got = await unlock(lock, await place.read(LIST), LIST); if (!got.bound) no('EDAMAGED')          // a file that does not say its id is no list: one that somebody else wrote and this persona kept could stand there
        const { bytes, n } = unpack(got.bytes); let j; try { j = JSON.parse(dec.decode(bytes)) } catch { no('EDAMAGED') }
        if (n > (seen.get() || 0)) seen.set(n)
        return { version: at.version, n: Math.max(n, was), old: n < was, lines: new Map((Array.isArray(j) ? j : no('EDAMAGED')).filter(x => Array.isArray(x) && typeof x[0] === 'string').map(([k, l]) => [k, lineOf(l)])) }
    }
    async function write(change) {
        for (let i = 0; i < TRIES; i++) {
            const { version, lines, n } = await read(); change(lines)
            const blob = await lock.seal(pack({ n: n + 1 }, enc.encode(JSON.stringify([...lines]))), { id: LIST })
            try { await (version === null ? place.write(blob, { id: LIST }) : place.replace(LIST, blob, { if: version })); if (n + 1 > (seen.get() || 0)) seen.set(n + 1); return } catch (e) { if (codeOf(e) !== 'ECHANGED') throw e }
        }
        no('EBUSY')
    }
    return {
        place: place.id, id: LIST, read,
        /** change(lines): sets and deletes in the Map of the lines, at once, and maybe more than once. One after another in this page. */
        change(change) { const now = last.then(() => write(change)); last = now.catch(() => {}); return now },
    }
}

export function filesOf({ places, lock, names }) {
    const at = id => places.find(p => p.id === id) ?? no('ENOTFOUND')
    return {
        async * list({ signal } = {}) {
            if (signal?.aborted) no('EABORT')
            let stop, off; const cut = new Promise((_, fail) => { stop = () => fail(new PlaceFault('EABORT')); signal?.addEventListener('abort', stop) }); cut.catch(() => {}); off = () => signal?.removeEventListener('abort', stop)
            const open = new Map(places.map(p => [p.id, p.list({ signal })[Symbol.asyncIterator]()])), step = id => open.get(id).next().then(r => ({ id, r }), e => ({ id, fault: faultOf(e) })), next = new Map([...open.keys()].map(id => [id, step(id)]))
            try {
                let lines = new Map(); try { const r = await Promise.race([names.read(), cut]); lines = r.lines; if (r.old) yield { place: null, fault: 'ECHANGED', words: 'The list of your files is older than the one that this browser saw last. A name or a folder can be missing. The files themselves are all shown.' } } catch (e) { if (codeOf(e) === 'EABORT') throw e; const f = faultOf(e); yield { place: null, fault: f.code, words: [f.words, 'The list of the names cannot be read, so your files stand here without names and folders. Each file still says its own name when you open it.'].filter(Boolean).join(' ') } }
                while (next.size) {
                    const { id, r, fault } = await Promise.race([...next.values(), cut])
                    if (fault || r.done) { next.delete(id); open.delete(id); yield fault ? { place: id, fault: fault.code, words: fault.words } : { place: id, done: true }; continue }
                    next.set(id, step(id)); const entries = r.value.filter(e => !(id === names.place && e.id === names.id)).map(e => { const { sum, ...line } = lines.get(keyOf(e)) ?? {}; return { ...e, ...line } }); if (entries.length) yield { place: id, entries }
                }
            } finally { off(); for (const i of open.values()) i.return?.().catch(() => {}) }          // not waited for: one that never answers would hold up the end
        },
        async open({ id, place }, { signal, progress } = {}) {
            try {
                const p = at(place), sum = await names.read().then(r => r.lines.get(keyOf({ id, place }))?.sum, () => undefined), { bytes: all, bound } = await unlock(lock, await p.read(id, { signal, progress }), id, sum)
                if (signal?.aborted) no('EABORT'); const { head, bytes } = unpack(all); return { ...head, ...bound === false && !sum && { sure: false }, blob: new Blob([bytes], { type: 'application/octet-stream' }) }
            } catch (e) { throw faultOf(e) }
        },
        async save(blob, about = {}, { place, from, signal, progress } = {}) {
            try {
                const p = at(place), line = lineOf({ ...about, from: from?.id, bytes: blob.size }); if (!line.name) no('ECANNOT', 'A file needs a name.')
                const id = await p.newId() || undefined, sealed = await lock.seal(pack({ name: line.name, kind: line.kind, from: line.from, made: new Date().toISOString() }, await bytesOf(blob)), { id, from: line.from }), sum = await sumOf(await bytesOf(sealed))
                const e = await p.write(sealed, { ...id && { id }, signal, progress, ...from?.place === place && p.can().from && { from: from.id } })
                try { await names.change(lines => lines.set(keyOf(e), { ...line, sum })); return { ...e, ...line } } catch { return { ...e, ...line, listed: false } }
            } catch (e) { throw faultOf(e) }
        },
    }
}

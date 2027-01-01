/* suite.mjs: the checks that every place for files has to pass, in the form of Issues__Send #508 (plans/send-508-file-layer.md, 31 December 2026, its last section, and the five points of cl-2.send.dev of 18:06 UTC).
 * A place has can, room, list, newId, write, read, replace, bin with undo, and remove. The checks take each id from the place and assume no form of it.
 * It imports nothing, so the same file runs in Node and inside a page. Every word in it is made up.
 *
 *   CHECKS                       [{ name, run }]
 *   await run(name, world)       -> what was looked at, in a few words. It throws when the place is wrong
 *
 * A world is one storage, empty at first, and what a test can do to it:
 *   world.device()               a place on this storage. Called twice: two devices of one person
 *   world.bare()                 the same place, made without the function that knows sealed bytes
 *   world.seal(text) -> Blob     sealed bytes, as the function `sealed` of the place knows them
 *   world.make(what, on)         what goes wrong, until it is taken back: 'offline', 'signedOut', 'full', 'damaged' (what is read), 'lostAnswer' (a write arrives, its answer does not), 'slow' (about 300 ms for each call)
 *   world.never                  { what: why } for what cannot happen to this place, for example 'offline' in this browser. The check then says so, and does not pass in silence
 *   world.foreign() -> id        puts a file there that is not one of ours, and gives an id for it
 *   world.fill(n)                puts n files of ours there, without the place
 *   world.count() -> n           how many files lie there, ours and others, and not in a bin
 *   world.seen() -> text         all that the storage was told: addresses, headers, bodies, names, and what it keeps beside a file */

export const CODES = ['ENOTFOUND', 'ECHANGED', 'ESIGNEDOUT', 'EOFFLINE', 'ENOKEY', 'EROOM', 'ETOOLARGE', 'ECANNOT', 'EABORT', 'EBUSY', 'EDAMAGED']
const ENTRY = ['id', 'place', 'size', 'made', 'changed', 'version', 'from'], NOTICES = ['refuses-older', 'looks-first', 'none']

const show = x => { try { return JSON.stringify(x) } catch { return String(x) } }
const ok = (x, why) => { if (!x) throw new Error(why) }
const same = (a, b, why) => ok(show(a) === show(b), `${why}: ${show(a)}, and not ${show(b)}`)
const all = async (p, o) => { const out = []; for await (const page of p.list(o)) out.push(...page); return out }
const ids = async p => (await all(p)).map(e => e.id).sort()
const text = async b => new TextDecoder().decode(await b.arrayBuffer())
/** The call has to fail, with this code, and as a fault of a place: a fixed code, and a sentence for the person or ''. */
async function fails(code, f, why) {
    let r; try { r = await f() } catch (e) { ok(e?.name === 'PlaceFault' && CODES.includes(e.code) && typeof e.words === 'string' && (e.after === undefined || e.after > 0), `${why}: not a fault of a place: ${e?.name} ${e?.message}`); ok([code].flat().includes(e.code), `${why}: ${e.code}, and not ${code}`); return e }
    throw new Error(`${why}: it did not fail, and gave ${show(r)}`)
}
/** With something wrong, and always put right again. */
async function wrong(w, what, f) { if (w.never?.[what]) return `${what}: cannot happen here (${w.never[what]})`; await w.make(what, true); try { await f() } finally { await w.make(what, false) } return what }
const entryIsRight = (e, p) => {
    ok(e && typeof e.id === 'string' && e.id, 'an entry has an id'); same(e.place, p.id, 'it says its place'); ok(Number.isInteger(e.size) && e.size > 0, `the size of the sealed bytes, and not ${e.size}`)
    ok(typeof e.version === 'string' && e.version, 'it has a version'); for (const k of ['made', 'changed']) ok(e[k] === undefined || !Number.isNaN(Date.parse(e[k])), `${k} is a time, or missing`)
    const more = Object.keys(e).filter(k => !ENTRY.includes(k)); same(more, [], 'a place knows nothing else of a file')
}

const checks = {
    async 'can() gives facts at once, and asks nobody'(w) {
        const p = w.device(), before = await w.seen(), c = p.can(); ok(!(c instanceof Promise), 'can() answers at once'); ok(typeof p.id === 'string' && p.id, 'the place has an id')
        for (const k of ['write', 'bin', 'versions', 'from']) ok(typeof c[k] === 'boolean', `can().${k} is yes or no`)
        ok(NOTICES.includes(c.notices), `can().notices: ${c.notices}`); ok(typeof c.readers === 'string' && c.readers, 'who can read there'); ok(c.key === null || typeof c.key === 'string', 'can().key'); ok(c.largest > 0, 'can().largest')
        for (const k of ['bin', 'remove']) { const s = c.stays?.[k]; ok(s === null && !(k === 'bin' && c.bin) || typeof s?.where === 'string' && s.where && (s.days === null || s.days > 0), `can().stays.${k}: { where, days }, or null when nothing stays`) }
        await new Promise(r => setTimeout(r, 50)); same(await w.seen(), before, 'can() asked the storage'); const room = await p.room(); ok(room === null || room.used >= 0 && (room.free === null || room.free >= 0), `room(): ${show(room)}`)
        return `notices: ${c.notices}`
    },
    async 'write, list, read: the same bytes, on another device too'(w) {
        const p = w.device(), other = w.device(), steps = [], body = 'one ' + '\u0000\u00e9\u{1F48C}'.repeat(50), blob = w.seal(body); same(await all(p), [], 'empty at first')
        const e = await p.write(blob, { progress: (n, of) => steps.push([n, of]) }); entryIsRight(e, p); same(e.size, blob.size, 'the size'); same(steps.at(-1), [blob.size, blob.size], 'progress ends with everything'); ok(steps.every(([n], i) => !i || n >= steps[i - 1][0]), 'progress never goes back')
        const list = await all(other); same(list.map(x => x.id), [e.id], 'the other device sees it'); entryIsRight(list[0], other); same([list[0].size, list[0].version], [e.size, e.version], 'the list says the same as the write')
        const got = await other.read(e.id); ok(got instanceof Blob, 'read() gives a Blob'); same(await text(got), await text(blob), 'the same bytes')
    },
    async 'each saving is a new file that names the one before, and two devices lose nothing'(w) {
        const a = w.device(), b = w.device(), first = await a.write(w.seal('first')), [x, y] = await Promise.all([a.write(w.seal('from a'), { from: first.id }), b.write(w.seal('from b'), { from: first.id })])
        same(new Set([first.id, x.id, y.id]).size, 3, 'three files'); const list = await all(a); same(list.length, 3, 'all three are there'); same(list.filter(e => e.from === first.id).length, a.can().from ? 2 : 0, 'both name the one before, where can().from says that the place holds it'); same(list.find(e => e.id === first.id).from, undefined, 'the first one names none')
        same(await text(await b.read(first.id)), await text(w.seal('first')), 'the first one is as it was')
        await fails('ECANNOT', () => a.write(w.seal('x'), { from: 'letter to Ada' }), 'from is an id, and no word'); same(await w.count(), 3, 'nothing was written by that'); return a.can().from ? 'from is kept' : 'the place does not hold from'
    },
    async 'the place is told no name, no folder and no word about a file'(w) {
        const p = w.device(), e = await p.write(w.seal('one'), { name: 'Quillfeather.pdf', folder: 'Marmalade', words: { for: 'Quillfeather' }, meta: { name: 'Quillfeather' } }); entryIsRight(e, p)
        ok(!/quillfeather|marmalade/i.test(await w.seen()), 'a word about the file reached the storage'); entryIsRight((await all(p))[0], p)
    },
    async 'an id before the write: the same write twice is one file'(w) {
        const p = w.device(), id = await p.newId(); if (id === null) return 'the place gives no ids beforehand'
        ok(typeof id === 'string' && id && id !== await p.newId(), 'each id is new'); const e = await p.write(w.seal('one'), { id }); same(e.id, id, 'the file has the id that was asked for')
        for (const d of [p, w.device()]) same((await d.write(w.seal('one'), { id })).id, id, 'a second time: the file that is there'); same(await w.count(), 1, 'one file')
        for (const d of [p, w.device()]) await fails('ECHANGED', () => d.write(w.seal('other'), { id }), 'the same id for other bytes'); same(await w.count(), 1, 'still one file'); same(await text(await p.read(id)), await text(w.seal('one')), 'and it is the first one')
        await fails('ECANNOT', () => p.write(w.seal('x'), { id: 'letter to Ada' }), 'an id that the place did not give')
    },
    async 'the answer to a write gets lost: never two files, and never a lie'(w) {
        const p = w.device(), id = await p.newId(); let e = null, code = null
        const what = await wrong(w, 'lostAnswer', async () => { try { e = await p.write(w.seal('one'), id === null ? {} : { id }) } catch (x) { ok(x?.name === 'PlaceFault', `not a fault of a place: ${x}`); code = x.code } }); if (what !== 'lostAnswer') return what
        if (e) entryIsRight(e, p); else ok(['EOFFLINE', 'EBUSY'].includes(code), `it says that the line broke, and not ${code}`)
        if (id !== null) { same((await w.device().write(w.seal('one'), { id })).id, id, 'trying again on another device finds it'); same(await ids(p), [id], 'one file') }
        ok(await w.count() <= 1, 'one file at most'); return e ? 'it found the file by itself' : `it says ${code}, and a second try finds the file`
    },
    async 'replace, for lists that merge: only over the version that was read'(w) {
        const a = w.device(), b = w.device(), e = await a.write(w.seal('list 1')); if (a.can().notices === 'none') { await fails('ECANNOT', () => a.replace(e.id, w.seal('list 2'), { if: e.version }), 'it cannot notice, so it does not write over'); return 'it cannot' }
        const n = await a.replace(e.id, w.seal('list 2'), { if: e.version }); entryIsRight(n, a); same(n.id, e.id, 'the same file'); ok(n.version !== e.version, 'a new version'); same(await text(await b.read(e.id)), await text(w.seal('list 2')), 'the other device reads the new one')
        await fails('ECHANGED', () => b.replace(e.id, w.seal('older'), { if: e.version }), 'over a newer one'); for (const o of [undefined, {}, { if: '' }, { if: null }]) await fails('ECANNOT', () => b.replace(e.id, w.seal('blind'), o), `without a version, ${show(o)}`); await fails('ECHANGED', () => b.replace(e.id, w.seal('blind'), { if: '*' }), 'there is no word for: whatever is there')
        same(await text(await a.read(e.id)), await text(w.seal('list 2')), 'none of these changed it'); await b.replace(e.id, w.seal('joined'), { if: n.version }); same(await text(await a.read(e.id)), await text(w.seal('joined')), 'after reading again it works'); same(await w.count(), 1, 'one file')
        await a.remove(e.id); await fails(['ENOTFOUND', 'ECHANGED'], () => b.replace(e.id, w.seal('x'), { if: n.version }), 'a list that is gone'); same(await w.count(), 0, 'and it does not come back')
        if (a.can().notices !== 'refuses-older') return 'it looks first, so two writes in the same moment are not tried'
        const f = await a.write(w.seal('list 1')), both = await Promise.allSettled([a, b].map((d, i) => d.replace(f.id, w.seal('at once ' + i), { if: f.version }))); same(both.map(r => r.status).sort(), ['fulfilled', 'rejected'], 'two in the same moment: one wins'); same(both.find(r => r.status === 'rejected').reason.code, 'ECHANGED', 'and the other one is told'); return 'two in the same moment too'
    },
    async 'only sealed bytes go in'(w) {
        const p = w.device(), e = await p.write(w.seal('one')); await fails('ECANNOT', () => p.write(new Blob(['a letter'])), 'plain bytes'); await fails('ECANNOT', () => p.write(new Blob([])), 'nothing'); await fails('ECANNOT', () => p.replace(e.id, new Blob(['a letter']), { if: e.version }), 'plain bytes over a list')
        await fails('ECANNOT', () => w.bare().write(w.seal('one')), 'a place that cannot tell'); same(await w.count(), 1, 'nothing was written'); same(await text(await p.read(e.id)), await text(w.seal('one')), 'nothing was changed'); ok(!/a letter/.test(await w.seen()), 'the plain bytes never left')
    },
    async 'it touches its own files only, and an id that is none reaches nobody'(w) {
        const p = w.device(), id = await w.foreign(), n = await w.count(); same(await all(p), [], 'a file that is not ours is not in the list')
        for (const [what, x] of [['not ours', id], ['no id', '../about'], ['empty', ''], ['missing', undefined]]) for (const [call, f] of Object.entries({ read: () => p.read(x), replace: () => p.replace(x, w.seal('x'), { if: 'r0' }), bin: () => p.bin(x), remove: () => p.remove(x) })) await fails(['ENOTFOUND', ...call === 'bin' && !p.can().bin ? ['ECANNOT'] : []], f, `${call}, ${what}`)
        same(await w.count(), n, 'it is still there'); ok(!/\.\.\/about|%2Fabout/i.test(await w.seen()), 'a made-up id went out')
    },
    async 'bin with undo, and remove'(w) {
        const p = w.device(), other = w.device(), e = await p.write(w.seal('one')), keep = await p.write(w.seal('two')); let what = 'no bin here'
        if (p.can().bin) {
            const { undo } = await p.bin(e.id); same(await ids(other), [keep.id], 'it is out of the list, on the other device too'); await fails('ENOTFOUND', () => other.read(e.id), 'reading what is in the bin'); await fails('ENOTFOUND', () => p.bin(e.id), 'into the bin twice')
            const back = await undo(); entryIsRight(back, p); same(back.id, e.id, 'undo brings the same file back'); same(await text(await other.read(e.id)), await text(w.seal('one')), 'with its bytes'); what = 'with a bin'
        } else await fails('ECANNOT', () => p.bin(e.id), 'can() said that there is no bin')
        await p.remove(e.id); same(await ids(other), [keep.id], 'removed, and the other file is still there'); await fails('ENOTFOUND', () => other.read(e.id), 'reading what was removed'); await fails('ENOTFOUND', () => p.remove(e.id), 'removing it twice'); return what
    },
    async 'damaged bytes are never given to anybody'(w) {
        const p = w.device(), e = await p.write(w.seal('one')), what = await wrong(w, 'damaged', () => fails('EDAMAGED', () => p.read(e.id), 'damaged')); same(await text(await p.read(e.id)), await text(w.seal('one')), 'and then it is right again'); return what
    },
    async 'full, and too large: said, and nothing is left behind'(w) {
        const p = w.device(), e = await p.write(w.seal('one')), what = await wrong(w, 'full', () => fails('EROOM', () => p.write(w.seal('two')), 'no room')); same(await ids(p), [e.id], 'nothing is left of it')
        const now = await w.seen(); await fails('ETOOLARGE', () => p.write({ size: p.can().largest + 1, arrayBuffer: () => { throw new Error('it was read') }, slice: () => { throw new Error('it was read') } }), 'too large'); same(await w.seen(), now, 'too large: said before anything goes out'); return what
    },
    async 'stopped: said, and nothing is left behind'(w) {
        const p = w.device(), e = await p.write(w.seal('one')), done = () => { const c = new AbortController(); c.abort(); return c.signal }, soon = () => { const c = new AbortController(); setTimeout(() => c.abort(), 80); return c.signal }
        await fails('EABORT', () => p.write(w.seal('x'), { signal: done() }), 'a write that was stopped before'); await fails('EABORT', () => p.read(e.id, { signal: done() }), 'a read that was stopped before'); await fails('EABORT', () => all(p, { signal: done() }), 'a list that was stopped before')
        const what = await wrong(w, 'slow', async () => { await fails('EABORT', () => p.write(w.seal('x'), { signal: soon() }), 'a write that was stopped on the way'); await fails('EABORT', () => p.read(e.id, { signal: soon() }), 'a read that was stopped on the way') })
        await new Promise(r => setTimeout(r, 700)); same(await ids(p), [e.id], 'nothing is left of it'); same(await w.count(), 1, 'also not under another name'); return what
    },
    async 'no connection: said, and it works again after it'(w) {
        const p = w.device(), e = await p.write(w.seal('one')), what = await wrong(w, 'offline', async () => { for (const [call, f] of Object.entries({ read: () => p.read(e.id), list: () => all(p), write: () => p.write(w.seal('x')), remove: () => p.remove(e.id) })) await fails('EOFFLINE', f, call) })
        same(await ids(p), [e.id], 'nothing changed'); same(await text(await p.read(e.id)), await text(w.seal('one')), 'and it can be read'); return what
    },
    async 'signed out: every call says so, and can() too'(w) {
        const p = w.device(), e = await p.write(w.seal('one')), what = await wrong(w, 'signedOut', async () => { for (const [call, f] of Object.entries({ read: () => p.read(e.id), list: () => all(p), write: () => p.write(w.seal('x')), replace: () => p.replace(e.id, w.seal('x'), { if: e.version }), bin: () => p.bin(e.id), remove: () => p.remove(e.id) })) await fails('ESIGNEDOUT', f, call); same(p.can().write, false, 'can().write') })
        same(await w.count(), 1, 'nothing changed'); return what
    },
    async '510 files come page by page, without content'(w) {
        const p = w.device(); await w.fill(510); const pages = []; for await (const page of p.list()) pages.push(page); const list = pages.flat(); same(list.length, 510, 'all of them'); same(new Set(list.map(e => e.id)).size, 510, 'each one once'); list.forEach(e => entryIsRight(e, p)); return `${pages.length} pages`
    }
}
export const CHECKS = Object.entries(checks).map(([name, run]) => ({ name, run }))
export async function run(name, world) { return await checks[name](world) ?? 'all of it' }

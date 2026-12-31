/* drive-step.mjs: brings a persona in step with its file in Google Drive (Issues__Send #605 piece E, #866 step 2): at a press on /login/drive/, and by itself after something was sent, on the pages that may reach Google.
 * Nothing that a person does while it runs is lost: what comes back from Drive is put beside what is here at that moment, and never over it.
 *
 *   mineNow(t, account)               this persona as a file
 *   step(t, account)                  reads Drive's file, joins it with this one, writes it if something is new, and keeps the result here. One at a time for each persona, in all tabs
 *   follow({ google, place })         by itself, on /send/ and wherever its box is: when the page opens and somebody is signed in, and after each send. It says on the page if Drive does not have it, with a press to try again */
import { h, button } from './ui.js'
import { current, list, rename, setDrive, setLook, RING, REMOVED, STEPPED } from './accounts.mjs'
import { db, done, ask, keysIn, contactsIn } from './identity-store.mjs'
import { isOn, isAhead, lastStep, stateOf, whoIs } from './in-step.mjs'

const REST = 60 * 1000          // a page that opens looks at Drive at most once a minute, when nothing is new here
const parse = (text, none) => { try { return JSON.parse(text) ?? none } catch { return none } }
const entriesOf = a => parse(a.storage.getItem(RING), {}).entries ?? [], goneOf = a => parse(a.storage.getItem(REMOVED), [])

export async function tools(google) {
    const [own, F, D, { loadApi }] = await Promise.all([import('./google-identity.mjs'), import('./identity-file.mjs'), import('./drive-identity.mjs'), import('./api.js')])
    return { google: { ...google, ...own }, F, D, send: await loadApi() }
}
export async function mineNow(t, account) {
    return t.F.write({ send: t.send, account, keys: await keysIn(account.keys), contacts: await contactsIn(account.keys).catch(() => []), ring: { entries: entriesOf(account) }, removed: goneOf(account) })
}

/** Half a key here (it encrypts, but has no key that signs and no card yet) takes its other half from Drive's file before anything is written, and is made whole here only when Drive has none. Else two devices give out
 *  two cards for one key, with two numbers to compare. Drive is read for it only when a key is half: once for each. */
async function whole(t, account) {
    if (!(await keysIn(account.keys)).some(k => !k.until && !k.before && !(k.signingKey && k.card))) return
    const { text } = await t.google.readIdentity(account.drive.fileId), theirs = text.trim() ? (await t.F.read({ send: t.send, text })).keys : []          // a file that read() refuses stops it here: nothing is made or written
    await (await import('./persona-save.mjs')).completeKeys(t.send, account.keys, theirs)
}

/** What Drive gives, put beside what is here now. before: what was here when it was asked. New or changed here since then: this browser's stays. Gone there: it goes here, unless it was changed here since. */
export function beside(here, before, got, keyOf, gone) {
    const was = new Map(before.map(x => [keyOf(x), JSON.stringify(x)])), theirs = new Map(got.map(x => [keyOf(x), x])), out = []
    for (const x of here) { const k = keyOf(x), touched = was.get(k) !== JSON.stringify(x); if (touched) out.push(x); else if (theirs.has(k)) out.push(theirs.get(k)); theirs.delete(k) }
    for (const [k, x] of theirs) if (!was.has(k) && !gone(k)) out.push(x)          // it was here and is not any more: removed here in the meantime
    return out
}
async function keep(t, account, file, before) {
    const got = await t.F.read({ send: t.send, text: await t.F.asText(file) }), d = await db(account.keys, true)          // only what read() gives back of it (security round 250). The keys are this browser's, never Drive's
    try {
        const tx = d.transaction('contacts', 'readwrite'), c = tx.objectStore('contacts'), here = await ask(c.getAll()), next = beside(here, before.contacts, got.contacts, x => x.fingerprint, () => false), stay = new Set(next.map(x => x.fingerprint))
        for (const x of here) if (!stay.has(x.fingerprint)) c.delete(x.fingerprint)
        for (const x of next) c.put(x)
        await done(tx)
    } finally { d.close() }
    // from here on in one go, with no wait: another tab cannot write in between
    const gone = goneOf(account), marks = new Map([...got.removed, ...gone].map(r => [JSON.stringify([r.list, r.id, r.was ?? null]), r])), left = new Set(gone.filter(r => r.list !== 'contacts').map(r => r.id))
    account.storage.setItem(RING, JSON.stringify({ version: 1, entries: beside(entriesOf(account), before.entries, [...got.sent, ...got.other], e => e.id, id => left.has(id)) }))
    account.storage.setItem(REMOVED, JSON.stringify([...marks.values()]))
    return got
}
const one = (id, f) => navigator.locks ? navigator.locks.request('send.sgit.ai.step.' + id, f) : f()
const fresh = id => { const a = current(); return a?.id === id && a.drive ? a : null }          // not ended, not changed to another, and still kept in Drive

export const step = (t, { id }) => one(id, async () => {
    const account = fresh(id); if (!account) return null
    await whole(t, account)
    const fileId = account.drive.fileId, last = lastStep(account), before = { entries: entriesOf(account), contacts: await contactsIn(account.keys) }, me = whoIs(account), sum = await stateOf(account)
    // the name and the look: the one that was changed. Not changed here since the last time: Drive's, which another device may have changed
    const r = await t.D.sync({ send: t.send, google: t.google, mine: await mineNow(t, account), fileId, theirName: !!last && last.who === me })
    const now = fresh(id); if (now?.drive.fileId !== fileId) return null
    const got = await keep(t, now, r.file, before); setDrive(id, { fileId, revision: r.revision })
    if (last?.who === me && whoIs(fresh(id)) === me) { if (got.identity.name && got.identity.name !== account.name) rename(id, got.identity.name); if (got.identity.look) { const { tidyLook, letters } = await import('./persona-look.mjs'); const { lang } = account.look ?? {}; setLook(id, tidyLook({ ...lang && { lang }, ...got.identity.look }), letters(got.identity.name)) } }
    const after = fresh(id), quiet = JSON.stringify(entriesOf(after)) === JSON.stringify([...got.sent, ...got.other]) || await sameSet(after, got)
    after.storage.setItem(STEPPED, JSON.stringify({ at: new Date().toISOString(), sum: quiet ? await stateOf(after) : sum, who: whoIs(after) }))          // something came in while it ran: then it is not in Drive yet, and the next time takes it
    return { ...r, more: !quiet }
})
/** Is what is here what Drive has now? In any order. */
async function sameSet(a, got) {
    const text = (l, k) => JSON.stringify([...l].sort((x, y) => k(x) < k(y) ? -1 : 1)), c = x => ({ name: x.name, fingerprint: x.fingerprint, compared: x.compared ?? null, created: x.created ?? null })
    return text(entriesOf(a), e => e.id) === text([...got.sent, ...got.other], e => e.id) && text((await contactsIn(a.keys)).map(c), x => x.fingerprint) === text(got.contacts.map(c), x => x.fingerprint)
}

export function follow({ google, place }) {
    const line = h('p', { id: 'step-says', class: 'progress', role: 'status' }); place.after(line)
    let busy = false, again = false, t = null
    const say = (text, ...more) => line.replaceChildren(...text ? [text, ...more.flatMap(x => [' ', x])] : [])
    const press = (words, f) => button(words, f, 'secondary', { id: 'step-again' })
    async function run(sent) {
        const a = current(); if (!isOn(a)) return
        if (!google.isSignedIn()) { if (sent) say('Your persona in Google Drive does not have this yet.', press('Connect Google Drive', () => { google.signIn({}).then(() => run(true), e => { if (e.why !== 'again') say(e.message, press('Connect Google Drive', () => run(true))) }) })); return }
        if (busy) { again ||= sent || 'quiet'; return }
        busy = true; if (sent) say('Bringing it in step with your Google Drive…')
        try { t ??= await tools(google); const r = await step(t, a); if (r?.more) again ||= 'quiet'; say(sent ? 'Your persona in Google Drive has it too.' : '') }
        catch (e) {
            if (e.code === 'EKEYS') say(e.message, h('a', { href: '/login/drive/' }, 'Choose there'))
            else say(`Your persona in Google Drive is not in step: ${e.message}`, press('Try again', () => run(true)))
        }
        finally { busy = false; if (again) { const was = again; again = false; setTimeout(run, 0, was === true) } }
    }
    const opened = async () => { const a = current(); if (google.isSignedIn() && isOn(a) && (Date.now() - Date.parse(lastStep(a)?.at ?? 0) > REST || await isAhead(a))) run(false) }
    document.addEventListener('send-result', () => run(true)); google.onChange(opened)
    document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'hidden' && !busy && google.isSignedIn() && isOn(current()) && await isAhead(current())) run(false) })          // how a file was handed over is chosen after it was sent
    google.ready.then(opened)
}

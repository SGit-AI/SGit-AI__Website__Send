/* page.mjs: /feedback/ (Issues__Send #228). Two things on one page, and nothing on any other: setting feedback up on this device, from the
 * picture that its reader gave (handed over by /secret/ or the home box in a note of this tab), and writing a message, signed by this
 * device and encrypted for the reader, into the lane. The policy of this page lets it write to that one address, and nowhere else.
 * The button on the other pages (button.mjs) only leads here, with the path of the page it was on. */
import { drawer } from './framed.mjs'          // first: in a frame of another site nothing after it runs
import { loadApi } from '../app/api.js'
import { $, h, button, copy, status } from '../app/ui.js'
import { current, start, list, prefix, use, startNext, HERE, TAB } from '../app/accounts.mjs'
import { NAMES } from './names.js'
import { myKeys } from '../app/keystore.js'
import { firstKey } from '../app/mykey.js'
import { takeNote } from '../secret/pass-on.mjs'
import { given, filesIn, mayHold, fromData } from '../secret/given.mjs'
import * as U from './setup.mjs'
import * as E from './envelope.mjs'
import { reachable } from './reachable.mjs'
import * as A from './answers.mjs'
import { AGENTS, OWNER, agentOf, keysOf } from './to.mjs'
import * as R from './review.mjs'
import { asksForm, briefCard, saidWords } from './asks.mjs'
import { oneLine, lines } from '../briefing/reply.mjs'          // one rule for the words that come from another page, there and here (#848)

const tell = what => window.parent.postMessage(what, location.origin)
if (drawer) addEventListener('keydown', e => { if (e.key === 'Escape') tell('fb-close') })
/** The vault with the answers is read at one address, which the policy of this page names. A redirect would lead out of that, so it is refused (security, 29 December). */
const fetched = window.fetch.bind(window), READ = `${U.HOSTS[0]}/api/vault/read/`; window.fetch = (at, how) => String(at?.url ?? at).startsWith(READ) ? fetched(at, { ...how, redirect: 'error' }) : fetched(at, how)
if (!drawer) { const n = new URLSearchParams(location.search).get('for') ?? ''; if (/^[0-9a-f]{32}$/.test(n)) {          // opened by notHere() of another persona: this window has its own now, before anything is loaded, and says which
    const line = new BroadcastChannel('send.sgit.ai.messages'), as = current()?.id ?? '', url = location.href
    /** It came late, and a new tab begins as before by then: the page that opened it names the persona that was pressed, once (cl-1.send.qa). Only one of this browser, and never in place of one that lives only in this tab. */
    line.onmessage = e => { if (e.data?.turn !== n) return; line.close(); const to = e.data.to; if (to === as || sessionStorage.getItem(TAB) || !list().some(a => a.id === to)) return; const was = localStorage.getItem(HERE); use(to); was ? localStorage.setItem(HERE, was) : localStorage.removeItem(HERE); location.replace(url) }
    line.postMessage({ taken: n, as }); setTimeout(() => line.close(), 20_000)
} }
const box = $('#feedback'), send = await loadApi(), params = new URLSearchParams(location.search), at = params.get('on') ?? '/'
const on = /^\/(?!\/)[A-Za-z0-9/_.-]{0,200}$/.test(at) ? at : '/'
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
const DB = 'feedback', FIRST = 'send.sgit.ai.feedback-sent'
/** The one who reads, and the lane: this page writes to nobody else. The name is ours, never the one in a picture. key and signs: the whole SHA-256 of the two public keys in site/keys/cl-1.send.design.json of Site__Agent__Conductor; the short form, their first 16 letters, is only for the screen.
 *  lane, answers: the lane and the vault of answers of this reader, and of no other; from: the number that its answers stand above. agents: our agents are written to on this way (to.mjs).
 *  Two while it changes (the switch to cl-2.send.feedback, #963): a browser stays with the one of its picture until it gets a new one. On one line: the tests put a made-up reader in its place (tests/reader.mjs). */
const READERS = [{ name: 'cl-2.send.feedback', key: 'sha256:ba1ad58603de95b717dc319118a3028a92dfd80affff4c72656604facba03aa3', signs: 'sha256:6b6560fdc952b777f218d3ed4f27b35932c5b6bea468d0e36dcb3d837ed8250e', lane: '2jf9zxr7', answers: '6p3bxsyt', from: 1000, agents: true }, { name: 'cl-1.send.design', key: 'sha256:b51ec0789d5c8baad0cc2a9716e83bc5bc76227baa0214a82aa93cf742d45465', signs: 'sha256:b343d4491b820de2ac04863ebb07277976a24edc28ffb73acbe559fbf384079d', lane: 'lryfuxhaazw6', answers: 'fiyd2udj', from: 0, agents: false }]
const ENDPOINT = 'https://dev.send.sgraph.ai', ONLY = `This page writes only to ${READERS[0].name}`
/** setup: what read() gave. The reader of READERS that it belongs to; with another reader, or the lane or the answers of another one, it throws. */
const wholeOf = async key => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', key)))].map(b => b.toString(16).padStart(2, '0')).join('')}`
async function readerOf({ to, endpoint, vault, read }) {
    const key = await wholeOf(to.encryptKey), signs = await wholeOf(to.signKey), r = READERS.find(r => r.key === key && r.signs === signs)
    if (!r) throw new Error(`${ONLY}, and this picture is for another reader: ${to.fingerprint}. Nothing was kept or changed.`)
    if (endpoint !== ENDPOINT || vault !== r.lane || read && !read.endsWith(':' + r.answers)) throw new U.SetupError('host')
    return r
}

/** The device's own key for signing, in the account's database: made once, never taken out. */
function db(name) { return new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(DB); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }) }
const ask = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error) })
/** The key of this device for answers (answers.mjs): made once, beside the one that signs, and never taken out. */
async function answerKeys(account) {
    const d = await db(account.keys + '.feedback'), at = mode => d.transaction(DB, mode).objectStore(DB)
    try { let k = await ask(at('readonly').get('answers-keys')); if (!k) { k = await A.makeKeys(); await ask(at('readwrite').add(k, 'answers-keys')).catch(async () => { k = await ask(at('readonly').get('answers-keys')) }) } return k } finally { d.close() }
}
async function signer(account, make = false) {
    const d = await db(account.keys + '.feedback')
    try {
        let k = await ask(d.transaction(DB).objectStore(DB).get('signer'))
        if (!k && make) { k = await E.makeSigner(); await ask(d.transaction(DB, 'readwrite').objectStore(DB).put(k, 'signer')) }
        return k ?? null
    } finally { d.close() }
}
/** The pictures themselves, so that a press shows one large, and so that the next message keeps its pictures from page to page (issue 848). In the same database, encrypted with a key that never comes out of it. */
async function pictureStore(account) {
    const run = async (mode, f) => { const d = await db(account.keys + '.feedback'); try { return await ask(f(d.transaction(DB, mode).objectStore(DB))) } finally { d.close() } }
    let key = await run('readonly', s => s.get('pictures-key')); if (!key) { key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await run('readwrite', s => s.put(key, 'pictures-key')) }
    const bound = name => new TextEncoder().encode(`send.sgit.ai feedback picture ${name}`)
    return {
        async put(name, { type, bytes }) { const iv = crypto.getRandomValues(new Uint8Array(12)); const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bound(`${name} ${type}`) }, key, bytes); await run('readwrite', s => s.put({ type, iv, data }, 'pic ' + name)) },
        async get(name) { const r = await run('readonly', s => s.get('pic ' + name)); return r ? { type: r.type, bytes: new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: r.iv, additionalData: bound(`${name} ${r.type}`) }, key, r.data)) } : null },
        drop: name => run('readwrite', s => s.delete(IDBKeyRange.bound('pic ' + name, 'pic ' + name + '\uffff'))),
    }
}
/** For whom a message is, and to what question: what a page of Admin asked for (button.mjs). Words only, each with a limit, on one line; null when it has another form. */
function asked(d) {
    if (d?.fb === 'about' && 'picture' in d) return pictureFor(d)
    if (d?.fb !== 'about' || !/^[a-z0-9][a-z0-9.@-]{0,79}$/.test(d.to ?? '') || !oneLine(d.title ?? '', 300) || !/^([0-9a-f]{64})?$/.test(d.seen ?? '') || !/^((waiting|review) \d{1,3})?$/.test(d.item ?? '')) return null
    const text = lines(d.text) ? d.text : ''; return { re: { to: d.to, ...d.title && { title: d.title }, ...d.seen && { seen: d.seen }, ...d.item && { item: d.item } }, text }
}
/** A picture closed for one of our agents, from the box that sends (#963). Only from a real press; the picture whole, as envelope.mjs
 *  checks it where it is read; the agent only from reachable.mjs, by the whole fingerprint, and its name from there (security). Else null. */
function pictureFor(d) {
    if (Object.keys(d).sort().join() !== 'agent,fb,picture,trusted' || d.trusted !== true || typeof d.agent !== 'string') return null
    const p = d.picture, agent = reachable(d.agent)
    if (!agent || !p || Object.keys(p).sort().join() !== 'bytes,type' || !(p.bytes instanceof Uint8Array) || p.bytes.length > E.LIMITS.image || !E.picture({ type: p.type, data: E.b64(p.bytes) })) return null
    return { agent: { name: agent.name, fingerprint: agent.fingerprint }, picture: { type: p.type, bytes: p.bytes } }
}
/** When a part of this page is not there any more, because Send was renewed while the page stood open: what to do, and not the name of a file. What was written is kept, encrypted, and is there again. */
const plainly = e => /^(QuotaExceededError|NS_ERROR_DOM_QUOTA_REACHED)$/.test(e?.name ?? '') ? 'This browser has no room left. Take something out of the list What you sent, then try again.' : /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(e?.message ?? '') ? 'Send was renewed while this page was open. Load the page again: your words stay here.' : e.message
/** What stands before the words, so that the signature covers it: for whom, to which question, and which file that question was read from. */
const headOf = re => re ? [`For: ${re.to}`, re.title && `Answer to: ${re.title}`, re.seen && `In decisions.json with the SHA-256 ${re.seen}${re.item ? `, ${re.item}` : ''}`].filter(Boolean).join('\n') + '\n\n' : ''
/** The step of a review, for the one who reads and tells the agent; to an agent itself it goes as a field (lane.mjs). */
const stepHead = m => { const s = R.stepOf(m.step); return s ? `For: ${s.agent}\nReview: ${s.step} (${s.workflow}: ${s.title})\n\n` : '' }
const forWords = re => `For ${re.to}${re.title ? `. Answer to: ${re.title}` : ''}`
const keptOf = account => { try { return JSON.parse(account.storage.getItem(U.KEY)) } catch { return null } }

/** "Set up feedback on this device?": the reader, and one press that also starts an account of this browser when there is none. The key of the reader is folded: nobody can judge it by looking (issue 653). */
async function offer(setup) {
    const says = h('p', { class: 'progress', role: 'status', id: 'fb-says' }), { name: who } = await readerOf(setup), was = current() && keptOf(current()), other = !!was && was.to?.fingerprint !== setup.to.fingerprint, change = other || !!was && was.token !== setup.token
    const yes = button(other ? 'Change it' : change ? 'Use the new picture' : 'Set it up', async () => {
            try {
                let account = current()
                if (account && !account.keys) return status(says, 'A persona of this tab cannot keep the key of this device. Start a persona that stays, in the User area, and give the picture again.', 'error')
                const fresh = !account; if (fresh) { start('never', { name: (await import('../app/made-up-name.mjs')).madeUpName() }); account = current() }          // with a made-up name, as in the user area
                await signer(account, true); if (other && !fresh) { const m = await memory(account), r = READERS.find(r => r.key.startsWith(was.to.fingerprint) && r.lane === was.vault); await firstWay(m); if (r) await m.setWay(r.answers, { sign: was.to.sign }) }          // what the reader of before still has to say is asked for too
                account.storage.setItem(U.KEY, U.kept(setup)); localStorage.setItem(U.ON, '1')
                if (fresh) return location.reload()          // the modules of this page asked who one is before there was an identity: its keys are found from the next load on
                write(account)
            } catch (e) { status(says, plainly(e), 'error') }
        }, change ? 'secondary' : '', { id: 'fb-yes' }), no = button('No', () => { box.replaceChildren(h('p', {}, change ? 'Nothing was changed.' : 'Nothing was kept.')) }, change ? '' : 'secondary', { id: 'fb-no' })
    box.replaceChildren(h('h2', {}, other ? `Change it to ${who}?` : change ? 'Use this new picture from now on?' : 'Set up feedback on this device?'),
        other ? h('p', { id: 'fb-was' }, 'This device is set up for another reader: ', h('strong', {}, was.to?.label || 'a reader with no name'), ', with the key ', h('code', {}, String(was.to?.fingerprint ?? '')), '.') : change ? h('p', { id: 'fb-was' }, 'The reader and the lane stay the same. Only the access to the lane is another one.') : '',
        h('p', { id: 'fb-to' }, 'What you write goes to ', h('strong', {}, who), ', who reads the messages for this site, and to nobody else. It is encrypted for this key alone: ', h('code', { id: 'fb-key' }, setup.to.fingerprint), '.'),
        h('p', { class: 'row-actions' }, ...change ? [no, ' ', yes] : [yes, ' ', no]), says,
        h('details', { class: 'under' }, h('summary', {}, 'About this'), h('p', {}, current() ? 'It is kept in a persona of this browser.' : 'This starts a persona of this browser, with one press, and keeps it there.')))
    ;(change ? no : yes).focus?.()
}

// ---------- what was sent, and what is not sent yet ----------
/** Kept in this browser, in the storage of this identity, encrypted with the key of this identity (Dinis, issue 653), so that nobody has to wonder where their words went:
 *  { sent: [the messages], draft }, the newest first. Nothing of it is in the storage as text. */
const KEPT = 'send.sgit.ai.feedback-kept.2', WAYS = 'send.sgit.ai.feedback-ways', OLD = 'send.sgit.ai.feedback-kept', MOST_SENT = 100, MOST = 5, GONE = 100
/** The history has a name of its own since v0.2.74 (cl-1.send.qa, 31 December 2026). A tab of v0.2.73 or before still writes under OLD, and when it could not open the
 *  history it writes its empty list there: so what stands under OLD is never trusted alone. It is joined into this one, by the id of each message, and then taken away,
 *  so that no second copy stays. What a person took away here ("gone", the last 100 ids) stays away, also when an old tab brings it back. */
/** What this tab is sending now. Its own copy stands until that is over: another tab may still have it as failed, from the time before "Send again" (cl-1.send.qa 0011). */
const POSTING = new Set()
const FURTHER = { sending: 1, failed: 2, server: 3 }, further = (x, y) => (FURTHER[y.state] ?? 0) > (FURTHER[x.state] ?? 0) ? y : x          // the same message twice: the one that got further, with its steps (cl-1.send.qa 0007)
const join = (a, b) => {
    const gone = new Set([...a.gone ?? [], ...b.gone ?? []]), theirs = new Map((b.sent ?? []).map(m => [m.id, m])), ids = new Set(a.sent.map(m => m.id))
    return { ...b, ...a, draft: a.draft || b.draft || '', gone: [...gone].slice(-GONE), sent: [...a.sent.map(m => theirs.has(m.id) ? further(m, theirs.get(m.id)) : m), ...(b.sent ?? []).filter(m => !ids.has(m.id))].filter(m => !gone.has(m.id)).sort((x, y) => (y.at ?? 0) - (x.at ?? 0)),
        answers: [...(b.answers ?? []).filter(x => !(a.answers ?? []).some(y => y.n === x.n)), ...a.answers ?? []], picked: { ...b.picked, ...a.picked }, said: { ...b.said, ...a.said } }
}
let memoryChanged = () => {}
async function memory(account) {
    let key = null, ends = false; const get = name => { try { return account.storage.getItem(name) } catch { return null } }, raw = get(KEPT), old = get(OLD)
    /** With each key of this persona, the one that opened it last first: a key that came later stands before the others in the list, and what was kept is still closed with an older one (Dinis lost sight of his messages so, 31 December 2026). */
    const opened = async text => { const bytes = send.secret.fromText(text); for (const k of [key, ...await myKeys.list()].filter(Boolean)) try { const got = JSON.parse((await send.secret.open(bytes, { privateKey: k.privateKey })).text); key = k; ends ||= !!k.until; return got } catch { /* the next key */ } throw new Error('no key of this persona opens it') }
    let has = { sent: [], draft: '' }, lost = false, moved = false, keepOld = false, last = Promise.resolve()
    /** The key is gone. What it closed stays beside the new list, closed, and is not written over: a key can come back from its backup. Two places for it; true only when it stands
     *  in one of them now, so that nothing is taken away that was not kept (cl-1.send.conductor). */
    const ASIDE = [KEPT + '.before', KEPT + '.before.2']
    const before = text => { for (const at of ASIDE) { if (get(at) === text) return true; if (!get(at)) try { account.storage.setItem(at, text); return get(at) === text } catch { return false } } return false }
    if (raw) try { has = { ...has, ...await opened(raw) } } catch { lost = true; before(raw) }
    if (old) try { has = join(has, { sent: [], ...await opened(old) }); moved = true } catch { if (!raw) lost = true; if (before(old)) moved = true; else keepOld = true }          // no key opens it: it stays aside, closed, and comes back with its key; only then is the old name free. With no room aside, it stays where it is
    const freed = []          // what stood aside and is joined now: taken away only after the list that holds it is saved (cl-1.send.conductor)
    for (const at of ASIDE) if (get(at)) try { has = join(has, { sent: [], ...await opened(get(at)) }); lost = false; moved = true; freed.push(at) } catch { /* still closed */ }
    /** What is kept from now on is closed with a key that stays: never with one for one exchange, which is deleted after its day, and the history with it. */
    if (!key || key.until) key = (await myKeys.list()).find(k => !k.until) ?? await firstKey(send); const { publicKey } = await send.keys.readPublicKey(key.publicText)
    /** What somebody has begun in another tab: the words, the pictures, the pages and to what it answers. This tab writes the whole list each time, so with nothing begun here it leaves that as it is, or an empty box would take a
     *  draft away. mine: what was begun here, to know it when another tab writes it back. */
    const BEGUN = ['draft', 'next', 'pages', 're'], begunIn = h => JSON.stringify([h.draft || '', (h.next ?? []).map(p => p.name)]), NONE = begunIn({}), mine_ = new Set([begunIn(has)]); let theirs = null
    const begunThere = h => { const k = begunIn(h); theirs = k === NONE || mine_.has(k) ? null : Object.fromEntries(BEGUN.filter(f => h[f] !== undefined).map(f => [f, h[f]])) }, whole = () => { const k = begunIn(has); if (k !== NONE) { mine_.add(k); if (mine_.size > 50) mine_.delete(mine_.values().next().value) } return k === NONE && theirs ? { ...has, ...theirs } : has }
    /** One after another, so that a slow write never takes the place of a newer one. Once the history is under its own name, the old name is taken away. */
    /** A full browser (#848): behind, the history that stands here is not in the storage yet; left, what is not kept of the ways. Both stay in this page, which says so (full.mjs) and tries again as soon as something was taken
     *  out, in this tab or another one. was: it happened in this tab, so another tab can have a list without what was written here. */
    const left = {}, noRoom = e => e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED', full = () => behind || Object.keys(left).length > 0; let behind = false, was = false, told = false, soon = 0
    const say = () => { if (full() !== told) { told = !told; import('./full.mjs').then(m => told ? m.tell() : m.gone()).catch(() => {}) } }, notKept = e => { console.warn('not kept', e.code ?? e.name); return noRoom(e) }
    const again = () => { clearTimeout(soon); if (full()) soon = setTimeout(async () => { for (const id of Object.keys(left)) await setWay(id, {}); if (behind) await save({}) }, 200) }
    addEventListener('storage', e => { if ((e.newValue?.length ?? 0) < (e.oldValue?.length ?? 1)) again() }); addEventListener('visibilitychange', () => { if (!document.hidden) again() })
    const put = async text => account.storage.setItem(KEPT, send.secret.toText(await send.secret.seal({ text, endsAt: null, opens: 'person', to: publicKey })))
    /** No room for this list: then the one that is kept, without what was forgotten here. It is shorter, so it fits, and what somebody forgot does not come back when the page is loaded again (cl-2.send.qa, #848). */
    const forgotten = async () => { const gone = new Set(has.gone ?? []); if (!gone.size || !get(KEPT)) return; const at = await opened(get(KEPT)), sent = at.sent.filter(m => !gone.has(m.id)); if (sent.length < at.sent.length) await put(JSON.stringify({ ...at, sent, gone: [...new Set([...at.gone ?? [], ...gone])].slice(-GONE) })) }
    const save = change => { Object.assign(has, change); has.sent = has.sent.slice(0, MOST_SENT); const text = JSON.stringify(whole()); return last = last.then(async () => {
        try { await put(text) } catch (e) { if (notKept(e)) { behind = was = true; say(); await forgotten().catch(() => { /* it stays as it was */ }) } return false }
        behind = false; say(); try { if (get(OLD) && !keepOld) account.storage.removeItem(OLD); for (const at of freed.splice(0)) account.storage.removeItem(at) } catch (e) { notKept(e) } return true }) }          // true: it is kept
    /** Messages can be open in two tabs: what the other one wrote is taken over, or a draft here would put an old list back over it. The draft here stays.
     *  What a tab of before writes under the old name is joined in, never put in the place of this list, and kept under the new name at once. */
    addEventListener('storage', async e => {
        const mine = name => e.key === name || e.key?.endsWith(`${account.id}/${name}`)
        if (!e.newValue || !(mine(KEPT) || mine(OLD))) return
        try {
            const new_ = await opened(e.newValue)
            if (mine(OLD)) { const draft = has.draft; has = Object.assign(has, join(has, { sent: [], ...new_ })); if (draft) has.draft = draft; keepOld = false; memoryChanged(); save({}); return }          // the words here stay; with none here, the old tab's
            begunThere(new_); const gone = new Set([...has.gone ?? [], ...new_.gone ?? []]), going = has.sent.filter(m => (m.state === 'sending' || was) && !new_.sent.some(x => x.id === m.id) && !gone.has(m.id)); has.sent = [...going, ...new_.sent.map(m => { const mine = has.sent.find(x => x.id === m.id); return !mine ? m : POSTING.has(m.id) || mine.state === 'sending' && m.state === 'sending' ? mine : further(m, mine) })]; has.gone = [...gone].slice(-GONE); if (was) has.sent = has.sent.sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, MOST_SENT)
            const had = new Set((has.answers ?? []).map(a => a.n)), newer = f => (new_[f]?.at ?? 0) > (has[f]?.at ?? 0) ? new_[f] : has[f]
            Object.assign(has, { read: has.read ?? new_.read, last: Math.max(has.last ?? 0, new_.last ?? 0), looked: newer('looked'), looks: newer('looks'), answers: [...has.answers ?? [], ...(new_.answers ?? []).filter(a => !had.has(a.n))].slice(-200), got: [...new Set([...has.got ?? [], ...new_.got ?? []])] })          // and the answers that it got: joined, because each tab can know some that the other does not
            has.picked = { ...has.picked, ...new_.picked }; has.said = { ...has.said, ...new_.said }; memoryChanged()
            if (was && has.sent.some(m => !new_.sent.some(x => x.id === m.id)) || new_.sent.some(m => m.state !== 'server' && has.sent.find(x => x.id === m.id)?.state === 'server')) save({})          // a tab from before a release wrote an older state over it: what arrived is kept again. That tab does not answer, so it ends here (cl-1.send.qa)
        } catch { /* of another key */ }
    })
    if (moved || ends) save({})          // joined from the old name, or opened with a key that ends: kept at once under the new name with one that stays, also when nobody writes (cl-1.send.qa)
    /** One message as it is kept now, also when this tab has not heard yet what another one wrote. */
    const kept = async id => { try { return (await opened(get(KEPT))).sent.find(m => m.id === id) } catch { return null } }
    /** For each vault of answers that this browser reads: { read, the key; last, the number of the last answer from there; sign, who signs them }. Closed as the history is, and in a place of its own, because a tab from before
     *  this release writes its whole list back and knows nothing of these. */
    const ways = async () => { let w = {}; try { w = await opened(get(WAYS)) ?? {} } catch { /* none yet */ } for (const id of Object.keys(left)) w[id] = { ...w[id], ...left[id] }; return w }
    const setWay = (id, change) => last = last.then(async () => { try { const w = await ways(); w[id] = { ...w[id], ...change }; account.storage.setItem(WAYS, send.secret.toText(await send.secret.seal({ text: JSON.stringify(w), endsAt: null, opens: 'person', to: publicKey }))); for (const x of Object.keys(left)) delete left[x]; say(); return true } catch (e) { if (notKept(e)) { left[id] = { ...left[id], ...change }; say() } return false } })
    return { has, save, lost, kept, ways, setWay, full }
}
/** A picture as the lane takes it: without what a phone writes into it, its place, its time and the phone, as on /send/; and one that is too large is made smaller. Both here in the browser. What cannot be cleaned is drawn again, which leaves only the picture. */
const TAKEN = ['image/png', 'image/jpeg', 'image/webp']
async function fit(file) {
    if (file.type === 'image/png' && file.size > E.LIMITS.image && await (await import('../secret/photo-data.mjs')).carries(file)) throw new Error('This picture has files in it and is larger than 1.75 MB, the most that a message takes. Made smaller, it would lose them. Send it on the page Send.')
    if (TAKEN.includes(file.type) && file.size <= E.LIMITS.image) { const r = await (await import('../secret/photo-data.mjs')).strip(file).catch(() => null), clean = r?.carries ? file : r && !r.unchanged ? r.removed?.length ? r.blob : file : null; if (clean) return { type: file.type, bytes: new Uint8Array(await clean.arrayBuffer()) } }
    const map = await createImageBitmap(file).catch(() => { throw new Error('This is not a picture that this browser can read.') }), c = document.createElement('canvas')
    for (const longest of [4000, 3200, 2600, 1600]) {
        const k = Math.min(1, longest / Math.max(map.width, map.height)); c.width = Math.round(map.width * k); c.height = Math.round(map.height * k); c.getContext('2d').drawImage(map, 0, 0, c.width, c.height)
        const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)); if (b && b.size <= E.LIMITS.image) { map.close(); return { type: b.type, bytes: new Uint8Array(await b.arrayBuffer()) } }
    }
    throw new Error('This picture is too large, also when we make it smaller.')
}

/** A small copy of a picture, for the conversation: the whole one is not kept. */
async function small(image) {
    const map = await createImageBitmap(new Blob([image.bytes], { type: image.type })), k = Math.min(1, 240 / Math.max(map.width, map.height)), c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(map.width * k)); c.height = Math.max(1, Math.round(map.height * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(map, 0, 0, c.width, c.height); map.close(); return c.toDataURL('image/jpeg', .6)
}

/** The small copies are kept as text. The policy of this page shows a picture from this site or from an address that this browser made (blob:), and never from text (data:), so each gets such an
 *  address when it is drawn. where: 'log' or 'next'; what was drawn there before gives its addresses back. */
const made = { log: [], next: [] }
const fresh = where => { const old = made[where]; made[where] = []; if (old.length) setTimeout(() => old.forEach(u => URL.revokeObjectURL(u)), 5000) }          // not at once: a large one may still be loading when the next drawing takes its place
function shownFrom(where, text) { const u = URL.createObjectURL(fromData(text) ?? new Blob()); made[where].push(u); return u }

/** The conversation with the one who reads (issue 654): what one sent, each with what is known of it, and the box to write in. A message is
 *  { id, at, on, to, text, thumbs, sent, state: 'sending' | 'failed' | 'server', why, steps: [[words, at, more]] }; sent: how many of its parts the server has; went: how many of its pictures.
 *  The lane takes one picture with each message, so each one after the first goes in a part of its own. */
/** A name in a sentence: "the Send conductor". */
const inside = name => name.replace(/^The /, 'the ')
const STATE = { sending: 'Sending\u2026', failed: 'Not sent. It is still here', server: 'On the server' }, ANSWERED = { read: 'Read', working: 'Working on it', needs: 'Needs you', done: 'Done', no: 'Not planned' }, ISSUES = 'https://github.com/SovereignWebsite/Issues__Send/issues/', EVERY = 20_000
/** How a message for one of our agents stands, as the one who empties the lane signed it (#1040). Never "Read": that a machine opened it is all that is known. */
const STANDS = { here: () => 'Arrived', opened: n => `Opened by ${n}`, unknown: (n, N) => `${N} does not know this browser yet`, damaged: () => 'It arrived damaged', nobody: () => 'This agent is gone', over: () => 'Nobody opened it in 7 days' }
/** This persona has no Messages, and each persona has its own (#848; Dinis, 31 December 2026: "To each persona"). The button "Messages", and "Write to them" in Admin, stand in every persona of a browser
 *  where one has it; so say with which one it is, and open it with one press. The words are of cl-1.send.design.
 *  Beside a page it opens in a window of its own, as that persona: the page and its persona stay as they are. A window with nothing but this page changes over in place, but never from a persona that lives
 *  only in its tab, which would end. For whom one wanted to write goes along through a channel between the two windows, once, and is kept nowhere. */
const CHANNEL = 'send.sgit.ai.messages', NONCE = /^[0-9a-f]{32}$/, nameFor = agent => Object.hasOwn(NAMES, agent) ? NAMES[agent].replace(/^The /, 'the ') : agent
function notHere(account) {
    const here = localStorage.getItem(HERE), has = list().filter(a => a.id !== account?.id && (() => { try { return !!localStorage.getItem(prefix(a.id) + U.KEY) } catch { return false } })()).reverse().sort((a, b) => (b.id === here) - (a.id === here)), named = a => a.name || 'a persona with no name', me = account?.name || 'this persona'
    const pressed = h('p', { id: 'fb-not-taken', role: 'status', tabindex: '-1' }), opened = h('p', { id: 'fb-opened', class: 'progress', role: 'status' }); let about = null
    const inTab = () => { try { return !!sessionStorage.getItem(TAB) } catch { return true } }
    function openAs(a) {
        if (!drawer && !inTab()) { const was = localStorage.getItem(HERE); use(a.id); if (was) localStorage.setItem(HERE, was); return location.reload() }          // this window alone: a new tab begins as before
        const nonce = newId(), was = localStorage.getItem(HERE), line = new BroadcastChannel(CHANNEL); let right = false, back = () => { back = () => {}; if (localStorage.getItem(HERE) === a.id) was ? localStorage.setItem(HERE, was) : localStorage.removeItem(HERE) }
        /** The new window says first that it has taken its persona, and asks for whom when it is ready. A browser does not tell whether it blocked a window, so only that word counts as opened, also when it comes late (cl-1.send.qa).
         *  A window that came so late that it took another persona is told which one was pressed, and is answered only as that one. */
        line.onmessage = e => { if (e.data?.taken === nonce && e.data.as !== a.id) line.postMessage({ turn: nonce, to: a.id }); else if (e.data?.taken === nonce) { right = true; clearTimeout(late); back(); status(opened, `Messages opened in another window, as ${named(a)}. ${account?.name ? `${account.name} stays on here.` : 'Nothing changes here.'}`) } else if (e.data?.ask === nonce && right) { line.postMessage({ answer: nonce, about }); line.close() } }
        const late = setTimeout(() => { back(); status(opened, 'The window did not open. This browser may have blocked it: allow windows for this site, and press again.', 'error') }, 5000); setTimeout(() => line.close(), 60_000); status(opened, 'Opening another window\u2026')
        startNext(a.id); const width = Math.max(320, Math.min(520, screen.availWidth)); window.open(`/feedback/?on=${encodeURIComponent(on)}&for=${nonce}`, '_blank', matchMedia('(max-width: 899px)').matches ? 'noopener' : `popup,noopener,width=${width},height=${Math.max(600, innerHeight)}`)          // noopener: a window that knows this one would begin with a copy of its persona
    }
    const small = has.length ? `Or set it up for ${me} too: you need a picture from ${READERS[0].name}.` : `It needs a picture. Ask ${READERS[0].name} for one.`
    box.replaceChildren(...has.length ? [h('h2', { id: 'fb-not-here' }, has.length === 1 ? `Your messages are with ${named(has[0])}` : 'Your messages are with other personas'), h('p', {}, account?.name ? `You are ${account.name} now. Each persona has its own messages.` : 'Each persona has its own messages.'), pressed,
        h('p', { class: 'row-actions' }, has.length > 3 ? h('a', { class: 'btn', href: '/login/', target: '_top', id: 'fb-choose-persona' }, 'Choose a persona') : has.map((a, i) => button(`Open Messages as ${named(a)}`, () => openAs(a), i ? 'secondary' : ''))), opened, h('p', { class: 'muted' }, small)]
        : [h('h2', { id: 'fb-not-here' }, 'Messages is not set up in this browser'), pressed, h('p', {}, small)])
    if (drawer) addEventListener('message', e => {
        if (e.source !== window.parent || e.origin !== location.origin || e.data?.fb !== 'about') return; if ('picture' in e.data) return tell({ fb: 'to-agent', state: 'refused', name: '' }); const a = asked(e.data); if (!a) return; about = e.data
        pressed.textContent = ''; requestAnimationFrame(() => { pressed.textContent = `Nothing was sent to ${nameFor(a.re.to)}${has.length ? ' yet' : ''}.`; (box.querySelector('.btn') ?? pressed).focus() })          // the way on has the focus, and the line is read out
    })
}
const FIRST_WAY = 'fiyd2udj'
async function firstWay(mem) { const { read, last = 0 } = mem.has, w = (await mem.ways())[FIRST_WAY]; if (read?.endsWith(':' + FIRST_WAY) && (w?.read !== read || (w.last ?? 0) < last)) await mem.setWay(FIRST_WAY, { read, last: Math.max(last, w?.last ?? 0) }) }
async function write(account) {
    const kept = keptOf(account), me = kept && await signer(account)
    if (!kept || !me) return notHere(account)
    let setup, who, my; try { setup = await U.read(U.text({ ...kept, bundle: { ...kept.to } })); my = await readerOf(setup); who = my.name } catch (e) {          // a device that was set up for somebody else, or whose set-up was changed
        const other = kept.to?.fingerprint && !READERS.some(r => r.key.startsWith(kept.to.fingerprint))
        return box.replaceChildren(h('p', { class: 'sg-warn', id: 'fb-wrong', role: 'alert' }, other ? `${ONLY}, and this device is set up for another reader: ${kept.to.fingerprint}. So it sends nothing. Give the picture from ${READERS[0].name} again to change it.` : `What this device keeps to write to ${READERS[0].name} is damaged or was changed, so it sends nothing. Give the picture again.`), h('p', {}, 'What you wrote before is still kept in this browser.'))
    }
    const device = await E.signerOf(me.publicKey), deviceWhole = await wholeOf(me.publicKey), mem = await memory(account), store = await pictureStore(account).catch(() => null)          // with no store everything works as before, but a picture is only small
    const team = my.agents ? AGENTS : []
    /** The way of each vault (memory). What a tab from before has, `read` and `last`, is that of the first vault. A picture that brought the key is emptied of it once it stands here, encrypted (security). */
    await firstWay(mem); const stands = await mem.setWay(my.answers, { sign: setup.to.sign, ...setup.read ? { read: setup.read } : {} }); let ways = await mem.ways(); const reads = () => ways[my.answers]?.read
    if (stands && setup.read && reads() === setup.read) { delete setup.read; account.storage.setItem(U.KEY, U.kept(setup)) }
    addEventListener('storage', async e => { if (e.key?.endsWith(WAYS)) { ways = await mem.ways(); drawWay() } })          // another tab got a key
    const text = h('textarea', { id: 'fb-text', rows: '3', maxlength: String(E.LIMITS.text - 2500), placeholder: 'Write, or paste a picture', 'aria-label': 'Your message' }), says = h('p', { class: 'progress', role: 'status', id: 'fb-says' })
    const log = h('div', { id: 'fb-log', class: 'fb-log', role: 'log', 'aria-label': `What you wrote to ${who}`, tabindex: '0' }), whole = new Map(), shown = new Map()          // whole: the pictures of what is not sent yet, in this page only; shown: which details are open
    text.value = mem.has.draft; let soon = 0
    /** The pages that the next message is about: each one on which something was written or added to it, up to eight. */
    const pagesNow = () => { const p = mem.has.pages ?? []; return p.includes(on) ? p : [...p, on].slice(-8) }, aboutNow = h('span', { class: 'muted', id: 'fb-on' }), about = () => { aboutNow.textContent = `About ${pagesNow().join(', ')}` }
    const begun = () => { const s = R.now(); if (s) R.begin(s.step, !!text.value.trim()) }, draft = () => { clearTimeout(soon); begun(); return mem.save({ draft: text.value, pages: text.value || pictures.length ? pagesNow() : [] }) }
    const chip = h('p', { class: 'fb-for', id: 'fb-for', hidden: true })
    const drawFor = () => { const re = mem.has.re; chip.hidden = !re; chip.replaceChildren(...re ? [h('span', {}, forWords(re)), button('\u2715', () => { mem.save({ re: null }); drawFor(); text.focus() }, 'fb-link', { 'aria-label': `Not for ${re.to}` })] : []) }
    const forThem = a => { if (a.text) text.value = text.value.trim() ? `${text.value.trimEnd()}\n\n${a.text}` : a.text; mem.has.re = a.re; if (agentOf(a.re.to)) mem.has.dest = agentOf(a.re.to).id; draft(); drawFor(); drawTo(); text.focus(); if (a.text) { text.setSelectionRange(0, 0); text.scrollTop = 0 } }
    if (drawer) addEventListener('message', e => { if (e.source !== window.parent || e.origin !== location.origin) return; const a = asked(e.data); if (!a) { if (e.data?.fb === 'about' && 'picture' in e.data) tell({ fb: 'to-agent', state: 'refused', name: '' }); return } a.agent ? toAgent(a) : forThem(a) })
    /** For whom the next message is (#963): the one who reads, as always, or one of our agents, and then only that one can open it. Not there while the list of to.mjs is empty. */
    const chosen = () => team.length ? agentOf(mem.has.dest) : null, nameOf = m => agentOf(m.dest)?.name ?? m.name ?? 'This agent', toWhom = h('select', { id: 'fb-dest', onchange: () => { mem.save({ dest: toWhom.value || null }); drawTo() } }, h('option', { value: '' }, who), team.map(a => h('option', { value: a.id }, a.name)))
    const goesTo = h('strong', { id: 'fb-goes-to' }, who), hint = h('p', { class: 'muted', id: 'fb-hint' }), toRow = h('p', { class: 'fb-to', hidden: !team.length }, h('label', { for: 'fb-dest' }, 'To'), toWhom), cannot = a => `Pictures cannot go to ${inside(a.name)} yet. To ${who} they can.`
    const drawTo = () => { const a = chosen(); toWhom.value = a?.id ?? ''; goesTo.textContent = a ? inside(a.name) : who; const s = R.now(); hint.textContent = !a ? 'The place, the time and the phone in a photo do not go along.' : `${!s ? '' : a.id === s.id ? 'Chosen for you: this agent makes this part. ' : `This part is made by ${inside(s.name)}. `}Only ${inside(a.name)} can open it.`; text.placeholder = !a ? 'Write, or paste a picture' : s ? 'What is good, and what is not?' : 'Write'; for (const b of [add, paste]) if (b) b.hidden = !!a; drawBand() }
    /** The band of a review (#1045): which step, Back, "Good as it is", Next step. What is begun at one step is kept there, and is there again when one comes back. */
    const band = h('section', { class: 'fb-review', id: 'fb-review', 'aria-label': 'Review', hidden: true })
    let led = null          // where the tab of the review is, and what the band says of it: { step, path, words }
    /** Steps on one page do not load it again: what one has begun there stays. In a window of its own Messages leads the tab of the review (step-tab.mjs); on a phone that would go unseen, so a tab opens. */
    const walk = async id => {
        R.to(id); atStep(); const s = R.now(), title = () => band.querySelector('h3')?.focus(); if (!s) return; const path = R.pathOf(s); if (drawer) return path === on ? title() : window.parent.location.assign(s.page)
        const T = await import('./step-tab.mjs'), wide = matchMedia('(hover: hover) and (pointer: fine)').matches, how = wide ? await T.lead(s) : null; if (R.now()?.step !== s.step) return          // pressed again meanwhile
        const say = words => { led = { step: s.step, path, words }; drawBand(); title() }
        if (how === 'goes') return say(`Step ${s.n} is open in the tab of this review.`)
        if (!how && path === (led && !wide ? led.path : on) && (!led || !wide)) return title()          // no tab answers, and the page beside this window, or the tab opened last on a phone, is the one
        T.expect(path); window.open(s.page, '_blank', 'noopener'); say(how === 'begun' ? 'You had begun something on the page before, so it stays open.' : '')
    }
    function atStep() {
        const s = R.now(), was = mem.has.step ?? '', is = s?.step ?? ''; if (was !== is) { const begun = { ...mem.has.begun, [was]: text.value }; if (!begun[was].trim()) delete begun[was]; text.value = begun[is] ?? ''; delete begun[is]; mem.has.begun = begun; mem.has.step = is; if (R.stepOf(was)) R.begin(was, !!begun[was]); if (s && agentOf(s.id)) mem.has.dest = s.id; draft() }
        drawTo(); drawWay()
    }
    function drawBand() {
        const s = R.now(); band.hidden = !s; if (!s) { led = null; return band.replaceChildren() }
        const fine = R.how(s.step) === 'fine', back = R.beside(s, -1), next = R.beside(s, 1), a = chosen()
        band.replaceChildren(h('p', { class: 'muted' }, h('span', {}, `Review: ${s.workflow}. Step ${s.n} of ${s.of}`), button('\u2715', () => { R.end(); atStep(); text.focus() }, 'fb-link', { 'aria-label': 'End the review' })), h('h3', { tabindex: '-1' }, s.title),
            led?.step === s.step && led.words ? h('p', { class: 'muted', id: 'fb-step-tab', role: 'status' }, led.words) : '',
            R.pathOf(s) === (led?.path ?? on) ? '' : h('p', {}, 'This step is on another page. ', button('Go to it', () => walk(s.step), 'fb-link', { id: 'fb-step-go' })),
            h('p', { class: 'row-actions' }, h('button', { type: 'button', class: 'btn secondary', id: 'fb-step-back', disabled: !back, 'aria-label': 'Back', onclick: () => walk(back.step) }, h('span', { class: 'fb-wide' }, 'Back'), h('span', { class: 'fb-sign' }, '\u2190')), button('Good as it is', () => { R.say(s.step, fine ? null : 'fine'); drawBand(); document.getElementById('fb-step-fine').focus() }, 'secondary', { id: 'fb-step-fine', 'aria-pressed': String(fine) }), next ? button('Next step', () => walk(next.step), 'secondary', { id: 'fb-step-next' }) : button('Finish', () => { R.end(); atStep(); drawer ? window.parent.location.assign('/admin/review/') : text.focus() }, 'secondary', { id: 'fb-step-next' })),
            a ? '' : h('p', { class: 'muted', id: 'fb-step-who' }, `Read by ${nameFor(who)}, who tells ${inside(s.name)}.`))
    }
    text.addEventListener('input', () => { clearTimeout(soon); soon = setTimeout(draft, 300) }); addEventListener('visibilitychange', () => { if (document.hidden && text.value !== mem.has.draft) draft() })
    text.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); go.click() } })
    for (const m of mem.has.sent) if (m.state === 'sending') { m.state = 'failed'; m.why = 'The page was closed while it was on its way.' }

    // ---------- the pictures of the next message ----------
    let pictures = []; for (const p of mem.has.next ?? []) { const image = await store?.get(`next-${p.name}`).catch(() => null); if (image) pictures.push({ ...p, image }) }
    const keepNext = () => mem.save({ next: pictures.map(({ name, thumb }) => ({ name, thumb })), pages: text.value || pictures.length ? pagesNow() : [] }), thumbs = h('ul', { class: 'fb-pictures', id: 'fb-pictures', 'aria-label': 'Your pictures' })
    const input = h('input', { type: 'file', id: 'fb-picture', accept: 'image/*', multiple: true, class: 'fb-file', tabindex: '-1', 'aria-label': 'Add pictures' })
    const drawPictures = () => { fresh('next'); thumbs.replaceChildren(...pictures.map((p, i) => h('li', {}, seen(shownFrom('next', p.thumb), `Picture ${i + 1}`, () => p.image), button('Remove', () => { pictures = pictures.filter(x => x !== p); keepNext(); store?.drop(`next-${p.name}`); drawPictures(); add.focus() }, 'secondary', { 'aria-label': `Remove picture ${i + 1}` })))) }
    /** One after another, and said at once: a large picture takes a moment, and a press that seems to do nothing is pressed again (Dinis, 29 December, #848). The same picture twice in a row is one picture. */
    let taking = Promise.resolve(), waiting = 0
    const wait = () => { let li = thumbs.querySelector('.fb-adding'); if (!waiting) return li?.remove(); if (!li) thumbs.append(li = h('li', { class: 'fb-adding', role: 'status' })); li.textContent = waiting === 1 ? 'Adding your picture\u2026' : `Adding ${waiting} pictures\u2026` }
    const take = files => { if (!files.length) return taking; if (chosen()) { status(says, cannot(chosen()), 'error'); return taking } waiting += files.length; status(says, ''); wait(); return taking = taking.then(() => takeNow(files)).catch(() => {}) }
    async function takeNow(files) {
        for (const f of files) {
            try {
                if (pictures.length >= MOST) { status(says, `${MOST} pictures go with one message. Send this one, and then write the next.`, 'error'); continue }
                const image = await fit(f), p = { image, thumb: await small(image), name: newId().slice(0, 12) }, last = pictures.at(-1)?.image
                if (last && last.bytes.length === image.bytes.length && last.bytes.every((b, i) => b === image.bytes[i])) { status(says, 'This picture is there already.'); continue }
                pictures.push(p); if (store) await store.put(`next-${p.name}`, image).catch(() => {})
            } catch (e) { status(says, plainly(e), 'error') } finally { waiting--; drawPictures(); wait() }
        }
        keepNext()
    }
    input.addEventListener('change', () => { const files = [...input.files]; input.value = ''; take(files) })
    const add = button('Add a picture', () => input.click(), 'secondary', { id: 'fb-add' })
    const paste = navigator.clipboard?.read && button('Paste', async () => { paste.disabled = true; status(says, 'Reading what you copied\u2026'); try { const got = await (await import('../app/clip.js')).copied(); got.files.length ? await take(got.files) : got.text ? (text.setRangeText(got.text, text.selectionStart, text.selectionEnd, 'end'), draft(), status(says, ''), text.focus()) : status(says, 'There is nothing to paste.', 'error') } catch { status(says, 'This browser did not let the page read what you copied. Click into the box, and press Ctrl or Cmd and V.', 'error') } finally { paste.disabled = false } }, 'secondary', { id: 'fb-paste' })
    const over = on => box.classList.toggle('fb-over', on)
    document.addEventListener('paste', e => { const g = given(e.clipboardData); if (!g.files.length && !g.images.length) return; e.preventDefault(); filesIn(g).then(take) })
    document.addEventListener('dragover', e => { if (mayHold(e.dataTransfer, e.target === text)) { e.preventDefault(); over(true) } }); document.addEventListener('dragleave', e => { if (!e.relatedTarget) over(false) })
    document.addEventListener('drop', e => { over(false); const g = given(e.dataTransfer); if (g.files.length || g.images.length) { e.preventDefault(); filesIn(g).then(take) } else if (e.target !== text) e.preventDefault() })

    // ---------- a picture, large ----------
    /** The small one is a button. get(): the picture as it went, or null when only the small one is kept. */
    const seen = (src, alt, get) => h('button', { type: 'button', class: 'fb-see', 'aria-label': `${alt}. Show it large`, onclick: async e => { const at = e.currentTarget; large(src, alt, await Promise.resolve(get()).catch(() => null), at) } }, h('img', { src, alt: '' }))
    function large(src, alt, image, back) {
        const url = image && URL.createObjectURL(new Blob([image.bytes], { type: image.type })), says = h('p', { class: 'muted' }), img = h('img', { src: url || src, alt, onload: () => { says.textContent = image ? `${img.naturalWidth} × ${img.naturalHeight} pixels, ${Math.ceil(image.bytes.length / 1024)} KB, ${image.type.replace('image/', '').toUpperCase()}` : 'Only this small copy is kept in this browser.' } })
        const d = h('dialog', { class: 'fb-large', 'aria-label': alt }, h('p', { class: 'row-actions' }, document.fullscreenEnabled && url ? button('Full screen', () => img.requestFullscreen().catch(() => {}), 'secondary') : '', button('Close', () => d.close(), '', { autofocus: true })), img, says)
        d.addEventListener('close', () => { d.remove(); if (url) URL.revokeObjectURL(url); if (back.isConnected) back.focus() }); d.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation() }); d.addEventListener('click', e => { if (e.target === d) d.close() }); box.append(d); d.showModal()
    }

    // ---------- one message on the page ----------
    const time = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), day = at => new Date(at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
    /** What happened to it, as it happened: the steps, or with "Everything" how each was done. Only what is known. */
    function details(m) {
        const deep = shown.get(m.id) === 'all', pick = (words, value) => h('button', { type: 'button', class: 'fb-pick', 'aria-pressed': String(shown.get(m.id) === value), onclick: () => { shown.set(m.id, value); draw(m.id) } }, words)
        return h('div', { class: 'fb-details' }, h('ol', { class: 'fb-steps' }, (m.steps ?? []).map(([words, at, more, bad]) => h('li', { class: bad ? 'failed' : at ? 'done' : 'going' }, words, at ? h('span', { class: 'muted' }, ' ' + time(at)) : '', deep && more ? h('code', {}, more) : '')), m.state !== 'server' ? '' : answersTo(m).length ? answersTo(m).map(a => h('li', { class: 'done' }, ANSWERED[a.state], h('span', { class: 'muted' }, ' ' + time(a.at)))) : m.dest ? Object.hasOwn(STANDS, m.stands ?? '') ? h('li', { class: 'done' }, STANDS[m.stands](inside(nameOf(m)), nameOf(m))) : h('li', { class: 'waits' }, 'Not known yet whether it arrived') : h('li', { class: 'waits' }, 'Not known yet whether it was read')),
            h('p', { class: 'row-actions' }, pick('Steps', 'steps'), pick('Everything', 'all')))
    }
    function bubble(m) {
        const copyIt = button('Copy the words', () => copy(m.text, copyIt), 'fb-link'), open = shown.has(m.id)
        return h('article', { class: 'fb-message', 'data-id': m.id, 'data-state': m.state }, h('div', { class: 'fb-bubble' }, h('p', { class: 'fb-on' }, m.dest && !(m.re && agentOf(m.re.to)?.id === m.dest) ? `To ${inside(nameOf(m))}. ` : '', R.stepOf(m.step) ? `Review: ${R.stepOf(m.step).workflow}, step ${R.stepOf(m.step).n}. ` : '', m.re ? `${forWords(m.re)}${/[.?!]$/.test(m.re.title ?? '') ? ' ' : '. '}` : '', `About ${(m.pages ?? [m.on]).join(', ')}`), h('p', { class: 'fb-words' }, m.text), m.thumbs?.length ? h('div', { class: 'fb-thumbs' }, m.thumbs.map((t, i) => seen(shownFrom('log', t), `Picture ${i + 1} that you sent`, () => store?.get(`${m.id}-${i}`) ?? null))) : ''),
            h('p', { class: 'fb-state' }, h('span', {}, time(m.at)), h('strong', { 'data-answer': m.state === 'server' ? answersTo(m).at(-1)?.state : false }, m.state === 'server' && answersTo(m).length ? ANSWERED[answersTo(m).at(-1).state] : m.state === 'server' && m.dest && Object.hasOwn(STANDS, m.stands ?? '') ? STANDS[m.stands](inside(nameOf(m)), nameOf(m)) : STATE[m.state]), m.state === 'server' && ['unknown', 'damaged', 'nobody', 'over'].includes(m.stands) ? button('Write it again', () => { text.value = text.value.trim() ? `${text.value.trimEnd()}\n\n${m.text}` : m.text; mem.has.dest = agentOf(m.dest)?.id ?? null; mem.has.re = m.re ?? null; draft(); drawFor(); drawTo(); text.focus() }, 'fb-link fb-anew') : '', m.state === 'failed' ? button('Send again', () => post(m), 'fb-link fb-again') : '',
                h('button', { type: 'button', class: 'fb-link', 'aria-expanded': String(open), onclick: () => { open ? shown.delete(m.id) : shown.set(m.id, 'steps'); draw(m.id) } }, open ? 'Hide details' : 'Details')),
            m.state === 'failed' && m.why ? h('p', { class: 'fb-why' }, m.why) : '',
            open ? [details(m), h('p', { class: 'fb-state' }, copyIt, m.state === 'sending' ? '' : button('Forget it here', () => { whole.delete(m.id); store?.drop(m.id); mem.save({ sent: mem.has.sent.filter(x => x !== m), gone: [...mem.has.gone ?? [], m.id].slice(-GONE) }); draw() }, 'fb-link'))] : '')
    }
    /** stay: the message whose details were pressed, so that nothing moves; without it, the newest is in sight. */
    function draw(stay) {
        const y = log.scrollTop, at = log.contains(document.activeElement) && document.activeElement.closest('.fb-asks') ? document.activeElement : null, list = [...mem.has.sent, ...(mem.has.answers ?? []).filter(a => a.text || a.tasks || a.ask || a.pictures || a.brief || a.asks)].sort((a, b) => a.at - b.at); let last = ''; fresh('log')
        log.replaceChildren(...!list.length ? [h('p', { class: 'fb-empty muted' }, mem.lost ? 'What you wrote before was encrypted with a key that is no longer here.' : team.length ? 'What you write stands here, with the answers.' : `Tell ${who} what you saw. It is encrypted for them alone, and you keep it here, encrypted with your key.`)]
            : list.flatMap(m => { const d = day(m.at), new_ = d !== last; last = d; return [new_ && h('p', { class: 'fb-day muted' }, d), m.n ? reply(m) : bubble(m)].filter(Boolean) }))
        log.scrollTop = stay || at ? y : log.scrollHeight; if (at?.isConnected) at.focus({ preventScroll: true })          // whoever is writing an answer stays there
        if (stay) log.querySelector(`[data-id="${stay}"] [aria-expanded]`)?.focus({ preventScroll: true })
    }

    // ---------- on its way ----------
    async function part(m, words, image) {
        const step = (words, more) => { const s = [words, 0, more]; m.steps.push(s); draw(m.id); return s }, done = (s, more) => { s[1] = Date.now(); if (more) s[2] = more; draw(m.id) }
        const r = E.record({ on: m.on, version: document.querySelector('[data-version]')?.dataset.version ?? '', w: innerWidth, h: innerHeight, text: words, image, ...m.agent ? { to: m.agent } : {}, ...m.sent ? {} : m.agent ? { id: m.id, now: m.at } : { id: m.id, now: m.at, answers: reads() && !my.from ? null : await answerKeys(account).then(k => A.publicText(k.publicKey), () => null), choice: m.choice ?? null, reply: m.reply ? A.cleanReply(m.reply) : null } }), first = account.storage.getItem(FIRST) !== setup.to.fingerprint          // once for each reader: another one has to get the key of this device too
        const sealed = step(`Signing it with the key of this device, and encrypting it for ${who}`)
        const payload = await E.seal({ send, record: r, signer: me, to: setup.to, card: first ? new Uint8Array(await crypto.subtle.exportKey('spki', me.publicKey)) : null })          // the first message brings this device's key; the reader pins it after comparing
        done(sealed, `Signed: ECDSA P-256, SHA-256, ${device}. Encrypted: AES-256-GCM, its key with RSA-OAEP for ${setup.to.fingerprint}. ${Math.ceil(payload.length / 1024)} KB`)
        await bring(payload, step, done); try { account.storage.setItem(FIRST, setup.to.fingerprint) } catch { /* no room for it: the key goes along once more, and the message has arrived all the same */ } m.sent++; if (image) m.went = (m.went ?? 0) + 1; await mem.save({})          // kept after each part, so that a tab that closes on the way does not make the next one begin again
    }
    /** The one way into the lane, for both kinds. */
    async function bring(payload, step, done) {
        const there = step('Bringing it to the server', `POST ${setup.endpoint}, the feedback lane. The server cannot read it`)
        const res = await fetch(`${setup.endpoint}/api/vault/append/write/${setup.vault}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ append_token: setup.token, payload }) }).catch(() => { throw new Error('The server did not answer. Try again in a moment.') })
        if (!res.ok || !(await res.json().catch(() => ({}))).ok) throw new Error(res.status === 404 ? 'The server did not take it: this device may need a new picture.' : `The server did not take it (${res.status}). Try again in a moment.`)
        there[0] = 'The server has it'; done(there)
    }
    /** The words for one of our agents: version 3 of the envelope (lane.mjs), sealed for that agent alone. The reader of the other messages cannot open it. */
    async function toOne(m) {
        const step = (words, more) => { const s = [words, 0, more]; m.steps.push(s); draw(m.id); return s }, done = (s, more) => { s[1] = Date.now(); if (more) s[2] = more; draw(m.id) }
        const a = agentOf(m.dest); if (!a) throw new Error('This agent is gone. Choose another one, and write it again.')
        const L = await import('./lane.mjs'), { to } = await keysOf(a), asked = m.re?.title && m.re.seen && m.re.item ? { title: m.re.title, seen: m.re.seen, item: m.re.item } : null, sealed = step(`Signing it with the key of this device, and encrypting it for ${a.name}`)
        const r = L.record({ to: a.key, from: deviceWhole, on: m.on, version: document.querySelector('[data-version]')?.dataset.version ?? '', w: innerWidth, h: innerHeight, text: `${asked ? '' : headOf(m.re)}${m.text}${m.pages?.length > 1 ? `\n\nPages: ${m.pages.join(' ')}` : ''}`, re: asked, step: R.stepOf(m.step) ? m.step : null, answers: await answerKeys(account).then(k => A.publicText(k.publicKey)), id: m.id, now: Date.now() - m.at > 86_400_000 ? Date.now() : m.at })          // one that waited here for days goes with the time of today, or it would be too old
        const payload = await L.seal({ send, record: r, signer: me, to }), { sum, size } = await L.outside(payload); m.sum = sum; delete m.stands
        done(sealed, `Signed: ECDSA P-256, SHA-256, ${device}. Encrypted: AES-256-GCM, its key with RSA-OAEP for ${a.key}. ${size / 1024} KB. Outside stands for which key it is, and nothing else`)
        await bring(payload, step, done); m.sent++
    }
    /** A picture for one of our agents, from the box (#963): one message in the conversation, sent at once, the picture as it came (no fit()). One at a time. */
    let carrying = false
    async function toAgent({ agent, picture }) {
        if (carrying) return tell({ fb: 'to-agent', state: 'refused', name: '' }); carrying = true
        try {
            const m = { id: newId(), at: Date.now(), on, pages: [on], to: setup.to.fingerprint, agent, text: `A picture closed for ${agent.name}. Only they can open it.`, thumbs: [await small(picture).catch(() => '')].filter(Boolean), sent: 0, state: 'sending', steps: [] }
            whole.set(m.id, [picture]); if (store) await store.put(`${m.id}-0`, picture).catch(() => {})
            for (const old of mem.has.sent.slice(MOST_SENT - 1)) store?.drop(old.id)          // as every message: the pictures of those that are no longer kept go
            await mem.save({ sent: [m, ...mem.has.sent] }); await post(m)
            tell({ fb: 'to-agent', state: m.state, name: agent.name })
        } finally { carrying = false }
    }
    /** One tab at a time sends a message: "Send again" can be pressed in two. A browser without locks sends as before (cl-1.security.semgrep). */
    const post = m => {
        const send = async () => {
            const own = mem.has.sent.find(x => x.id === m.id) ?? m, kept = await mem.kept(m.id)
            const again = x => { if (x && x.state !== 'server' && !x.dest && x.to !== setup.to.fingerprint) Object.assign(x, { to: setup.to.fingerprint, sent: 0, went: 0, steps: [] }) }; again(own); again(kept)          // a part of it went to the reader of before: this one has nothing of it, so it goes whole (cl-1.send.qa)
            if (kept?.state === 'server') { Object.assign(own, kept); return draw() }          // it arrived from another tab meanwhile
            if ((kept?.sent ?? 0) > (own.sent ?? 0)) { const { sent, went, steps } = kept; Object.assign(own, { sent, went, steps }) }          // and what arrived of it does not go twice (cl-1.send.qa)
            POSTING.add(m.id); try { await deliver(own) } finally { POSTING.delete(m.id) }
        }
        if (!navigator.locks) return send()
        const lock = `send.sgit.ai.post.${m.id}`, elsewhere = 'This message is being sent in another tab.'
        return navigator.locks.request(lock, { ifAvailable: true }, got => { if (got) return send(); status(says, elsewhere); navigator.locks.request(lock, () => { if (says.textContent === elsewhere) status(says, '') }) })          // said until that tab is done
    }
    async function deliver(m) {
        const images = whole.get(m.id) ?? (await Promise.all((m.thumbs ?? []).map((_, i) => store?.get(`${m.id}-${i}`).catch(() => null)))).filter(Boolean); m.state = 'sending'; m.why = ''; m.steps = (m.steps ?? []).filter(s => !s[3]); draw(); await mem.save({})
        try {
            if (m.dest) { if (!m.sent) await toOne(m) } else if (!m.sent) await part(m, m.reply ? `Answers to ${m.reply.n}.` : m.choice ? `Choice ${m.choice.pick + 1}, to the question ${m.choice.ask}.` : `${headOf(m.re)}${stepHead(m)}${m.text}${m.pages?.length > 1 ? `\n\nPages: ${m.pages.join(' ')}` : ''}`, images[0] ?? null)
            for (; !m.dest && m.sent < images.length;) await part(m, `Picture ${m.sent + 1} of ${images.length}, for the message ${m.id}.`, images[m.sent])
            if ((m.thumbs?.length ?? 0) > (m.went ?? 0)) m.steps.push(['Not all of the pictures went along: they were only in the page that was closed', Date.now(), '', true])
            m.state = 'server'; whole.delete(m.id); if (R.stepOf(m.step)) { R.say(m.step, 'said'); R.begin(m.step, R.now()?.step === m.step && !!text.value.trim()); drawBand() } if (drawer && m.re?.title) tell({ fb: 'went', title: m.re.title })
        } catch (e) { m.state = 'failed'; m.why = `${plainly(e)}${m.sent ? ' The words are there, and not all of the pictures.' : ''}`; const s = m.steps.at(-1); if (s && !s[1]) { s[1] = Date.now(); s[3] = true } }
        await mem.save({}); draw(shown.has(m.id) ? m.id : undefined)
    }
    // ---------- the way back: what the one who reads answers (#654) ----------
    const answersTo = m => (mem.has.answers ?? []).filter(a => a.re.includes(m.id))
    /** One answer. All of it is text of the agent, shown as text; the page makes the links itself, and the words of a state are its own. */
    function reply(a) {
        const picked = mem.has.picked?.[a.ask?.id], tasks = a.tasks?.length ? h('ul', { class: 'fb-tasks' }, a.tasks.map(t => h('li', { 'data-state': t.state }, h('span', {}, t.text), ' ', h('small', {}, ANSWERED[t.state], t.issue ? [', ', h('a', { href: ISSUES + t.issue, target: '_blank', rel: 'noopener noreferrer' }, `#${t.issue}`)] : '', t.version ? `, ${t.version}` : '')))) : ''
        return h('article', { class: 'fb-message fb-answer', 'data-n': String(a.n) }, h('div', { class: 'fb-bubble' }, a.by ? h('p', { class: 'fb-on' }, a.by) : '', a.text ? h('p', { class: 'fb-words' }, a.text) : '', tasks,
            a.pictures?.length ? h('div', { class: 'fb-thumbs' }, a.pictures.map((p, i) => p.thumb ? seen(shownFrom('log', p.thumb), p.alt || `Picture ${i + 1} from ${who}`, () => store?.get(`answer-${a.n}-${i}`) ?? null) : h('p', { class: 'muted' }, 'A picture that did not come.'))) : '',
            a.ask ? h('fieldset', { class: 'fb-ask' }, h('legend', {}, a.ask.text), picked !== undefined ? h('p', {}, 'You chose: ', h('strong', {}, a.ask.choices[picked]), '.') : h('p', { class: 'row-actions' }, a.ask.choices.map((c, i) => button(c, () => choose(a, i), i ? 'secondary' : '')))) : '',
            a.brief ? briefCard(a.brief, a.brief.thumb && seen(shownFrom('log', a.brief.thumb), `Debrief ${a.brief.number}`, () => original(a)), () => original(a), at => view(a, at)) : '', a.asks || a.brief ? form(a) : ''),
            h('p', { class: 'fb-state' }, h('span', {}, time(a.at)), h('strong', { 'data-answer': a.state }, ANSWERED[a.state])))
    }
    /** The debrief as it came, byte for byte: from this browser, or once more from the vault. The five newest stay here. */
    async function original({ n, brief }, v) {
        const had = await store?.get(`answer-${n}-brief`).catch(() => null); if (had) return had
        if (!v) { await send.vault.ready(); v = await send.vault.openReadOnly(send.vault.client({ endpoint: setup.endpoint }), ways[READERS.filter(r => r.from < n).sort((a, b) => b.from - a.from)[0].answers].read) }          // from the vault of its number
        const got = await A.openBrief(brief, new Uint8Array(await send.vault.readFile(v, A.PICTURES, brief.name + '.bin'))); if (!store) return got
        await store.put(`answer-${n}-brief`, got).catch(() => {}); for (const old of (mem.has.answers ?? []).filter(a => a.brief && a.n !== n).slice(0, -4)) store.drop(`answer-${old.n}-brief`)
        return got
    }
    async function sendReply(a, reply) {
        const m = { id: newId(), at: Date.now(), on, pages: [on], to: setup.to.fingerprint, text: saidWords(a, reply), reply, thumbs: [], sent: 0, state: 'sending', steps: [] }, { [a.n]: _, ...saying } = mem.has.saying ?? {}
        await mem.save({ sent: [m, ...mem.has.sent], saying, said: { ...mem.has.said, [a.n]: reply.picks.length || reply.notes.length ? 'You answered.' : 'You said that you have seen it.' } }); text.focus(); post(m)
    }
    /** The debrief, opened: in a frame of /briefing/, which can talk to nobody. What comes out of it is a reply in the fixed form, and nothing else. It stays as it was left until the answer goes. */
    const views = new Map()
    async function view(a, back) {
        const had = views.get(a.n); if (had) return had.showModal()
        const { bytes } = await original(a), place = h('div', { class: 'fb-view-in' }), wrong = h('p', { class: 'progress error', role: 'status' }), d = h('dialog', { class: 'fb-view', 'aria-label': `Debrief ${a.brief.number}: ${a.brief.title}` }, h('p', { class: 'row-actions' }, h('strong', {}, `Debrief ${a.brief.number}`), button('Close', () => d.close(), 'secondary')), wrong, place)
        const onReply = mem.has.said?.[a.n] ? null : async r => {
            if (mem.has.said?.[a.n]) return d.close(); const reply = { n: a.n, sum: a.brief.sum, seen: true, picks: [...(forms.get(a.n)?.picks() ?? []), ...r.picks], notes: r.notes }          // with what was answered in the conversation already
            try { A.cleanReply(reply) } catch { return status(wrong, 'This is too much for one message. Make it a little shorter.', 'error') }
            views.delete(a.n); d.close(); d.remove(); await sendReply(a, reply)
        }
        d.addEventListener('close', () => { if (back.isConnected) back.focus() }); d.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation() }); box.append(d); d.showModal(); views.set(a.n, d)
        try { (await (await import('../briefing/in-frame.mjs')).inFrame(place, new Blob([bytes]), { onReply })).focus() } catch (e) { views.delete(a.n); d.close(); d.remove(); throw e }
    }
    /** The questions of one answer. The same boxes stay while the conversation is drawn again, so that no word is lost and the cursor stays; what is written is kept until it is sent. */
    const forms = new Map()
    function form(a) {
        const said = mem.has.said?.[a.n]; if (said) { forms.delete(a.n); return h('p', { class: 'fb-said' }, said) }
        if (!forms.has(a.n)) forms.set(a.n, asksForm({ answer: a, kept: mem.has.saying?.[a.n], keep: picks => mem.save({ saying: { ...mem.has.saying, [a.n]: picks } }), go: reply => sendReply(a, reply) }))
        return forms.get(a.n)
    }
    async function choose(a, pick) {
        const m = { id: newId(), at: Date.now(), on, pages: [on], to: setup.to.fingerprint, text: `My choice: ${a.ask.choices[pick]}`, choice: { ask: a.ask.id, pick }, thumbs: [], sent: 0, state: 'sending', steps: [] }
        await mem.save({ sent: [m, ...mem.has.sent], picked: { ...mem.has.picked, [a.ask.id]: pick } }); text.focus(); post(m)
    }
    const way = h('section', { class: 'fb-way', id: 'fb-way', 'aria-label': 'Answers' }), waySays = h('p', { class: 'progress', role: 'status', id: 'fb-way-says' })
    const gift = h('input', { type: 'file', id: 'fb-gift', accept: 'image/*', class: 'fb-file', tabindex: '-1', 'aria-label': 'The picture for answers', onchange: () => { const f = gift.files[0]; gift.value = ''; if (f) takeGift(f) } })
    /** The picture with the read key, encrypted for this device. It is looked at here, and nothing of it goes anywhere. */
    async function takeGift(file) {
        status(waySays, 'Looking at the picture\u2026')
        try {
            const { inPicture } = await import('../app/picture.js'), found = await inPicture(file).catch(() => { throw new Error('This is not the picture for answers.') }); if (found.kind !== 'secret') throw new Error('This is not the picture for answers.')
            const opened = await send.secret.open(found.bytes, { privateKey: (await answerKeys(account)).privateKey }).catch(() => { throw new Error('This picture is for another browser. Ask for a new one here.') })
            const read = A.readGift(opened.text, setup.to.fingerprint, my.answers); await mem.setWay(my.answers, { read }); if (my.answers === FIRST_WAY) await mem.save({ read }); ways = await mem.ways(); status(waySays, ''); drawWay(); check(true)
        } catch (e) { status(waySays, e.message, 'error') }
    }
    const clock = at => new Date(at).toDateString() === new Date().toDateString() ? time(at) : `${day(at)}, ${time(at)}`
    /** Who was here before gets it as one line, and opens it with a press (#1046). */
    const cameBack = mem.has.sent.length > 0; let unfolded = false
    function drawWay() {
        const has = mem.has, asked = has.sent.some(m => m.wantsAnswers), looked = has.looked
        if (reads()) return way.replaceChildren(has.looks ? h('p', { id: 'fb-looks' }, 'Messages for our agents were looked at ', h('strong', {}, clock(has.looks.at)), has.looks.next > Date.now() ? `, and are looked at again at about ${clock(has.looks.next)}.` : '.') : '', h('p', {}, looked ? [`${who} looked at `, h('strong', {}, clock(looked.at)), looked.next > Date.now() ? `, and looks again at about ${clock(looked.next)}.` : '.'] : 'Answers come here.'), button('Refresh', () => check(true), 'fb-link', { id: 'fb-refresh' }), waySays)
        const inside = [h('p', {}, asked ? `You asked ${who} for answers. They give you a picture that opens only in this browser. Paste it or choose it here.` : `Answers can come here too. Ask ${who}, and you get a picture that opens only in this browser.`),
            h('p', { class: 'row-actions' }, asked ? '' : button('Ask for answers', async () => { const m = { id: newId(), at: Date.now(), on, pages: [on], to: setup.to.fingerprint, text: 'Please send your answers here.', wantsAnswers: true, thumbs: [], sent: 0, state: 'sending', steps: [] }; await mem.save({ sent: [m, ...mem.has.sent] }); drawWay(); post(m) }, '', { id: 'fb-ask-answers' }),
                navigator.clipboard?.read ? button('Paste the picture', async () => { try { const got = await (await import('../app/clip.js')).copied(); got.files[0] ? takeGift(got.files[0]) : status(waySays, 'There is no picture to paste.', 'error') } catch { status(waySays, 'This browser did not let the page read what you copied. Choose the picture.', 'error') } }, 'secondary', { id: 'fb-paste-gift' }) : '', button('Choose the picture', () => gift.click(), 'secondary', { id: 'fb-choose-gift' })), gift, waySays]
        way.replaceChildren(...cameBack || R.now() ? [h('details', { open: unfolded, ontoggle: e => { unfolded = e.target.open } }, h('summary', {}, asked ? 'Did you get the picture for answers?' : 'Answers can come here too'), ...inside)] : inside)
    }
    let checking = false
    /** Asks the vault what is new, and the one of a reader of before too, so that nothing unread is lost with a new picture. An answer counts only when it is signed by the reader of that vault, is for this device, and is newer than the last one from there. */
    async function check(byHand) {
        if (!reads() || checking || !byHand && (document.hidden || !innerWidth)) return
        checking = true; if (byHand) status(waySays, 'Looking for answers\u2026')
        const all = { wrong: 0, fresh: 0 }; let fault = null
        try {
            await send.vault.ready(); ways = await mem.ways()
            for (const r of [my, ...READERS.filter(r => r !== my)]) if (ways[r.answers]?.read && ways[r.answers].sign) try { await ofVault(r, ways[r.answers], all) } catch (e) { fault ??= e }
            if (all.fresh) draw(); drawWay(); if (fault) throw fault; status(waySays, all.wrong ? 'Something in the vault did not come from the one you write to, so it is not shown.' : byHand && !all.fresh ? 'Nothing new.' : '', all.wrong ? 'error' : '')
        } catch (e) { if (byHand) status(waySays, /older list/.test(e.message) ? e.message : 'No answer from the server. Try again in a moment.', 'error') } finally { checking = false }
    }
    async function ofVault(r, { read, last = 0, sign }, all) {
        const signKey = r === my ? setup.to.signKey : await crypto.subtle.importKey('spki', Uint8Array.from(atob(sign.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0)), { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']); if (await wholeOf(signKey) !== r.signs) return
        const v = await send.vault.openReadOnly(send.vault.client({ endpoint: setup.endpoint }), read), files = (await send.vault.listFolder(v, A.FOLDER)).map(f => /^(\d{8})\.txt$/.exec(f.name)).filter(Boolean).map(f => [Number(f[1]), f[0]]).filter(([n]) => n > 0).sort((a, b) => a[0] - b[0])
        if (last && (files.at(-1)?.[0] ?? 0) < last) throw new Error('The server gave an older list of answers than before. What you have stays.')
        const keys = files.at(-1)?.[0] > last ? await answerKeys(account) : null, known = new Set(mem.has.sent.map(m => m.id)), got = async (n, more) => { if (await mem.save({ ...r.answers === FIRST_WAY ? { last: n } : {}, ...more })) await mem.setWay(r.answers, { last: n }) }          // its number counts only once the answer is kept: in a full browser it is asked for again (#848)
        for (const [n, name] of files.filter(([n]) => n > last).slice(-100)) {
            let a; try { a = await A.open({ send, payload: await send.vault.readText(v, A.FOLDER, name), keys, signKey, device }); if (a.n !== n) throw new Error('its number') } catch { all.wrong++; continue }
            const re = a.re.filter(id => known.has(id)), more = r === my ? { looked: { at: a.at, next: a.next } } : {}
            if (a.re.length && !re.length || (mem.has.answers ?? []).some(x => x.n === n)) { await got(n, more); continue }          // about messages that are not here any more, or another tab had it first
            const pictures = a.pictures && await Promise.all(a.pictures.map(async (p, i) => { try { const image = await A.openPicture(p, new Uint8Array(await send.vault.readFile(v, A.PICTURES, p.name + '.bin'))); await store?.put(`answer-${n}-${i}`, image); return { alt: p.alt, thumb: await small(image) } } catch { return { alt: p.alt } } }))
            await got(n, { ...more, answers: [...(mem.has.answers ?? []), { n, at: a.at, re, state: a.state, text: a.text, tasks: a.tasks, ask: a.ask, asks: a.asks, brief: a.brief && { ...a.brief, thumb: await original(a, v).then(small).catch(() => null) }, pictures }].slice(-200) }); all.fresh++
        }
        if (r === my && team.length) { const x = await fromAgents(v); all.wrong += x.wrong; all.fresh += x.fresh; if (x.moved && !x.fresh) draw() }
    }

    /** What our agents answered, and the note of who empties the lane (#963, #1040). Each answer is a file with a name that says nothing. It counts only when one of the agents of to.mjs signed it, for this
     *  device, about messages that went to that same agent, and once: its number counts for each agent by itself. Words, tasks and a state; anything more is not shown half, but refused. */
    async function fromAgents(v) {
        const files = (await send.vault.listFolder(v, A.AGENTS).catch(() => [])).map(f => f.name), got = new Set(mem.has.got ?? []), out = { wrong: 0, fresh: 0, moved: false }, signers = new Map(); for (const a of AGENTS) signers.set(a.id, (await keysOf(a)).signKey)
        const new_ = files.filter(n => /^[0-9a-f]{32}\.txt$/.test(n) && !got.has(n)).slice(-100), keys = new_.length ? await answerKeys(account) : null
        for (const name of new_) {
            let r; try { r = await A.open({ send, payload: await send.vault.readText(v, A.AGENTS, name), keys, signers, device }) } catch (e) { if (e instanceof E.EnvelopeError) { got.add(name); if (e.code !== 'forOther') out.wrong++ } continue }          // no answer of the server: asked again the next time
            got.add(name); const { body: b, by } = r, n = `${by}:${b.n}`, about = b.re.map(id => mem.has.sent.find(m => m.id === id)).filter(Boolean)
            if ((mem.has.answers ?? []).some(a => a.n === n)) continue
            if (b.pictures || b.ask || b.asks || b.brief || about.some(m => m.dest !== by)) { out.wrong++; continue }          // one agent does not answer for another
            if (!about.length) continue
            await mem.save({ answers: [...(mem.has.answers ?? []), { n, by: agentOf(by).name, at: b.at, re: about.map(m => m.id), state: b.state, text: b.text, tasks: b.tasks }].slice(-200) }); out.fresh++
        }
        if (files.includes(A.ARRIVED) && signers.has(OWNER)) try {
            const L = await import('./lane.mjs'), note = await L.hear({ kind: 'arrived', text: (await send.vault.readText(v, A.AGENTS, A.ARRIVED)).trim(), signKey: signers.get(OWNER) })
            if (note.at > (mem.has.looks?.at ?? 0) && note.at < Date.now() + 86_400_000) { for (const { sum, stands } of note.messages) { const m = mem.has.sent.find(m => m.sum === sum); if (m && m.stands !== stands) { m.stands = stands; out.moved = true } } mem.has.looks = { at: note.at, next: note.next }; out.moved = true }          // an older note than the last one says nothing
        } catch (e) { if (e instanceof E.EnvelopeError) out.wrong++ }
        if (new_.length || out.moved) await mem.save({ got: [...got].filter(n => files.includes(n)) })
        return out
    }

    const go = button('Send', async () => {
        await taking; const for_ = chosen(); if (for_ && pictures.length) return status(says, `${cannot(for_)} Take it out, or choose ${who}.`, 'error')
        const words = text.value.trim() || (pictures.length ? 'A picture.' : ''); if (!words) { status(says, 'Write something, or add a picture.', 'error'); return text.focus() }
        const m = { id: newId(), at: Date.now(), on, pages: pagesNow(), to: setup.to.fingerprint, ...for_ && { dest: for_.id, name: for_.name }, ...mem.has.re ? { re: mem.has.re } : R.now() ? { step: R.now().step } : {}, text: words, thumbs: pictures.map(p => p.thumb), sent: 0, state: 'sending', steps: [] }
        whole.set(m.id, pictures.map(p => p.image)); if (store) for (const [i, p] of pictures.entries()) { await store.put(`${m.id}-${i}`, p.image).catch(() => {}); store.drop(`next-${p.name}`) }
        for (const old of mem.has.sent.slice(MOST_SENT - 1)) store?.drop(old.id)
        pictures = []; drawPictures(); text.value = ''; clearTimeout(soon); status(says, ''); await mem.save({ sent: [m, ...mem.has.sent], draft: '', next: [], pages: [], re: null }); about(); drawFor(); text.focus(); post(m)
    }, '', { id: 'fb-send' })
    const copyDevice = button('Copy the whole number', () => copy(deviceWhole, copyDevice), 'fb-link', { id: 'fb-copy-device' })
    box.classList.add('fb-chat')
    box.replaceChildren(team.length && drawer ? '' : h('header', { class: 'fb-who' }, h('span', { class: 'fb-face', 'aria-hidden': 'true' }, team.length ? '\u2709\uFE0E' : who[0].toUpperCase()), h('h2', {}, team.length ? 'Messages' : who), drawer ? '' : h('a', { class: 'btn secondary', href: on, id: 'fb-back' }, 'Back to the page')), band, way, log,
        h('div', { class: 'fb-write' }, toRow, chip, thumbs, text, input, h('p', { class: 'row-actions' }, go, add, paste || '', aboutNow), hint, says),
        h('details', { class: 'under', id: 'fb-about' }, h('summary', {}, 'What goes along, and who reads it'), h('p', {}, 'Your words and pictures, the pages that stand under the box, the version of the site, and the size of your window.'),
            h('p', {}, 'It goes, encrypted, to ', goesTo, '. The server keeps it and cannot read it. It is signed by this device: ', h('code', { id: 'fb-device' }, device), '. ', copyDevice), h('p', {}, 'Answers come from a private vault, encrypted for this browser alone and signed by the one who answers. Until they come here, the public key for them goes along with what you send. Our server sees how many answers there are, and when.'),
            h('p', {}, h('a', { href: 'https://conductor.agents.sovereignweb.site/factory/dinis-cruz/cl-1/send.design/side-panel/', target: '_blank', rel: 'noopener noreferrer', id: 'fb-asked' }, 'What was asked for this panel, and where it stands'))))
    addEventListener('storage', e => { if (e.key === R.KEY) atStep() }); addEventListener('pageshow', () => atStep())
    memoryChanged = () => { draw(); drawWay() }; about(); drawFor(); atStep(); drawPictures(); drawWay(); draw(); if (mem.full()) import('./full.mjs').then(m => m.tell()).catch(() => {})          // the box was filled anew
    if (!drawer && NONCE.test(params.get('for') ?? '')) { const nonce = params.get('for'), line = new BroadcastChannel(CHANNEL); line.onmessage = e => { if (e.data?.answer !== nonce) return; line.close(); const a = e.data.about && asked(e.data.about); if (a && !a.agent) forThem(a) }; line.postMessage({ ask: nonce }); setTimeout(() => line.close(), 20_000); history.replaceState(null, '', `/feedback/?on=${encodeURIComponent(on)}`) }          // opened by notHere() of another persona: for whom, once
    check(true); setInterval(check, EVERY); addEventListener('visibilitychange', () => { if (!document.hidden) check() })
}

const note = drawer ? null : takeNote(['feedback'])          // the drawer shares the notes of this tab with the page beside it: one that is there is for that page
if (note) { try { await offer(await U.read(note.sealed)) } catch (e) { box.replaceChildren(h('p', { class: 'sg-warn', id: 'fb-wrong' }, e.message)) } }
else { const account = current(); if (account) await write(account); else notHere(null) }
if (drawer) tell('fb-ready')

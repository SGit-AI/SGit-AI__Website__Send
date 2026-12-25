/* sent.js: /sent/, the files that this browser sent (Issues__Send #448, point 4). It reads the keyring on this device and nothing else.
 *
 * Nothing leaves the browser when the page opens. "Check if they still work" asks our server about each file by its address, never with its
 * key, and that counts as no download. Google is not asked. No key is shown here: /keys/ does that. "Forget it here" and "Stop it for
 * everybody" are two buttons with two questions, because the first one stops nothing. */
import { loadApi, settings } from './api.js'
import { $, h, button, status, failed, bytesLabel } from './ui.js'

const FIRST = 20, DAY = { dateStyle: 'long' }, day = t => new Date(t).toLocaleDateString('en-GB', DAY), time = t => new Date(t).toLocaleString('en-GB', { ...DAY, timeStyle: 'short' })
const send = await loadApi(), cfg = settings(send), ring = cfg.ring, K = send.KEYRING_KINDS
const el = { box: $('#sent'), prog: $('#progress'), askRow: $('#ask-row'), ask: $('#ask-all') }
const told = new Map()                 // what the server said, by the id of the entry; only while this page is open
let shown = FIRST

const google = e => e.where === 'google-drive', host = e => new URL(e.endpoint).host
const files = () => ring.list({ kind: K.TRANSFER })
const keyFor = e => ring.list({ kind: K.ACCESS_TOKEN }).find(t => t.endpoint === e.endpoint)?.value
/** The policy of this page names the server of Settings and those with an access key (policy.js). No other one can be asked. */
const reachable = e => !google(e) && !!e.transferId && (e.endpoint === cfg.endpoint || !!keyFor(e))
/** The name as the person knows it, without what the keyring adds for itself. */
const nameOf = e => e.label.replace(/ \((?:taken back|in your Google Drive)\)$/, '').replace(/ \((?:with a passphrase|for the key [^()]*)\)$/, '')
/** When it was sent, to the minute. Two with the same name in the same minute are also counted, the oldest first (issue 458). */
function sentAt(e) {
    const t = time(e.created), same = files().filter(x => nameOf(x) === nameOf(e) && time(x.created) === t).sort((a, b) => a.created < b.created ? -1 : a.created > b.created ? 1 : a.id < b.id ? -1 : 1)
    return same.length > 1 ? `${t}, number ${same.findIndex(x => x.id === e.id) + 1} of ${same.length}` : t
}
const bare = e => /^[\w-]{43}$/.test(e.value.split('/')[1] ?? '')

/** One of: stopped, ended, gone, works, open (nobody asked yet), with the sentence for the person. */
function stateOf(e) {
    if (e.revoked) return ['stopped', 'Stopped', `You stopped it on ${day(e.revoked)}. Nothing opens it any more.`]
    if (google(e)) return ['open', 'In your Drive', 'It works until you take it back in your Google Drive. We cannot look there.']
    const s = told.get(e.id)
    if (s?.gone) return ['gone', 'Gone', 'The server does not have it any more. Nothing opens it.']
    if (s?.ended) return ['ended', 'Ended', 'It ended, or it was opened as often as it may be.']
    const ends = s?.ends ?? e.ends
    if (ends && ends < Date.now()) return ['ended', 'Ended', `It ended on ${day(ends)}.`]
    const until = ends ? `until ${time(ends)}` : ends === 0 ? 'with no end date' : ''
    if (s?.works) return ['works', 'Works', `It works ${until || 'now'}. ${!s.count ? 'Nobody opened it yet' : s.count === 1 ? 'Opened once' : `Opened ${s.count} times`}${s.most ? `, of ${s.most} at most` : ''}.`]
    if (s?.silent) return ['open', 'Not known', 'The server did not answer. Try again later.']
    return ['open', 'Not checked', until ? `It should work ${until}${e.most ? `, or until it was opened ${e.most === 1 ? 'once' : `${e.most} times`}` : ''}.` : 'We do not know its end date here. Check if it still works.']
}

function draw() {
    const all = files()
    el.askRow.classList.toggle('hidden', !all.some(e => reachable(e) && !e.revoked))
    if (!all.length) return el.box.replaceChildren(h('p', { id: 'none' }, 'This browser sent no files yet, or somebody removed the list. '), h('p', {}, h('a', { class: 'btn', href: '/send/' }, 'Send a file')))
    el.box.replaceChildren(h('h2', { id: 'how-many' }, all.length === 1 ? 'One file' : `${all.length} files, the newest first`), h('ul', { class: 'list sent-list' }, all.slice(0, shown).map(one)),
        all.length > shown && button(`Show all ${all.length}`, () => { shown = Infinity; draw() }, 'secondary', { id: 'show-all' }) || '')
}

function one(e) {
    const [state, word, says] = stateOf(e), name = nameOf(e), at = sentAt(e), which = what => ({ 'aria-label': `${what}: ${name}, sent on ${at}` }), alive = !['stopped', 'ended', 'gone'].includes(state), place = h('div', { class: 'keys-picture-place' })
    let made = null
    const again = alive && bare(e) && button('Share again', async () => {
        if (made) { made.close(); made = null; place.replaceChildren(); again.setAttribute('aria-expanded', 'false'); return }
        again.disabled = true
        try { made = (await import('./keys-picture.js')).makePicture(e); if (made) { place.replaceChildren(made.node); again.setAttribute('aria-expanded', 'true') } } catch (err) { failed(el.prog, err) }
        again.disabled = false
    }, '', { 'data-again': e.id, 'aria-expanded': 'false', ...which('Share again') })
    const why = [], stop = alive && !google(e) && e.deleteSecret && keyFor(e) && button('Stop it for everybody', () => stopIt(e, name, at, stop), 'danger', { 'data-stop': e.id, ...which('Stop it for everybody') })
    if (alive && !bare(e)) why.push('You cannot share it again from here. It was encrypted with a passphrase or for one person, and this browser keeps only the encrypted key. Send the file again.')
    if (alive && google(e)) why.push(['To stop it for everybody, ', h('a', { href: `https://drive.google.com/file/d/${encodeURIComponent(e.fileId)}/view`, target: '_blank', rel: 'noopener noreferrer' }, 'open it in your Google Drive'), '. Stop sharing it there, or delete it.'])
    else if (alive && !stop) why.push(!e.deleteSecret ? 'You cannot stop it from here.' : [`To stop it for everybody, you need an access key for ${host(e)}. Put it in `, h('a', { href: '/settings/' }, 'Settings'), '. ', e.ends ? 'Or wait: it ends by itself.' : ''])
    return h('li', { 'data-state': state }, h('h3', {}, name), h('p', { class: 'sent-line' }, h('span', { class: `sg-status ${alive ? 'sg-status-trial' : 'sg-status-absent'}` }, word), ' ', h('span', { class: 'muted' }, [`Sent on ${at}`, e.size && bytesLabel(e.size), google(e) ? 'your Google Drive' : host(e)].filter(Boolean).join(' · '))),
        h('p', {}, says), why.map(w => h('p', { class: 'muted' }, w)),
        h('div', { class: 'row-actions' }, again, button('Forget it here', () => forget(e, name, at, alive), 'secondary', { 'data-forget': e.id, ...which('Forget it here') }), stop), place)
}

/** After an entry went, the keyboard goes to the one that took its place, or to the last one. */
function onTo(at) { const all = [...el.box.querySelectorAll('[data-forget]')], to = all[Math.min(at, all.length - 1)] ?? el.box.querySelector('a.btn'); to?.focus({ preventScroll: true }) }

function forget(e, name, at, alive) {
    const here = [...el.box.querySelectorAll('[data-forget]')].findIndex(b => b.dataset.forget === e.id)
    if (!confirm(`Forget "${name}", sent on ${at}, on this device?${alive ? ' It stops nothing: whoever has the picture can still open the file. After this you cannot share it again or stop it from here.' : ''}`)) return
    ring.remove(e.id); draw(); onTo(here); status(el.prog, `Forgotten here: ${name}.${alive ? ' The file itself still works.' : ''}`, 'ok'); el.prog.scrollIntoView({ block: 'nearest' })
}

async function stopIt(e, name, at, pressed) {
    if (!confirm(`Stop "${name}", sent on ${at}, for everybody? The server deletes the encrypted file, and no picture opens it any more. You cannot undo this. What somebody saved already stays with them.`)) return
    pressed.disabled = true
    try {
        await new send.SendTransfers({ endpoint: e.endpoint, accessToken: keyFor(e) }).remove(e.transferId, e.deleteSecret)
        ring.update(e.id, { revoked: new Date().toISOString(), deleteSecret: null })
        draw(); el.box.querySelector(`[data-forget="${CSS.escape(e.id)}"]`)?.focus({ preventScroll: true }); status(el.prog, `Stopped for everybody: ${name}. The server deleted it.`, 'ok'); el.prog.scrollIntoView({ block: 'nearest' })
    } catch (err) { failed(el.prog, err); el.prog.scrollIntoView({ block: 'nearest' }); pressed.disabled = false }
}

async function ask(e) {
    try {
        const i = await new send.SendTransfers({ endpoint: e.endpoint }).info(e.transferId), ends = i.expires_at > 0 ? i.expires_at : 0, most = i.max_downloads || 0, count = i.download_count ?? 0
        if (i.status === 'deleted') return { gone: true }
        return (i.is_expired ?? (ends && Date.now() > ends)) || i.status === 'exhausted' || (most && count >= most) ? { ended: true } : { works: true, ends, most, count }
    } catch (x) { return x.code === 'ENOTFOUND' ? { gone: true } : x.code === 'EGONE' ? { ended: true } : { silent: true } }
}

el.ask.addEventListener('click', async () => {
    const all = files().filter(e => reachable(e) && !e.revoked), n = { works: 0, over: 0, silent: 0 }
    el.ask.disabled = true; status(el.prog, 'Asking the server…')
    for (const e of all) { const s = await ask(e); told.set(e.id, s); n[s.works ? 'works' : s.silent ? 'silent' : 'over']++ }
    draw(); el.ask.disabled = false
    status(el.prog, [`${n.works} ${n.works === 1 ? 'works' : 'work'}.`, n.over && `${n.over} ${n.over === 1 ? 'does' : 'do'} not work any more.`, n.silent && `For ${n.silent} the server did not answer.`].filter(Boolean).join(' '), n.silent ? 'error' : 'ok')
})
addEventListener('storage', x => { if (!x.key || x.key === 'send.sgit.ai.keyring.v1') draw() })          // sent, stopped or removed in another tab
draw()

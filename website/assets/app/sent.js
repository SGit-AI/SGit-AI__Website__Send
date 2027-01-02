/* sent.js: /sent/, the files that this browser sent (Issues__Send #448, point 4; #487: find, filter, choose several and stop them). It reads the
 * keyring on this device and nothing else. The rows come from sent-list.mjs, which takes the entries from wherever they are kept: this browser
 * today, the file of #486 later.
 *
 * Nothing leaves the browser when the page opens. "Check if they still work" asks our server about each file by its address, never with its
 * key, and that counts as no download. Google is not asked. No key is shown here: /keys/ does that. "Take it off this list" and
 * "Stop it for everybody" are two buttons with two questions, because the first one stops nothing. */
import { loadApi, settings, accountNow } from './api.js'
import { $, h, button, status, failed, bytesLabel, sure } from './ui.js'
import { leaveNote } from '../secret/pass-on.mjs'
import { rows, matching, counts, google, forKey, nameOf, CHECKS, AT } from './sent-list.mjs'

const FIRST = 20
const send = await loadApi(), cfg = settings(send), ring = cfg.ring, K = send.KEYRING_KINDS
if (accountNow()) document.querySelector('.sg-lead').textContent = accountNow().drive ? 'The files that you sent from this persona. The list is in this browser, and in the file of this persona in your Google Drive, where Google can read it. We cannot see it. Your other devices have it when you bring the persona in step on both.' : 'The files that you sent from this persona. The list stays in this browser. It is on no other device, and we cannot see it.'          // #507
const el = { box: $('#sent'), prog: $('#progress'), askRow: $('#ask-row'), ask: $('#ask-all'), find: $('#find') }
const told = new Map()                 // what the server said, by the id of the entry; only while this page is open
const chosen = new Set()               // the files chosen to stop together, by id; only while this page is open
let shown = FIRST, text = '', show = 'all', names = new Map()          // names: contacts by the fingerprint of their key, to find a file by the person
document.head.append(h('link', { rel: 'stylesheet', href: '/assets/sent.css' }))

const host = e => { try { return new URL(e.endpoint).host } catch { return String(e.endpoint ?? '?') } }          // one entry that is not whole takes no other away (cl-2.send.qa, #1252)
const files = () => ring.list({ kind: K.TRANSFER })
const keyFor = e => ring.list({ kind: K.ACCESS_TOKEN }).find(t => t.endpoint === e.endpoint)?.value
/** The policy of this page names the server of Settings and those with an access key (policy.js). No other one can be asked. */
const reachable = e => !google(e) && !!e.transferId && (e.endpoint === cfg.endpoint || !!keyFor(e))
const bare = e => /^[\w-]{43}$/.test(e.value.split('/')[1] ?? '')

const stoppable = e => !e.revoked && !google(e) && !!e.deleteSecret && !!keyFor(e)
const GROUPS = [['all', 'All'], ['works', 'May still work'], ['ended', 'Ended'], ['stopped', 'Stopped']]

function draw() {
    const all = rows(files(), { told, people: e => { const k = forKey(e); return k ? [names.get(k) ?? '', k].filter(Boolean) : [] } })
    for (const id of chosen) if (!all.some(r => r.id === id && r.alive && stoppable(r.e))) chosen.delete(id)
    el.askRow.classList.toggle('hidden', !all.some(r => reachable(r.e) && !r.e.revoked))
    finder(all)
    if (!all.length) return el.box.replaceChildren(h('p', { id: 'none' }, 'This list is empty.'), h('p', {}, h('a', { class: 'btn', href: '/send/' }, 'Send a file')))
    const found = matching(all, { text, show }), n = found.length
    const title = text || show !== 'all' ? (n === 0 ? 'No file matches' : n === 1 ? 'One file matches' : `${n} files match, the newest first`) : all.length === 1 ? 'One file' : `${all.length} files, the newest first`
    el.box.replaceChildren(h('h2', { id: 'how-many', 'aria-live': 'polite' }, title), stopBar(), h('ul', { class: 'list sent-list' }, found.slice(0, shown).map(one)),
        n > shown && button(`Show all ${n}`, showAll, 'secondary', { id: 'show-all' }) || '')
}

/** The button goes away. Continue at the first new file, including its checkbox if present. */
function showAll() {
    const firstNew = shown
    shown = Infinity
    draw()
    const row = el.box.querySelectorAll('.sent-list > li')[firstNew]
    // A file may have ended since the last count in "May still work".
    if (!row) return el.find.querySelector('#find-text').focus()
    const target = row.querySelector('[data-pick]') ?? row.querySelector('h3')
    if (target.tagName === 'H3') target.tabIndex = -1
    target.focus()
}

/** Find by name or person, and which ones: all, may still work (a file that nobody asked about is here too), ended, stopped. Made once, then only its counts change, so that the keyboard stays. */
function finder(all) {
    el.find.hidden = all.length < 2
    if (!el.find.firstChild) {
        const input = h('input', { type: 'search', id: 'find-text', autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'find-says', placeholder: 'A name, or a person' })
        input.addEventListener('input', () => { text = input.value; shown = FIRST; draw() })
        input.addEventListener('keydown', ev => { if (ev.key === 'Escape' && input.value) { ev.preventDefault(); input.value = ''; text = ''; draw() } })
        el.find.append(h('label', { for: 'find-text' }, 'Find a file'), input, h('p', { class: 'muted', id: 'find-says' }, 'By its name, or by who it was for. It looks only in this list, in this browser.'),
            h('div', { class: 'sent-groups', role: 'group', 'aria-label': 'Which files' }, GROUPS.map(([value, words]) => button(words, () => { show = value; shown = FIRST; draw() }, 'secondary', { 'data-show': value, 'aria-pressed': 'false' }))))
    }
    // When the controls disappear, their last filter must not hide the one file left.
    if (el.find.hidden) {
        text = ''
        show = 'all'
        shown = FIRST
        el.find.querySelector('#find-text').value = ''
    }
    const n = counts(all)
    for (const b of el.find.querySelectorAll('[data-show]')) { b.setAttribute('aria-pressed', String(b.dataset.show === show)); b.textContent = `${GROUPS.find(g => g[0] === b.dataset.show)[1]} (${n[b.dataset.show]})` }
}

/** The files chosen to stop together: how many, and one press for all of them. */
function stopBar() {
    if (!chosen.size) return ''
    return h('p', { class: 'row-actions sent-chosen', id: 'chosen' }, h('span', {}, chosen.size === 1 ? 'One file chosen' : `${chosen.size} files chosen`),
        button(chosen.size === 1 ? 'Stop it for everybody' : `Stop all ${chosen.size} for everybody`, stopChosen, 'danger', { id: 'stop-chosen' }),
        button('Choose none', () => { chosen.clear(); draw(); recoverFocus() }, 'secondary', { id: 'choose-none' }))
}

function one(r) {
    const { e, state, word, says, name, at } = r, which = what => ({ 'aria-label': `${what}: ${name}, sent on ${at}` }), alive = !['stopped', 'ended', 'gone'].includes(state), place = h('div', { class: 'keys-picture-place' })
    // Use the reader's existing handover from Keys. The reader asks before using a download.
    const address = google(e) ? e.fileId && 'g.' + e.fileId : e.endpoint === cfg.endpoint && e.transferId
    const parts = e.value.split('/')
    const openFile = alive && e.link && address && bare(e) && parts.length === 2 && parts[0] === address && button('Open', () => {
        if (!leaveNote(e.value, 'own')) {
            const note = h('p', { role: 'alert', class: 'sg-warn' }, 'This tab could not open the file. Use Share again, save the picture and choose it on the Open page.')
            place.replaceChildren(note)
            again.setAttribute('aria-expanded', 'false')
            made?.close()
            made = null
            note.scrollIntoView({ block: 'nearest' })
            return
        }
        location.href = '/open/'
    }, 'secondary', { 'data-open': e.id, ...which('Open') })
    let made = null
    const again = alive && bare(e) && button('Share again', async () => {
        if (made) { made.close(); made = null; place.replaceChildren(); again.setAttribute('aria-expanded', 'false'); return }
        again.disabled = true
        try { made = (await import('./keys-picture.js')).makePicture(e); if (made) { place.replaceChildren(made.node); again.setAttribute('aria-expanded', 'true') } } catch (err) { failed(el.prog, err) }
        again.disabled = false
    }, '', { 'data-again': e.id, 'aria-expanded': 'false', ...which('Share again') })
    const why = [], stop = alive && stoppable(e) && button('Stop it for everybody', () => stopIt(e, name, at, stop), 'danger', { 'data-stop': e.id, ...which('Stop it for everybody') })
    const inDrive = alive && google(e) && e.fileId && h('a', { class: 'btn danger', 'data-drive': e.id, href: `https://drive.google.com/file/d/${encodeURIComponent(e.fileId)}/view`, target: '_blank', rel: 'noopener noreferrer', ...which('Stop it in your Google Drive') }, 'Stop it in your Google Drive')
    const pick = stop && h('input', { type: 'checkbox', class: 'sent-pick', 'data-pick': e.id, ...which('Choose to stop with others') })
    if (pick) { pick.checked = chosen.has(e.id); pick.addEventListener('change', () => { if (pick.checked) chosen.add(e.id); else chosen.delete(e.id); draw(); el.box.querySelector(`[data-pick="${CSS.escape(e.id)}"]`)?.focus({ preventScroll: true }) }) }
    if (alive && !bare(e)) why.push('You cannot share it again from here. It was encrypted with a passphrase or for one person, and this browser keeps only the encrypted key. Send the file again.')
    if (alive && google(e)) why.push('To stop it for everybody, stop sharing it in your Google Drive, or delete it there.')
    else if (alive && !stop) why.push(!e.deleteSecret ? 'You cannot stop it from here.' : [`To stop it for everybody, you need an access key for ${host(e)}. Put it in `, h('a', { href: '/settings/' }, 'Settings'), '. ', e.ends ? 'Or wait: it ends by itself.' : ''])
    if (r.people.length) why.unshift(`For ${r.people[0]}.`)
    return h('li', { 'data-state': state, 'data-file': e.id }, h('div', { class: 'sent-head' }, pick || '', h('h3', { translate: 'no' }, name)), h('p', { class: 'sent-line' }, h('span', { class: `sg-status ${alive ? 'sg-status-trial' : 'sg-status-absent'}` }, word), ' ', h('span', { class: 'muted' }, [`Sent on ${at}`, e.size && bytesLabel(e.size), google(e) ? 'your Google Drive' : host(e)].filter(Boolean).join(' · '))),
        h('p', {}, says), why.map(w => h('p', { class: 'muted' }, w)),
        h('div', { class: 'row-actions' }, openFile, again, stop, inDrive, button('Take it off this list', () => forget(e, name, at, alive), 'secondary', { 'data-forget': e.id, ...which('Take it off this list') })), place)          // what stops it stands first: the other one stops nothing (#1324)
}

/** Keep the filter. Let the keyboard clear a name with Escape or a status with All.
 * A one-file list hides both controls, so continue on the remaining row. */
function recoverFocus() {
    const target = el.find.hidden
        ? el.box.querySelector('[data-pick], [data-forget], a.btn')
        : el.find.querySelector(!text && show !== 'all' ? '[data-show=all]' : '#find-text')
    target?.focus()
}

/** After an entry went, continue on its replacement or the last visible row. */
function onTo(at) {
    const all = el.box.querySelectorAll('[data-forget]')
    if (all.length) all[Math.min(at, all.length - 1)].focus({ preventScroll: true })
    else recoverFocus()
}

/** In an identity kept in Drive, the removal travels (#605 piece E). A page that has not loaded the API yet is in no identity of Drive here. */
function marked(e) { let a = null; try { a = accountNow() } catch { return } if (a?.drive) import('./accounts.mjs').then(A => A.removed(a.storage, e.kind === 'send-transfer' ? 'sent' : 'other', e.id)).catch(() => {}) }
function forget(e, name, at, alive) {
    const here = [...el.box.querySelectorAll('[data-forget]')].findIndex(b => b.dataset.forget === e.id)
    if (!sure(`Take "${name}", sent on ${at}, off this list?${alive ? ' It stops nothing: whoever has the picture can still open the file. After this you cannot share it again or stop it from here.' : ''}`)) return
    ring.remove(e.id); marked(e); checks(); draw(); onTo(here); status(el.prog, `Off this list: ${name}.${alive ? ' The file itself still works.' : ''}`, 'ok'); el.prog.scrollIntoView({ block: 'nearest' })          // marked: in an identity kept in Drive, the removal travels (#605 piece E)
}

async function stopIt(e, name, at, pressed) {
    if (!sure(`Stop "${name}", sent on ${at}, for everybody? The server deletes the encrypted file, and no picture opens it any more. You cannot undo this. What somebody saved already stays with them.`)) return
    pressed.disabled = true
    try {
        await new send.SendTransfers({ endpoint: e.endpoint, accessToken: keyFor(e) }).remove(e.transferId, e.deleteSecret)
        ring.update(e.id, { revoked: new Date().toISOString(), deleteSecret: null })
        checks(); draw(); status(el.prog, `Stopped for everybody: ${name}. The server deleted it.`, 'ok'); el.prog.scrollIntoView({ block: 'nearest' })
        const remaining = el.box.querySelector(`[data-forget="${CSS.escape(e.id)}"]`)
        if (remaining) remaining.focus({ preventScroll: true })
        else recoverFocus()
    } catch (err) { failed(el.prog, err); el.prog.scrollIntoView({ block: 'nearest' }); pressed.disabled = false }
}

// #1046. Keep only the local entry id and the time it worked, in this persona in this browser.
// Never put the check in the keyring that can travel to Drive. A fresh reply always wins.
function checks(changes = new Map()) {
    const key = CHECKS, now = Date.now()
    try {
        const store = accountNow()?.storage ?? localStorage, raw = store.getItem(key)
        if (!raw && !changes.size) return
        let old
        try { old = new Map(JSON.parse(raw)) } catch { old = new Map() }
        const kept = []
        for (const e of files()) {
            if (!e.transferId || google(e) || e.revoked || (e.ends && e.ends <= now)) continue
            const worked = changes.has(e.id) ? changes.get(e.id) : old.get(e.id)
            if (Number.isSafeInteger(worked) && worked > 0 && worked <= now && worked >= Date.parse(e.created)) {
                kept.push([e.id, worked])
                if (!told.has(e.id)) told.set(e.id, { worked })
            }
        }
        const next = kept.length ? JSON.stringify(kept) : null
        if (next !== raw) {
            if (next) store.setItem(key, next)
            else store.removeItem(key)
        }
    } catch { /* Storage is optional. The reply still shows on this page. */ }
}

async function ask(e) {
    try {
        const i = await new send.SendTransfers({ endpoint: e.endpoint }).info(e.transferId), ends = i.expires_at > 0 ? i.expires_at : 0, most = i.max_downloads || 0, count = i.download_count ?? 0
        if (i.status === 'deleted') return { gone: true }
        return (i.is_expired ?? (ends && Date.now() > ends)) || i.status === 'exhausted' || (most && count >= most) ? { ended: true } : { works: true, ends, most, count }
    } catch (x) { return x.code === 'ENOTFOUND' ? { gone: true } : x.code === 'EGONE' ? { ended: true } : { silent: true } }
}

el.ask.addEventListener('click', async () => {
    // Keep the button in the tab order. Ignore repeat presses while requests are pending.
    if (el.ask.hasAttribute('aria-disabled')) return
    const all = files().filter(e => reachable(e) && !e.revoked), n = { works: 0, over: 0, silent: 0 }
    el.ask.setAttribute('aria-disabled', 'true'); status(el.prog, 'Asking the server…')
    try {
        const changes = new Map()
        for (const e of all) {
            const s = await ask(e)
            told.set(e.id, s)
            changes.set(e.id, s.works ? Date.now() : null)
            n[s.works ? 'works' : s.silent ? 'silent' : 'over']++
        }
        checks(changes)
    } finally { el.ask.removeAttribute('aria-disabled') }
    refreshList()
    status(el.prog, [`${n.works} ${n.works === 1 ? 'works' : 'work'}.`, n.over && `${n.over} ${n.over === 1 ? 'does' : 'do'} not work any more.`, n.silent && `For ${n.silent} the server did not answer.`].filter(Boolean).join(' '), n.silent ? 'error' : 'ok')
})
/** The names in the question: a file that was chosen may be off the screen after a search (security, round 129). */
const named = list => { const all = list.map(e => `- ${nameOf(e)}`); return all.length > 12 ? [...all.slice(0, 11), `- and ${all.length - 11} more`].join('\n') : all.join('\n') }
/** Stop every chosen file, one after the other, with one question. The ones that worked are marked stopped; the others stay chosen. */
async function stopChosen() {
    const list = files().filter(e => chosen.has(e.id) && stoppable(e)), n = list.length
    if (!n || !sure(`Stop ${n === 1 ? 'this file' : `these ${n} files`} for everybody?\n\n${named(list)}\n\nThe server deletes each encrypted file, and no picture opens it any more. You cannot undo this. What somebody saved already stays with them.`)) return
    for (const b of el.box.querySelectorAll('#stop-chosen, [data-pick], [data-stop]')) b.disabled = true
    let done = 0, not = 0
    for (const e of list) {
        status(el.prog, `Stopping ${done + not + 1} of ${n}…`)
        try {
            await new send.SendTransfers({ endpoint: e.endpoint, accessToken: keyFor(e) }).remove(e.transferId, e.deleteSecret)
            ring.update(e.id, { revoked: new Date().toISOString(), deleteSecret: null }); chosen.delete(e.id); done++
        } catch { not++ }
    }
    checks(); draw()
    const confirmed = done === 1 ? 'Stopped for everybody: one file. The server deleted it.'
        : `Stopped for everybody: ${done} files. The server deleted them.`
    const remaining = not === 1 ? 'One could not be stopped; it is still chosen. Try again later.'
        : `${not} could not be stopped; they are still chosen. Try again later.`
    const result = !done ? 'We could not confirm that sharing stopped. Check if the files still work before trying again.'
        : not ? confirmed + ' ' + remaining : confirmed
    status(el.prog, result, not ? 'error' : 'ok')
    el.prog.scrollIntoView({ block: 'nearest' })
    const retry = el.box.querySelector('#stop-chosen')
    if (retry) retry.focus({ preventScroll: true })
    else recoverFocus()
}

/** A background refresh can reorder files with the same name. Follow the ID,
 * never the row number. If the action disappeared, land on a neutral heading. */
function refreshList() {
    const active = document.activeElement
    const inList = el.box.contains(active), finding = el.find.contains(active)
    const attr = ['data-open', 'data-again', 'data-pick', 'data-forget', 'data-stop'].find(a => active.hasAttribute(a))
    const control = attr ? `[${attr}="${CSS.escape(active.getAttribute(attr))}"]`
        : ['show-all', 'choose-none', 'stop-chosen'].includes(active.id) ? `#${CSS.escape(active.id)}` : null
    draw()
    if (!inList && !(finding && el.find.hidden)) return
    const same = control && el.box.querySelector(control)
    const next = same || el.box.querySelector('#how-many, a.btn')
    if (!next) return
    if (next.tagName === 'H2') next.tabIndex = -1
    next.focus()
}

addEventListener('storage', x => { if (!x.key || x.key.endsWith('send.sgit.ai.keyring.v1')) { checks(); refreshList() } })          // sent, stopped or removed in another tab
checks()
draw()
/** From "Your files" (#1119): begin at that file, also when it stands below the first ones. */
function reach() {
    let id = null; try { id = sessionStorage.getItem(AT); sessionStorage.removeItem(AT) } catch { /* no storage: the list begins at its top */ }
    if (!id || !files().some(e => e.id === id)) return
    shown = Infinity; draw(); const head = el.box.querySelector(`[data-file="${CSS.escape(id)}"] h3`); if (!head) return
    head.tabIndex = -1; head.scrollIntoView({ block: 'center' }); head.focus({ preventScroll: true })
}
reach()
/** The names of contacts, so that a file locked for one person can be found by that person. Only read when such a file is in the list, so that a visit makes no store. */
if (files().some(forKey)) import('./keystore.js').then(m => m.contacts.list()).then(list => { names = new Map(list.map(c => [c.fingerprint, c.name])); refreshList() }, () => {})

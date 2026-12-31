/* check.mjs: /check/ (Issues__Send #528, point 5). Is each file of this version, as this browser fetches it, the one we published?
 *
 * One press: it reads /files.json and the list that it names (tools/files.py), always fresh from the site, and checks the list by its SHA-256. Then it
 * fetches each file of the list as any page would (cache: 'default', so from what this browser keeps when it has it), and hashes it here (SubtleCrypto).
 * Repair appears only when a file does not match. Only after a press it fetches those files, and no other, past the browser's store (cache: 'reload'),
 * and loads the page again; then it checks once more by itself. It sends nothing: every request is a GET of a file of this site, and the policy of
 * the page allows no other address. Every path is put in as text, never as markup. */
const $ = id => document.getElementById(id)
const MANY = 6                                                                                  // files at a time: a phone keeps answering
const AGAIN = 'send.sgit.ai.check.again'                                                        // one press of Repair, for the load after it: then it checks by itself, once
const HERE = (/\/r\/([0-9a-f]{10})\/assets\//.exec(import.meta.url) ?? [])[1]                  // the build of this page's own code
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('')
const sha256 = async data => hex(await crypto.subtle.digest('SHA-256', data))
const button = $('check'), result = $('result'), box = $('repair-box'), mend = $('repair')
let wrong = [], unread = []
const link = $('list-file')
if (link && HERE) link.href = `/r/${HERE}/files.json`                                       // the list itself, whose SHA-256 the release message carries

async function get(path, cache) {
    const r = await fetch(path, { cache, credentials: 'same-origin', redirect: 'error' })
    if (!r.ok) throw new Error(String(r.status))
    return r.arrayBuffer()
}

/** Each of these, MANY at a time. */
async function each(list, work) {
    let next = 0
    await Promise.all(Array.from({ length: Math.min(MANY, list.length) }, async () => { while (next < list.length) await work(list[next++]) }))
}

/** What the result says: lines of text, and a list of paths or a SHA-256, all as text. */
function show(...parts) {
    result.replaceChildren(...parts.map(([tag, words, cls]) => {
        const el = document.createElement(tag)
        if (Array.isArray(words)) for (const w of words) { const li = document.createElement('li'), code = document.createElement('code'); code.textContent = w; li.append(code); el.append(li) }
        else if (tag === 'code') { el.textContent = words; el.translate = false }
        else if (tag === 'a') { el.href = words; el.textContent = location.origin + words; el.translate = false }
        else el.textContent = words
        if (cls) el.className = cls
        return el
    }))
}

/** The current list, checked by the SHA-256 that /files.json names. Throws a sentence for the person. */
async function theList() {
    let current, bytes
    try { current = JSON.parse(new TextDecoder().decode(await get('/files.json', 'no-store'))); bytes = await get(current.list, 'no-store') }
    catch { throw new Error('The list of our files could not be read. Check that this browser is online, and press again.') }
    const build = String(current.build ?? '')
    if (!/^[0-9a-f]{10}$/.test(build) || current.list !== `/r/${build}/files.json` || await sha256(bytes) !== current.sha256) throw new Error('The list of our files does not match its SHA-256. Load this page again, and if this stays, please tell us.')
    const list = JSON.parse(new TextDecoder().decode(bytes)), files = Array.isArray(list.files) ? list.files : []
    if (list.build !== build || !files.length || files.some(f => typeof f.path !== 'string' || !f.path.startsWith(`/r/${build}/`) || f.path.includes('..') || !/^[0-9a-f]{64}$/.test(f.sha256) || !Number.isInteger(f.size))) throw new Error('The list of our files does not match its SHA-256. Load this page again, and if this stays, please tell us.')
    return { version: String(list.version), build, sha: current.sha256, files, at: current.list }
}

async function check() {
    button.disabled = true; box.hidden = true; wrong = []; unread = []
    show(['p', 'Reading the list of our files…'])
    try {
        const { version, build, sha, files, at } = await theList()
        if (link) link.href = at
        show(['p', `Checking ${files.length} files…`])
        await each(files, async f => {
            try { const b = await get(f.path, 'default'); if (b.byteLength !== f.size || await sha256(b) !== f.sha256) wrong.push(f.path) }
            catch { unread.push(f.path) }                                                       // not read is not old or changed: it is said apart, and Repair is not for it
        })
        const before = HERE && HERE !== build                                                   // this page itself is of the version before: it says so, and names no file for it
        wrong.sort(); unread.sort()
        if (!wrong.length && !unread.length && !before) show(['p', `Every file that this browser has for ${version} is the one we published (${files.length} files).`, 'c-ok'], ['p', 'The SHA-256 of the list, to compare with the one in the message of this release on GitHub:'], ['code', sha, 'c-sum'], ['p', 'It is the SHA-256 of this file:'], ['a', at, 'c-at'])
        else {
            const parts = []
            if (before) parts.push(['p', 'This page is from the version before. Load it again, and press again.', 'c-bad'])
            if (wrong.length) parts.push(['p', 'This browser has an old or changed file:', 'c-bad'], ['ul', wrong, 'c-files'])
            if (unread.length) parts.push(['p', unread.length === 1 ? 'One file could not be read just now. Press again:' : `${unread.length} files could not be read just now. Press again:`, 'c-bad'], ['ul', unread, 'c-unread'])
            show(...parts)
            if (!wrong.length) { button.disabled = false; return }
            $('repair-says').textContent = wrong.length === 1 ? 'Repair loads only this file again, from the site and not from what this browser keeps, and then loads this page again.'
                : `Repair loads only these ${wrong.length} files again, from the site and not from what this browser keeps, and then loads this page again.`
            box.hidden = false; mend.disabled = false
        }
    } catch (e) { show(['p', e.message, 'c-bad']) }
    button.disabled = false
}

async function repair() {
    mend.disabled = true; button.disabled = true
    show(['p', 'Loading the files again…'])
    await each(wrong, async path => { await fetch(path, { cache: 'reload', credentials: 'same-origin', redirect: 'error' }).catch(() => {}) })
    try { sessionStorage.setItem(AGAIN, '1') } catch { /* no storage: the person presses again */ }
    location.reload()
}

button.addEventListener('click', check)
mend.addEventListener('click', repair)
button.hidden = false
let again = false
try { again = sessionStorage.getItem(AGAIN) === '1'; sessionStorage.removeItem(AGAIN) } catch { /* no storage */ }
if (again) check()

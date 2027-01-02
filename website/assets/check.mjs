/* check.mjs: /check/ (Issues__Send #528, point 5). Is each file of this version, as this browser fetches it, the one we published?
 *
 * One press: it reads /files.json and the list that it names (tools/files.py), always fresh from the site, and checks the list by its SHA-256. Then it
 * fetches each file of the list as any page would (cache: 'default', so from what this browser keeps when it has it), and hashes it here (SubtleCrypto).
 * Repair appears only when a file does not match. Only after a press it fetches those files, and no other, past the browser's store (cache: 'reload'),
 * and loads the page again; then it checks once more by itself. It sends nothing: every request is a GET of a file of this site, and the policy of
 * the page allows no other address. Every path is put in as text, never as markup. */
const $ = id => document.getElementById(id)
const MANY = 6                                                                                  // files at a time: a phone keeps answering
const STILL = 15000                                                                             // a connection that says nothing for so long has ended
const SHOWN = 10                                                                                // paths of files on the page at most: after a break it was more than 400
const AGAIN = 'send.sgit.ai.check.again'                                                        // one press of Repair, for the load after it: then it checks by itself, once
const HERE = (/\/r\/([0-9a-f]{10})\/assets\//.exec(import.meta.url) ?? [])[1]                  // the build of this page's own code
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('')
const sha256 = async data => hex(await crypto.subtle.digest('SHA-256', data))
const button = $('check'), result = $('result'), box = $('repair-box'), mend = $('repair')
let wrong = [], unread = []
const link = $('list-file')
if (link && HERE) link.href = `/r/${HERE}/files.json`                                       // the list itself, whose SHA-256 the release message carries

/** A file, as bytes. A connection that says nothing for STILL milliseconds has an end here (cl-2.send.qa, v0.2.80): each part that comes gives it that time again, so a slow one is not cut off. */
async function get(path, cache) {
    const stop = new AbortController(), parts = []; let late, still = false
    const wait = () => { clearTimeout(late); late = setTimeout(() => { still = true; stop.abort() }, STILL) }
    wait()
    try {
        const r = await fetch(path, { cache, credentials: 'same-origin', redirect: 'error', signal: stop.signal })
        if (!r.ok) throw new Error(String(r.status))
        for (const from = r.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; parts.push(value); wait() }
        return await new Blob(parts).arrayBuffer()
    } catch (e) { throw Object.assign(new Error(e.message), { still }) } finally { clearTimeout(late) }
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

/** The first of these paths, and how many more there are. */
const some = (paths, cls) => [['ul', paths.slice(0, SHOWN), cls], ...paths.length > SHOWN ? [['p', `There are ${paths.length - SHOWN} more.`]] : []]

/** The current list, checked by the SHA-256 that /files.json names. Throws a sentence for the person. */
async function theList() {
    let current, bytes
    try { current = JSON.parse(new TextDecoder().decode(await get('/files.json', 'no-store'))); bytes = await get(current.list, 'no-store') }
    catch { throw new Error('The list of our files could not be read. Check that this browser is online, and press again.') }
    const build = String(current.build ?? '')
    if (!/^[0-9a-f]{10}$/.test(build) || current.list !== `/r/${build}/files.json` || await sha256(bytes) !== current.sha256) throw new Error('The list of our files does not match its SHA-256. A new version may just have come out, so try again in ten minutes. If this stays, please tell us.')
    const list = JSON.parse(new TextDecoder().decode(bytes)), files = Array.isArray(list.files) ? list.files : []
    if (list.build !== build || !files.length || files.some(f => typeof f.path !== 'string' || !f.path.startsWith(`/r/${build}/`) || f.path.includes('..') || !/^[0-9a-f]{64}$/.test(f.sha256) || !Number.isInteger(f.size))) throw new Error('The list of our files does not match its SHA-256. A new version may just have come out, so try again in ten minutes. If this stays, please tell us.')
    return { version: String(list.version), build, sha: current.sha256, files, at: current.list }
}

async function check() {
    button.disabled = true; box.hidden = true; wrong = []; unread = []
    show(['p', 'Reading the list of our files…'])
    try {
        const { version, build, sha, files, at } = await theList()
        if (link) link.href = at
        show(['p', `Checking ${files.length} files…`])
        let silent = false                                                                      // one file met a connection that says nothing: the others are not asked for, each would wait as long
        await each(files, async f => {
            if (silent) return unread.push(f.path)
            try { const b = await get(f.path, 'default'); if (b.byteLength !== f.size || await sha256(b) !== f.sha256) wrong.push(f.path) }
            catch (e) { unread.push(f.path); if (e.still) silent = true }                                                       // not read is not old or changed: it is said apart, and Repair is not for it
        })
        const before = HERE && HERE !== build                                                   // this page itself is of the version before: it says so, and names no file for it
        wrong.sort(); unread.sort()
        if (!wrong.length && !unread.length && !before) show(['p', `Every file that this browser has for ${version} is the one we published (${files.length} files).`, 'c-ok'], ['p', 'The SHA-256 of the list, to compare with the one in the message of this release on GitHub:'], ['code', sha, 'c-sum'], ['p', 'It is the SHA-256 of this file:'], ['a', at, 'c-at'])
        else {
            const parts = []
            if (before) parts.push(['p', 'This page is from the version before. Load it again, and press again.', 'c-bad'])
            if (wrong.length) parts.push(['p', 'This browser has an old or changed file:', 'c-bad'], ...some(wrong, 'c-files'))
            if (unread.length) parts.push(['p', unread.length === 1 ? 'One file could not be read just now. Press again:' : `${unread.length} files could not be read just now. Press again:`, 'c-bad'], ...some(unread, 'c-unread'))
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
    mend.disabled = true; button.disabled = true; let left = 0
    show(['p', 'Loading the files again…'])
    await each(wrong, async path => { if (left) return; await get(path, 'reload').catch(() => { left++ }) })
    if (left) { show(['p', 'The files could not be loaded again just now. Check that this browser is online, and press Repair again.', 'c-bad']); mend.disabled = false; button.disabled = false; return }          // to load the page again now would lose it
    try { sessionStorage.setItem(AGAIN, '1') } catch { /* no storage: the person presses again */ }
    location.reload()
}

button.addEventListener('click', check)
mend.addEventListener('click', repair)
button.hidden = false
let again = false
try { again = sessionStorage.getItem(AGAIN) === '1'; sessionStorage.removeItem(AGAIN) } catch { /* no storage */ }
if (again) check()

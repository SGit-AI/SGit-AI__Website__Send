/* see-inside.mjs: /tools/see-inside/, "See what is inside a picture" (Issues__Send #977, issue 821). The viewer is not ours: it is the viewer of
 * images.tool.sovereignweb.site at v0.2.1, copied byte for byte into ../vendor/see-inside/v0.2.1/ and held to the hashes of its files.json
 * (tests/test_see_inside.mjs). It brings its own words in English and Portuguese. This page adds only what Send knows (cl-1.send.design): that a
 * picture is one of ours ("Open it", which takes it to /open/), and the way to the photo tool with the photo. Both hand the picture on as
 * ../app/photo-in.js does: encrypted in this browser, the key in the note of the tab alone. The page can reach no address: its policy allows no
 * connection, so even its example comes from a module of this site. What it counts: the view of the page, as every page, and nothing else. */
import { seeInside } from '../vendor/see-inside/v0.2.1/viewer.mjs'
import { words } from '../vendor/see-inside/v0.2.1/words.mjs'

const root = document.getElementById('see'), OURS = ['png', 'jpeg', 'webp']
root.classList.add('si-auto'); root.setAttribute('translate', 'no')          // si-auto: its dark look follows the device, as this page does (a strict page keeps no theme)          // the viewer's own words, in the language of the page; the few of Send go through our lists below
/** The words of the lists of the site (../lang/say.mjs) are there only once that has run: on a page in another language this waits for it, a moment at most. */
const ready = /^en/.test(document.documentElement.lang) || globalThis.sgWords ? Promise.resolve() : new Promise(ok => { document.addEventListener('sg-words', ok, { once: true }); setTimeout(ok, 3000) })
await ready
const t = text => globalThis.sgWords?.(text) ?? text, pt = /^pt/.test(document.documentElement.lang)
const el = (tag, set, ...kids) => { const x = document.createElement(tag); for (const [k, v] of Object.entries(set)) x.setAttribute(k, v); x.append(...kids); return x }

/** Hands the picture to another page of ours, and goes there. Without room in this browser it says so, and the picture stays here. */
async function handTo(blob, name, noun, where, said) {
    const file = new File([blob], name, { type: blob.type || 'image/png' })
    if (await (await import('../app/photo-in.js')).put(file, false, null, noun)) location.href = where
    else said.textContent = t('This browser keeps nothing for the next page. Save the picture, and give it to that page there.')
}
/** The viewer's words, and two of them for a picture of Send in which it finds nothing: "0 things found" would read as if nothing were in it (cl-1.send.qa, #977). */
const said0 = pt ? words.pt : words.en, own = { ...said0 }
/** Is it one of ours? Two readers: a file in a picture is told by its bytes (../app/picture-file-look.js), all the others by their drawing. One that was changed or cut is ours too, and /open/ says so. */
async function ours(blob) {
    const file = new File([blob], 'picture', { type: blob.type || 'image/png' })
    try { const way = await import('../app/picture-file-look.js'); if (await way.mayBe(file) && await way.read(file).catch(() => true)) return true } catch { /* the reader did not load: the other one is asked */ }
    try { return !!(await (await import('../app/picture.js')).inPicture(file, { brief: true }))?.kind } catch { return false }
}
/** A picture of Send: what it is, and "Open it". Only a PNG, JPEG or WebP can be one of ours; the reader of our pictures says the rest. */
async function above(blob, seen) {
    Object.assign(own, { none: said0.none, none2: said0.none2 })
    if (!OURS.includes(seen.kind) || !await ours(blob)) return null
    Object.assign(own, { none: t('files or notes in the open'), none2: t('But something encrypted is in its drawing.') })
    const said = el('p', { class: 'si-soft', role: 'status' }), go = el('button', { type: 'button', class: 'si-button si-first', id: 'see-open' }, t('Open it'))
    go.addEventListener('click', () => handTo(blob, 'picture.png', 'look', '/open/', said))
    return el('div', { class: 'si-group', id: 'see-ours' }, el('p', {}, el('strong', {}, t('This is a picture of Send.')), ' ', t('Something was encrypted into it. The page that opens pictures opens it, and keeps nothing.')), el('div', { class: 'si-row' }, go), said)
}
/** The name of the photo, for the photo tool. It is the word of a stranger: no sign that one does not see, no folder, at most 100 letters. And it ends as the file is by its own kind, or the photo tool saves a PNG as .jpg. */
function named(name, type) {
    const ends = { 'image/png': ['png'], 'image/webp': ['webp'] }[type] ?? ['jpg', 'jpeg'], [, body, end = ''] = /^(.*?)(?:\.([a-z0-9]{1,5}))?$/is.exec(String(name ?? '').replace(/[\p{C}\p{Zl}\p{Zp}\uFFFD/\\]/gu, ''))
    return `${[...body].slice(0, 100).join('').trim() || 'photo'}.${ends.includes(end.toLowerCase()) ? end : ends[0]}`
}
const photoSaid = el('p', { class: 'si-soft', role: 'status', id: 'see-photo-said' })
seeInside(root, {
    words: own,
    examples: [{ name: 'plan.png', title: t('A picture with a plan'), line: t('Three files behind the drawing'), get: () => import('./see-inside-example.mjs').then(m => new Blob([m.bytes], { type: 'image/png' })) }],
    line: el('p', {}, t('To put a file inside a picture yourself, use Send:'), ' ', el('a', { href: globalThis.sgPage?.('/send/') ?? '/send/' }, t('send a file'))),
    above,
    photo: (blob, name) => handTo(blob, named(name, blob.type), 'look-photo', '/tools/photo-data/', photoSaid),
    photoWords: t('See what it says, or take it out'),
})
root.after(photoSaid)

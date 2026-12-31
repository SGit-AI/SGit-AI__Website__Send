/* tools/see-inside.mjs, with its comments: website/assets/tools/see-inside.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { seeInside } from '../vendor/see-inside/v0.2.0/viewer.mjs'
import { words } from '../vendor/see-inside/v0.2.0/words.mjs'

const root = document.getElementById('see'), OURS = ['png', 'jpeg', 'webp']
root.classList.add('si-auto'); root.setAttribute('translate', 'no')          // si-auto: its dark look follows the device, as this page does (a strict page keeps no theme)          // the viewer's own words, in the language of the page; the few of Send go through our lists below
const ready = /^en/.test(document.documentElement.lang) || globalThis.sgWords ? Promise.resolve() : new Promise(ok => { document.addEventListener('sg-words', ok, { once: true }); setTimeout(ok, 3000) })
await ready
const t = text => globalThis.sgWords?.(text) ?? text, pt = /^pt/.test(document.documentElement.lang)
const el = (tag, set, ...kids) => { const x = document.createElement(tag); for (const [k, v] of Object.entries(set)) x.setAttribute(k, v); x.append(...kids); return x }

async function handTo(blob, name, noun, where, said) {
    const file = new File([blob], name, { type: blob.type || 'image/png' })
    if (await (await import('../app/photo-in.js')).put(file, false, null, noun)) location.href = where
    else said.textContent = t('This browser keeps nothing for the next page. Save the picture, and give it to that page there.')
}
async function above(blob, seen) {
    if (!OURS.includes(seen.kind)) return null
    let found = null; try { found = await (await import('../app/picture.js')).inPicture(new File([blob], 'picture', { type: blob.type || 'image/png' }), { brief: true }) } catch { return null }
    if (!found?.kind) return null
    const said = el('p', { class: 'si-soft', role: 'status' }), go = el('button', { type: 'button', class: 'si-button si-first', id: 'see-open' }, t('Open it'))
    go.addEventListener('click', () => handTo(blob, 'picture.png', 'look', '/open/', said))
    return el('div', { class: 'si-group', id: 'see-ours' }, el('p', {}, el('strong', {}, t('This is a picture of Send.')), ' ', t('Something was encrypted into it. The page that opens pictures opens it, and keeps nothing.')), el('div', { class: 'si-row' }, go), said)
}
const photoSaid = el('p', { class: 'si-soft', role: 'status', id: 'see-photo-said' })
seeInside(root, {
    words: pt ? words.pt : words.en,
    examples: [{ name: 'plan.png', title: t('A picture with a plan'), line: t('Three files behind the drawing'), get: () => import('./see-inside-example.mjs').then(m => new Blob([m.bytes], { type: 'image/png' })) }],
    line: el('p', {}, t('To put a file inside a picture yourself, use Send:'), ' ', el('a', { href: globalThis.sgPage?.('/send/') ?? '/send/' }, t('send a file'))),
    above,
    photo: blob => handTo(blob, { 'image/png': 'photo.png', 'image/webp': 'photo.webp' }[blob.type] ?? 'photo.jpg', 'look-photo', '/tools/photo-data/', photoSaid),          // its own kind in its name, or the photo tool saves a PNG as .jpg (cl-1.send.tools)
    photoWords: t('See what it says, or take it out'),
})
root.after(photoSaid)

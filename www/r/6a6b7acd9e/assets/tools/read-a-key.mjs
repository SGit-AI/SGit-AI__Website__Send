/* read-a-key.mjs: /tools/read-a-key/. Two boxes: what is this key, and is the other one the same?
 *
 * A private key does not stay: it is taken out of the box in the moment that it is seen, before anything else is done. Pasted, it does not
 * get into the box at all. The fingerprint of its PUBLIC half is shown when we worked that half out and tried the two on each other, see publicHalf in read.mjs. That is no
 * secret, everybody who has the public key can see it, and it answers the question that people have: which public key belongs to this one? */
import { $, h, show, leaving } from './common.mjs'
import { readText, readBytes, isDer, isPrivate, privateBytes, publicHalf, prints, same } from './read.mjs'
import { loadPicture } from '../secret/picture.mjs'
import { readPicture, allHere, getSoon } from '../secret/kinds/index.mjs'
import { whatIs } from '../secret/carry.mjs'

const MOST = 100000                                      // bytes of a file that can be a key
const fail = message => { throw Object.assign(new Error(message), { code: 'E' }) }
const boxes = ['one', 'two'].map(id => ({ id, key: null, round: 0, took: false }))
const field = box => $(`${box.id}-text`)

const line = (name, value, mono) => value && h('div', {}, h('dt', {}, name), h('dd', mono ? { class: 'mono', translate: 'no' } : {}, value))
function draw(box, ...inside) { $(`${box.id}-says`).replaceChildren(...inside.filter(Boolean)); verdict() }
function verdict() {
    const [a, b] = boxes.map(x => x.key), yes = a && b && same(a.der, b.der)
    $('verdict').textContent = !a || !b ? '' : !yes ? 'Two different keys' : a.half !== b.half ? 'The same key: these are its two halves' : 'The same key'
    $('verdict').dataset.same = a && b ? String(!!yes) : ''; show($('on-send'), !!a?.fits && !a.half)
}

/** work: a function that gives { key } or { half: the public half of a private key, or null }. Nothing of the private key is in it. */
async function take(box, work) {
    const mine = ++box.round
    box.key = null; draw(box, h('p', {}, 'Reading'))
    let got, wrong
    try { got = await work() } catch (e) { wrong = /^E/.test(e.code ?? '') ? e.message : 'We could not read this.' }
    if (mine !== box.round) return
    if (wrong) return draw(box, h('p', { class: 't-msg' }, wrong))
    const key = got.key ?? got.half, isHalf = 'half' in got
    box.key = key && { ...key, half: isHalf }
    const { short, long } = key ? await prints(key.der) : {}
    if (mine !== box.round) return
    draw(box, isHalf && h('p', { class: 't-msg' }, h('strong', {}, 'That is a PRIVATE key. '), 'We took it out, and kept nothing of it. It belongs to one person, and nobody else may have it. ', key ? 'Below is its public half, which is not secret.' : 'We cannot show its public half: it is encrypted, damaged, or of a kind that this page does not read.'),
        key && h('dl', {}, line('Kind', `${isHalf ? 'Public half of a private key' : 'Public key'}, ${key.kind}`), line('Size', key.size), line('Fingerprint', short, true), line('Longer, to compare on a call', long, true), line('As SSH writes it', key.ssh, true)))
}
const takePrivate = (box, given) => { box.took = true; field(box).value = ''; $(`${box.id}-file`).value = ''; return take(box, async () => ({ half: await publicHalf(given) })) }

function typed(box) {
    const text = field(box).value
    if (isPrivate(text)) return takePrivate(box, text)
    if (!text.trim() && box.took) return                 // we emptied it ourselves, and what we said about it stays
    box.took = false
    if (!text.trim()) { box.round++; box.key = null; return draw(box) }
    take(box, async () => ({ key: await readText(text) }))
}

/** What stands in a picture: the strip or the code of a card of ours, or a QR code with a key or a link in it. */
async function fromPicture(file) {
    let picture
    try { picture = await loadPicture(file) } catch { fail('This picture could not be read. Take a screenshot of it, and choose that.') }
    try {
        const bytes = await readPicture(picture).catch(() => null)
        if (bytes) { const { kind, text } = whatIs(bytes); return kind === 'access-key' ? fail('This is an access key for sending files, and it is encrypted. Settings opens it.') : kind === 'file' ? fail('This is the key of a file that somebody sent, and not a key of a person. The page Open takes it.') : kind === 'secret' ? fail('There is a secret in this picture, and not a key. The page Share a secret opens it.') : text }
        await allHere().catch(() => fail('A part of this page did not arrive, so we could not read this picture. Load the page again.'))
        for (const size of [1600, 1000]) { const image = picture.pixels(size), got = self.jsQR(image.data, image.width, image.height); if (got?.data) return got.data }      // jsQR comes with kinds/qr.mjs
        return fail('There is no key in this picture that we can read. Is it small or cut off? Then ask for the key as text.')
    } finally { picture.close() }
}
async function given(box, file) {
    if (!file) return
    box.took = false; field(box).value = ''; $(`${box.id}-file`).value = ''
    await take(box, async () => {
        const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer().catch(() => fail('We could not read this file.')))
        const isPicture = file.type.startsWith('image/') || /^(89504e47|ffd8ff|47494638|52494646)/.test(Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''))
        if (!isPicture && file.size > MOST) fail('This file is too large to be a key.')
        if (isPicture) { const text = await fromPicture(file); return isPrivate(text) ? { half: await publicHalf(text) } : { key: await readText(text) } }
        const all = new Uint8Array(await file.arrayBuffer())
        if (isDer(all)) return privateBytes(all) ? { half: await publicHalf(all) } : { key: await readBytes(all) }
        const text = new TextDecoder().decode(all)
        return isPrivate(text) ? { half: await publicHalf(text) } : { key: await readText(text) }
    })
}

function clear() { for (const box of boxes) { box.round++; box.key = null; box.took = false; field(box).value = ''; $(`${box.id}-file`).value = ''; draw(box) } }

for (const box of boxes) {
    field(box).addEventListener('input', () => typed(box))
    field(box).addEventListener('paste', e => {
        const text = e.clipboardData.getData('text/plain'), [file] = e.clipboardData.files
        if (file && !text) { e.preventDefault(); given(box, file) }
        else if (isPrivate(text)) { e.preventDefault(); takePrivate(box, text) }
    })
    $(`${box.id}-choose`).addEventListener('click', () => $(`${box.id}-file`).click())
    $(`${box.id}-file`).addEventListener('change', () => given(box, $(`${box.id}-file`).files[0]))
}
/** A file that is dropped goes to the box under it, or to the first one. The browser must not open it in place of the page. */
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() })
addEventListener('drop', e => {
    const box = boxes.find(b => e.target.closest?.(`#${b.id}`)) ?? boxes[0], [file] = e.dataTransfer?.files ?? [], text = e.dataTransfer?.getData('text/plain') ?? ''
    if (file) { e.preventDefault(); given(box, file) } else if (isPrivate(text)) { e.preventDefault(); takePrivate(box, text) }
})
$('empty').addEventListener('click', () => { clear(); field(boxes[0]).focus() })
leaving(clear, clear)
clear()
getSoon()
/** "Encrypt something for it" (#415): the public key of the first box goes on to /send/, with its owner chosen (hand-on.mjs). Never a private one: on-send is shown only for a public key. */
$('to-send').addEventListener('click', async () => {
    const a = boxes[0].key; if (!a?.fits || a.half) return
    $('to-send').disabled = true
    try { await (await import('./hand-on.mjs')).toSend(a.der) } catch { $('to-send').disabled = false; $('says-send').textContent = 'This key could not be taken there. Copy it, and paste it on Send.' }
})

/* as-agent.js: for a demo, open something as a test agent, in the same browser (issue 331). It shows both sides of Send beside each other: what
 * the agent reads, and what everybody else sees.
 *
 * Only for the three test agents, whose private keys are public on purpose. Their keys load after the press, from test-private-keys.js, and are
 * not kept. There is no way in for another private key: the key is taken by the fingerprint of the agent, never from the person. */
import { h, bytesLabel, button, row, errorText, saveAs } from './ui.js'
import { testAgent } from './people.js'
import { inPicture } from './picture.js'

/** The private key of a test agent, in a form that no page can take out again. An error for everybody else. */
export async function agentKey(send, print) {
    if (!testAgent(print)) throw Object.assign(new Error('This is not the key of a test agent.'), { code: 'EPERSON' })
    const { TEST_PRIVATE_KEYS } = await import('./test-private-keys.js'), { privateKey, fingerprint } = await send.keys.importPrivateKey(TEST_PRIVATE_KEYS[print])
    if (fingerprint !== print) throw Object.assign(new Error('The key of this test agent does not fit. Load the page again.'), { code: 'EFINGERPRINT' })
    return privateKey
}

/** The button. opened: what to do with the key. Says so itself when it does not work. */
export function asAgent(send, print, opened) {
    const says = h('p', { class: 'field-says', role: 'alert' }), go = button(`Open it as ${testAgent(print)}`, async () => {
        go.disabled = true; says.textContent = ''
        try { await opened(await agentKey(send, print)) } catch (e) { says.textContent = e instanceof TypeError ? 'The key of the test agent did not load. Try again.' : errorText(e); says.className = 'field-says error' }
        go.disabled = false
    }, '', { id: 'open-as' })
    return [h('p', {}, 'The key fits. One press opens it.'), row(go), says]
}

const SVG = 'http://www.w3.org/2000/svg', LOCK = 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 11V7a4 4 0 0 1 8 0v4', KEY = 'M12.5 15a4.5 4.5 0 1 1-9 0a4.5 4.5 0 0 1 9 0zM11.2 11.8L20 3M16.5 6.5l3 3M13.8 9.2l2 2'
function icon(d) {
    const svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path')
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', d); svg.append(path); return svg
}
/** The two sides. mine: what the agent has now. others: what everybody else has. noun: what is locked. */
export const bothSides = (print, mine, others, noun = 'secret') => h('div', { class: 'demo', id: 'both-sides' },
    h('div', { class: 'sides' },
        h('section', { class: 'side side--key', 'aria-labelledby': 'side-agent' }, h('h3', { id: 'side-agent' }, icon(KEY), h('span', {}, `${testAgent(print)} `, h('small', {}, 'has the key'))), h('div', { id: 'agent-side' }, mine)),
        h('section', { class: 'side side--locked', 'aria-labelledby': 'side-others' }, h('h3', { id: 'side-others' }, icon(LOCK), h('span', {}, 'Everybody else ', h('small', {}, 'has the key too'))), h('div', { id: 'others-side' }, others))),
    h('p', { class: 'muted' }, `With a real person, only they have the key. ${testAgent(print)} is a `, h('a', { href: '/test-agents/', target: '_blank', rel: 'noopener' }, 'test agent'), `, and its key is public on purpose. So everybody can open this ${noun}: made-up content only.`))

const scrambled = locked => h('p', { class: 'scrambled', 'aria-hidden': 'true' }, locked.slice(0, 110) + '…')
/** What somebody without the key has of a secret: a piece of the locked text, as it is. */
export const onlyLocked = sealed => [h('p', {}, h('strong', {}, 'They can read it too.'), ' The key of a test agent is public. Without a key, all there is is this:'), scrambled(sealed)]
export const lockedFile = (size, bytes) => [h('p', {}, h('strong', {}, 'They can open it too.'), ' The key of a test agent is public.'), h('p', {}, `Without a key, all one sees is an encrypted file${size ? ` of ${bytesLabel(size)}` : ''}. Not its name, and not what is in it.`), bytes && scrambled(btoa(String.fromCharCode(...bytes.slice(0, 90))))]

const text = (print, words) => h('pre', { id: 'agent-text', class: 'opened', tabindex: '0', translate: 'no', role: 'region', 'aria-label': `What ${testAgent(print)} reads` }, words)
/** The two sides on /send/. The button first, and what opened takes its place. open: the key in, what the agent has out. */
function demo(send, print, others, noun, open) {
    const mine = h('div'); mine.append(...asAgent(send, print, async privateKey => {
        mine.replaceChildren(...[await open(privateKey)].flat()); const first = mine.querySelector('[tabindex]'); first.focus({ preventScroll: true }); mine.closest('.demo').scrollIntoView({ block: 'nearest' })
    }))
    return bothSides(print, mine, others, noun)
}
/** After a secret was locked for a test agent. made: what makePicture gave, or nothing. The agent reads the picture itself, as with every picture that somebody gets. */
export function demoSecret(send, print, sealed, made) {
    const small = h('canvas', { class: 'small-picture', role: 'img', 'aria-label': 'The same picture, small' }), draw = () => { small.width = 240; small.height = Math.round(240 * made.canvas.height / made.canvas.width); const c = small.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(made.canvas, 0, 0, small.width, small.height) }
    if (made.canvas) draw()
    const box = demo(send, print, made.canvas ? [small, h('p', {}, h('strong', {}, 'They can read it too.'), ' The key of a test agent is public, so whoever has the picture can open it. We do not have the picture.')] : onlyLocked(sealed), 'secret', async privateKey => {
        const bytes = made.file ? (await inPicture(made.file)).bytes : send.secret.fromText(sealed)
        return [h('p', {}, made.file ? 'Read from the picture, with the key:' : 'Read with the key:'), text(print, (await send.secret.open(bytes, { privateKey })).text)]
    })
    return { box, draw }
}
/** After a file was locked for a test agent. The locked bytes that were sent are opened here, so that it counts as no download. */
export const demoFile = (send, print, { payload, keyPart }) => demo(send, print, lockedFile(payload.length, payload), 'file', async privateKey => {
    const got = await send.openFile(payload, await send.secret.openKey(send.link.parseKeyPart(keyPart).sealedKey, { privateKey }))
    return agentFile(got.filename, got.bytes, await preview(print, got))
})
/** What the agent has of a file: its name, its size, and a button to save it. */
export const agentFile = (name, bytes, look, again) => [h('p', { id: 'agent-file', tabindex: '-1' }, h('strong', { class: 'mono' }, name || 'A file with no name'), ` ${bytesLabel(bytes.length)}`), look, row(button(again ? 'Save again' : 'Save it', () => saveAs(bytes, name || 'file.bin'), 'secondary', { id: 'save-agent-file' }))].filter(Boolean)
/** A look into the person's own file: a short text, or a picture. Nothing for every other kind. */
async function preview(print, { filename = '', bytes }) {
    if (/\.(png|jpe?g|webp|gif)$/i.test(filename)) try {
        const image = await createImageBitmap(new Blob([bytes])), scale = Math.min(1, 480 / Math.max(image.width, image.height)), look = h('canvas', { class: 'agent-picture', role: 'img', 'aria-label': `The picture that ${testAgent(print)} has`, width: Math.ceil(image.width * scale), height: Math.ceil(image.height * scale) })
        look.getContext('2d').drawImage(image, 0, 0, look.width, look.height); image.close(); return look
    } catch { return null }
    if (bytes.length <= 1500) try { const words = new TextDecoder('utf-8', { fatal: true }).decode(bytes); return words.trim() && !/[\0-\x08\x0e-\x1f]/.test(words) && text(print, words) } catch { /* not a text */ }
    return null
}

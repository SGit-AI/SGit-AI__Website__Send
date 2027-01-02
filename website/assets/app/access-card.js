/* access-card.js: /keys/access-card/, where somebody puts an access key in a picture for a person or a group (issue 343). The picture is always locked: for one person, or it is
 * one of two pictures (pair.mjs), the data with the name and the key alone. No words any more (Issues__Send #522 step 5); what was made with words still opens. The key goes to its own server once, in a header, to ask if it works, and nowhere else. It is not kept, and the box is empty after the picture is made.
 * access-take.js is the other side. */
import { loadApi, settings, canBeKey, keyWorks } from './api.js'
import { $, $$, h, button, copyButton, row, status, saveAs } from './ui.js'
import { whoCanOpen, whoLine } from './who.js'
import { tail } from './access-take.js'
import { makePicture, handOut, otherDrawings } from './paper.js'
import { untilLine } from '../secret/carry.mjs'
import { makePair } from '../secret/live.mjs'
import { TEMPLATE, FILE, pack, toCard } from '../secret/access-card.mjs'
import { ACCESS_DRAWING } from '../secret/drawn/index.mjs'

const send = await loadApi(), cfg = settings(send), who = whoCanOpen({ send, onChange: () => {} }), PAGE = 'https://send.sgit.ai/send/'
const el = { form: $('#card-form'), key: $('#access-key'), keySays: $('#key-says'), show: $('#key-show'), name: $('#card-name'), nameSays: $('#name-says'), line: $('#card-line'), go: $('#card-make'), prog: $('#progress'), result: $('#result') }
$('#card-server').textContent = new URL(cfg.endpoint).host
who.start('person'); el.go.disabled = false

const say = (field, out, text = '', kind = '') => { out.textContent = text; out.className = 'field-says ' + kind; if (kind === 'error') { field.setAttribute('aria-invalid', 'true'); field.focus() } else field.removeAttribute('aria-invalid') }
const see = on => { el.key.type = on ? 'text' : 'password'; el.show.textContent = on ? 'Hide the key' : 'Show the key' }
el.show.addEventListener('click', () => see(el.key.type === 'password'))
el.key.addEventListener('input', () => say(el.key, el.keySays, el.key.value.trim() && el.key.value.trim() === cfg.token ? 'This is the key that this browser uses itself. With a key for each person you can end one alone.' : ''))
el.name.addEventListener('input', () => say(el.name, el.nameSays))
const empty = () => { el.key.value = ''; see(false); say(el.key, el.keySays); who.clear() }
addEventListener('pagehide', () => { empty(); el.result.replaceChildren(); el.result.classList.add('hidden') })

/** What can be read on the picture, and what is wrong with it: [field, its place for words, the sentence], or null. */
function wrongWords({ key, name, line }) {
    const seen = `${name} ${line}`.toLowerCase(), has = x => !!x && seen.includes(x.toLowerCase())
    if (!canBeKey(key) || key.length > 200) return [el.key, el.keySays, key ? 'This access key has a letter, a space or a sign that cannot be right. A key has only letters from a to z, large or small, digits, - and _. Copy the whole key again.' : 'Paste the access key first.']
    if (!name) return [el.name, el.nameSays, 'Write who it is for. It can be a group.']
    if (has(key)) return [el.name, el.nameSays, 'The access key itself stands in the name or in your line, and everybody could read it there. Take it out.']
    return null
}
el.form.addEventListener('submit', async e => {
    e.preventDefault()
    if (el.go.disabled) return
    status(el.prog, '')
    const tidy = field => field.value.trim().replace(/\s+/g, ' '), what = { key: el.key.value.trim(), name: tidy(el.name).replace(/\.$/, ''), line: tidy(el.line) }, first = wrongWords(what)
    if (first) return say(...first, 'error')
    el.go.disabled = true
    try {
        const how = await who.read()
        if (how.opens !== 'person' && how.opens !== 'pair') return status(el.prog, 'Choose who can open it.', 'error')          // no words, and never one picture for whoever has it (#522 step 5, security)
        status(el.prog, 'Asking the server if this key works…')
        const works = await keyWorks(new send.SendTransfers({ endpoint: cfg.endpoint, accessToken: what.key })).catch(() => null)          // null: no answer, and the key can still be right
        status(el.prog, works === false ? '' : 'Making the picture, in this browser…')
        if (works === false) return say(el.key, el.keySays, `${new URL(cfg.endpoint).host} does not accept this access key. Copy the whole key again. If it is right, it can have ended. Nothing was made.`, 'error')
        await (how.opens === 'pair' ? makePairCard : makeCard)({ ...what, how, works })
        empty(); status(el.prog, '')
    } catch (err) {
        if (!err.shown) status(el.prog, err.code === 'EPICTURE' ? `${err.message} Try another browser.` : 'The picture could not be made in this browser. Try another one.', 'error')
    } finally { el.go.disabled = false }
})

async function makeCard({ key, name, line, how, works }) {
    const sealed = await send.secret.seal({ text: pack({ server: cfg.endpoint, key }), template: TEMPLATE, endsAt: new Date(Date.now() + Number($('#card-days').value) * 86400e3), opens: 'person', to: how.to.publicKey }), { endsAt } = send.secret.inspect(sealed)          // the end that is in it, rounded up
    const card = { which: 'drawAccess', bytes: toCard(sealed), opens: how.opens, name, line, until: untilLine(endsAt), filename: FILE }, made = await makePicture(card)
    made.canvas.id = 'access-picture'
    const says = h('p', { class: 'progress', role: 'status', id: 'picture-says' }), heading = h('h2', { tabindex: '-1' }, 'The picture is ready. Now send it')
    const ways = handOut(made, says, { share: 'share-picture', copy: 'copy-picture', save: 'save-picture' }), locked = whoLine(how, 'picture'), message = h('textarea', { id: 'message', rows: '5', readonly: true })
    message.value = `This picture is an access key, so that you can send files with SGit Send. Save it, then choose it here: ${PAGE}\nUse the browser that has your own key.`
    el.result.replaceChildren(heading, locked,
        h('div', { class: 'two hand-out' },
            h('div', { class: 'as-picture' }, made.canvas, otherDrawings(made, card, says, ways[0], [ACCESS_DRAWING])),
            h('div', {}, ways.filter(Boolean), says,
                works ? h('p', {}, 'The server accepts this key. It ends in ', h('strong', { class: 'mono' }, tail(key)), '.') : h('p', { class: 'sg-warn' }, 'We could not ask the server if this key works.'),
                h('label', { for: 'message' }, 'A message to go with it'), message, row(copyButton(message.value, 'Copy the message', 'secondary', { id: 'copy-message' })),
                h('p', { class: 'muted' }, `Our pages open the picture until ${endsAt.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}. After that the access key itself still works, until you end it on the server.`))),
        row(button('Make another one', () => { el.result.classList.add('hidden'); el.result.replaceChildren(); el.name.value = el.line.value = ''; who.start('person'); el.key.focus() }, 'secondary', { id: 'again' })))
    el.result.classList.remove('hidden'); heading.focus()
}

/** Two pictures (#522 step 5): the data half is the card with the name and the line; the key half has only "the key, pair …". Neither holds the access key as text, and nothing
 *  on this page keeps both. The access key is sealed as the open kind with the template "access-key-" and the mark, and pair.mjs takes its key out (split). */
async function makePairCard({ key, name, line, works }) {
    const days = Number($('#card-days').value), made = await makePair({ text: pack({ server: cfg.endpoint, key }), template: { id: TEMPLATE }, days, kind: { id: 'drawn', shape: 'drawn' }, artwork: {} }, () => true, 'access.', ['key'])
    const until = untilLine(new Date(Date.now() + days * 86400e3)), card = { which: 'drawAccess', bytes: made.data, opens: 'pair', name, line, until, filename: `send-access-data-${made.mark}.png` }, data = await makePicture(card)
    data.canvas.id = 'access-picture'
    const says = h('p', { class: 'progress', role: 'status', id: 'picture-says' }), heading = h('h2', { tabindex: '-1' }, 'The two pictures are ready. Send them by two different ways'), ways = handOut(data, says, { share: 'share-picture', copy: 'copy-picture', save: 'save-picture' })
    const shown = await createImageBitmap(made.key.file), keyPicture = h('canvas', { id: 'access-key-picture', width: shown.width, height: shown.height, role: 'img', 'aria-label': made.key.alt ?? '' }); keyPicture.getContext('2d').drawImage(shown, 0, 0)          // drawn, as the other one is: the policy of this page shows no blob:
    const message = h('textarea', { id: 'message', rows: '5', readonly: true })
    message.value = `These two pictures are an access key, so that you can send files with SGit Send. Save both, then give both here: https://send.sgit.ai/open/\nThe second one comes another way.`
    el.result.replaceChildren(heading,
        h('div', { class: 'two hand-out' },
            h('div', { class: 'as-picture' }, h('p', {}, h('b', {}, '1. In one chat:'), ' the picture with the name.'), data.canvas, ways.filter(Boolean), says),
            h('div', {}, h('p', {}, h('b', {}, '2. In another chat, or by e-mail:'), ` the key picture, pair ${made.mark}.`), h('div', { class: 'as-picture' }, keyPicture),
                row(button('Save the key picture', () => saveAs(made.key.file, made.key.file.name, 'image/png'), 'secondary', { id: 'save-key-picture' })),
                h('p', {}, 'Whoever has both can send with this key. Never send the two in the same chat.'),
                works ? h('p', {}, 'The server accepts this key. It ends in ', h('strong', { class: 'mono' }, tail(key)), '.') : h('p', { class: 'sg-warn' }, 'We could not ask the server if this key works.'),
                h('label', { for: 'message' }, 'A message to go with the first one'), message, row(copyButton(message.value, 'Copy the message', 'secondary', { id: 'copy-message' })),
                h('p', { class: 'muted' }, `${until.replace(/^Our page opens it/, 'Our page opens them').replace(/\.$/, '')}. After that the access key itself still works, until you end it on the server.`))),
        row(button('Make another one', () => { el.result.classList.add('hidden'); el.result.replaceChildren(); el.name.value = el.line.value = ''; who.start('person'); el.key.focus() }, 'secondary', { id: 'again' })))
    el.result.classList.remove('hidden'); heading.focus()
}

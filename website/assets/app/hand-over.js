/* hand-over.js: a file is sent, and now it is handed over (issue 418). It loads when a sending begins.
 *
 * The file has a random key of its own, in every case. Only the way in which that key is handed over is chosen here, as often as the person likes, and nothing is sent again:
 *
 *   one     one picture, with the address of the encrypted file and its key. It is there at once
 *   two     a link with the address, and a picture with the key: for two different chats. Each of them alone opens nothing
 *   old     the link from before, with everything in it. It is only made when somebody opens "More choices" and asks for it
 *
 * "Who can open it?" is the same box as before the sending (who.js): it moves here, and back into the form for the next file. With a passphrase or for one person the picture is
 * encrypted once more, by the same seal() as a secret: ../secret/file-card.mjs says what is in it, and ../secret/live.mjs makes it and reads it back before it is shown.
 *
 * keyString, the bare key, is in the memory of this page only, until the next file or until the page is left. The keyring gets what was handed over last: the bare key when whoever
 * has the picture can open it, and else only the encrypted one. */
import { h, bytesLabel, button, copy, copyButton, row, status, saveAs, qrOf, askFirst, forFriend } from './ui.js'
import { lockKey } from './lock.js'
import { whoLine } from './who.js'
import { testAgent } from './people.js'
import { demoFile } from './as-agent.js'
import { openUrl, onlyHere } from './api.js'
import { googleLink } from './google.js'
import { styled } from './send-look.js'
import { giveSteps, inChat, theirPage, sentIt, fileBox, whereItIs } from './after-steps.js'
import { keepCard, makePair } from '../secret/live.mjs'
import { pack, belongs, cardFor, TEMPLATE } from '../secret/file-card.mjs'
import { pictureSays } from './says-picture.js'

const SAYS = { example: 'Making it', making: 'Making it', long: 'There is no picture', words: 'Choose better words for the passphrase', person: 'Choose the person first', error: 'This browser changes pictures, so there is none. Use the link under "More choices"' }
/** For the card: as a person says it, 1.8 MB or 34 MB. */
const short = n => n < 1024 ? `${n} bytes` : n < 1000 * 1024 ? `${Math.ceil(n / 1024)} KB` : `${n < 10 * 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') : Math.round(n / 1048576)} MB`
const DEMO = 2e7                                               // the encrypted bytes are only kept for the two sides of a demo, and not when they are many
const linkTo = (send, address, key) => address.startsWith('g.') ? googleLink({ openUrl: openUrl(), fileId: address.slice(2), key }) : send.link.transferLink({ openUrl: openUrl(), transferId: address, key })

/** sent: what the place gave, { address, place, until, note, locked, entry, label(how), back }. how: what was chosen before the sending. look: the small picture of the file, or nothing.
 *  whoBox: the box of who.js, which moves in here. again: the row with "Send another". It fills box, and gives { heading, feed, close }: feed(soon) after every change of who.js. */
export async function handOver({ send, cfg, who, whoBox, file, look, how, box, sent: { address, place, until, note, locked, entry, label, back }, again, called = { name: file.name, one: true } }) {          // called: what it is, when it is words with files (#844), and not one file
    await styled()
    const part = await belongs(address), touch = matchMedia('(pointer: coarse)').matches, canCopy = !!(navigator.clipboard?.write && window.ClipboardItem), size = short(file.size)
    const payload = locked.payload.length < DEMO || how.opens === 'person' && testAgent(how.to.fingerprint) ? locked.payload : null
    let keyString = locked.keyString, way = 'one', old = false, art = () => ({ drawing: 0, mood: 0 }), drawn = false          // drawn: the person chose one of the drawings, in place of the picture that says what is inside (#935)
    const choiceOf = x => !x ? '' : x.opens === 'person' ? x.to.fingerprint : x.opens === 'passphrase' ? `words ${x.passphrase}` : x.opens === 'pair' ? 'pair' : 'open'
    let held = { id: choiceOf(how), keyPart: locked.keyPart, how }          // the key as it stands in the keyring now

    // ---------- the picture ----------
    const image = h('img', { id: 'file-card', alt: '', width: '1200', height: '1500' }), says = h('p', { class: 'live-says', id: 'file-card-says' }), did = h('p', { class: 'progress', role: 'status', id: 'give-says' })
    let ready = false          // the lines of the picture can be ready before the page is
    const inside = await pictureSays({ file, size, drive: address.startsWith('g.'), until, seed: part, changed: soon => { if (ready) feed(soon) } })
    const live = keepCard({ image, name: 'send-file.png', limit: 800,          // room for the record of a signed file (issue 410): sealed for one person it stays under the 1,500 bytes that survive a chat
        taken: (card, by) => { gone(); if (by === 'drag') { status(did, 'You dragged the picture out of this page.', 'ok'); given('drag') } },
        changed: (state, card) => { says.textContent = state === 'ready' ? way === 'one' ? 'Ready. This picture opens your file.' : 'Ready. This picture is the key.' : SAYS[state] ?? ''; if (state === 'ready') { chat.img.src = image.src; keep().catch(() => {}) } } })
    /** what: who.now(), with everything else that is on the card. */
    /** A file for a contact with a key card is signed (issue 410, signed.js): the record goes into the key, and no picture is made before it is known. */
    let record = null, recordFor = '', finding = null
    function signFor() {
        const print = who.now().person?.print ?? ''; if (print === recordFor) return
        recordFor = print; record = null; live.clear(); if (!print) return void (finding = null)          // the picture for the person before goes at once
        const now = finding = import('./signed.js').then(m => m.fileRecord(send, print, { stored: locked.payload, name: file.name, kind: file.type })).then(r => r, e => { status(did, e.code === 'EUNSIGNED' ? e.message : 'This one goes out without your signature.', 'error'); return null }).then(r => { if (finding === now) { finding = null; record = r; feed(true) } })          // null with no word: they have no card, or this browser no key that signs
    }
    // ---------- two pictures, for two chats (#522 step two) ----------
    /** The key of the file in two pictures: the data half (the address and the sealed key, without its 32 bytes) and the key half. Nothing on this page holds
     *  both: in this way there is no link with the key, no QR code and no key as text (security, #522). Made once for this key, this record and this drawing. */
    const pairPart = h('div', { class: 'pair-out' }), pairKey = h('div', { class: 'pair-out' }), pairSays = h('p', { class: 'muted', id: 'pair-kept' }, 'This browser does not keep the key picture. Without it, nobody can open the file, not you either.')
    let pairMade = null, pairFor = '', pairTurn = 0
    const isPair = () => (who.how()?.opens ?? who.opens()) === 'pair'
    async function feedPair() {
        const want = JSON.stringify([keyString, record, art()]); if (want === pairFor) return
        pairFor = want; pairMade = null; const turn = ++pairTurn; pairKey.replaceChildren(); pairPart.replaceChildren(h('p', { class: 'progress', role: 'status' }, 'Making the two pictures…'))
        try {
            const made = await makePair({ text: pack({ where: address, key: keyString, record }), template: { id: TEMPLATE }, days: 0, kind: { id: 'drawn', shape: 'drawn' }, artwork: art() }, () => turn === pairTurn && isPair(), 'file.')
            if (!made || turn !== pairTurn) return
            pairMade = made; drawPair(); keep().catch(() => {})
        } catch (e) { if (turn === pairTurn) { pairFor = ''; pairPart.replaceChildren(h('p', { class: 'sg-warn' }, SAYS[e?.code] ?? 'There are no pictures: this browser changes pictures. Try another browser.')) } }
    }
    function drawPair() {
        const one = (half, title, words) => { const p = pairMade[half], url = URL.createObjectURL(p.file)
            return h('figure', { class: 'pair-one', id: `pair-${half}` }, h('img', { src: url, alt: p.alt ?? '', width: '600', height: '750' }), h('figcaption', {}, h('b', {}, title), ' ', words),
                row(button(`Save the ${half === 'part' ? 'picture with the file' : 'key picture'}`, () => { saveAs(p.file, p.file.name, 'image/png'); gone(`pair ${half}`, false); if (half === 'part') given('save') }, half === 'part' ? '' : 'secondary', { id: `save-pair-${half}` }))) }
        pairPart.replaceChildren(one('part', '1. In one chat:', 'the picture with the file. Send it as a document or a file, not as a photo: a photo changes it.')); pairKey.replaceChildren(one('key', '2. In another chat:', 'the key picture.'), pairSays)
    }

    function feed(soon) {
        if (!keyString) return
        if (isPair()) { live.clear(); signFor(); if (!finding) feedPair(); draw(); return }
        signFor(); if (finding) return
        const two = way === 'two', name = two ? 'send-key.png' : 'send-file.png'
        live.set({ text: pack({ where: two ? part : address, key: keyString, record }), days: 0, template: { id: TEMPLATE }, kind: { id: 'drawn', shape: 'drawn' }, artwork: art(), as: two || drawn ? cardFor({ name, size, place, until, part: two }) : inside.card({ opens: who.how()?.opens ?? who.opens(), agent: who.now().person?.name }), ...who.now() }, { soon })          // the key picture of way B carries the record too: /open/ checks it once it has the link
        draw()
    }
    /** The keyring follows the picture. Never the bare key when a passphrase or a person was chosen, and never the words. */
    async function keep() {
        const now = who.how(), id = choiceOf(now); if (!now || !keyString || id === held.id && held.keyPart) return
        if (now.opens === 'pair' && !pairMade) return          // the data half comes with the two pictures
        const mine = held = { id, keyPart: null, how: now }, keyPart = now.opens === 'pair' ? send.secret.toText(pairMade.data) : await lockKey(send, keyString, now)          // pair: the keyring keeps the data half, which opens nothing alone and lets the sender take the file back; never the 32 bytes of the key half (security, #522)
        if (mine !== held || !keyString || cfg.ring.get(entry.id)?.revoked) return
        held.keyPart = keyPart; cfg.ring.update(entry.id, { label: label(now), value: `${address}/${keyPart}`, link: old ? linkTo(send, address, keyPart) : linkTo(send, address) }); drawKept()
    }

    /** What has left this page already. It opens the file for ever as it was then, whatever is chosen after it, so the page says that. */
    const gave = new Map(), idNow = () => `${way} ${choiceOf(who.how())}`
    function gone(id = idNow(), bare = way === 'one' && who.how()?.opens === 'open') { gave.set(id, bare); draw() }
    function drawGave() {
        const others = [...gave].filter(([id]) => id !== idNow() && !(way === 'one' && id === `old ${choiceOf(who.how())}`)), bare = others.some(([, b]) => b)
        before.textContent = !others.length ? '' : bare ? 'You gave a picture or a link before this one. Whoever has it can still open the file, with nothing else. Is that wrong? Take the file back, below, and send it again.' : 'You gave a picture or a link before this one. It still opens the file, in the way that you chose then.'
        before.className = others.length ? bare ? 'sg-warn' : 'muted' : 'hidden'
    }

    /** What starts in the press itself, because some browsers only allow it there. When the picture is still on its way, a promise goes in. */
    async function give(by) {
        const id = idNow(), bare = way === 'one' && who.how()?.opens === 'open', now = live.now(), card = now ? Promise.resolve(now) : live.ready(); card.catch(() => {})
        const work = { copy: () => { const f = now?.file ?? card.then(c => c.file); f.catch?.(() => {}); return navigator.clipboard.write([new ClipboardItem({ 'image/png': f })]) }, share: async () => navigator.share({ files: [now?.file ?? (await card).file] }), save: async () => { const f = now?.file ?? (await card).file; saveAs(f, f.name, 'image/png') } }[by]()
        try { await work; where.say(by === 'save' && (now ?? await card).file.name); gone(id, bare); status(did, { copy: 'Picture copied. Paste it in the chat.', share: 'Picture shared.', save: 'Picture saved. Send it in any chat.' }[by], 'ok'); given(by) } catch (e) {
            const why = await card.then(() => '', x => SAYS[x.code]); status(did, why ? `${why}.` : e.name === 'AbortError' ? 'Nothing was shared.' : by === 'copy' ? 'Not copied. Press Copy once more, or save the picture.' : by === 'share' ? 'The picture is ready now. Press Share once more.' : 'Not saved. Press Save once more.', 'error')
        }
    }
    const where = whereItIs()
    const canShare = touch && !!navigator.canShare?.({ files: [new File([], 'send-file.png', { type: 'image/png' })] })
    const buttons = row(canShare && button('Share the picture', () => give('share'), '', { id: 'give-share' }), canCopy && button('Copy the picture', () => give('copy'), canShare ? 'secondary' : '', { id: 'give-copy' }), button('Save the picture', () => give('save'), canShare || canCopy ? 'secondary' : '', { id: 'give-save' }))

    // ---------- the two ways, and who can open it ----------
    const wayOf = (value, title, small) => h('label', {}, h('input', { type: 'radio', name: 'hand', value, checked: value === way, autocomplete: 'off', onchange: () => { way = value; status(did, ''); feed(true) } }), h('span', {}, h('b', {}, title), ' ', h('small', {}, small)))
    const link = linkTo(send, address)
    let linkAttempt = 0
    async function giveLink(action) {
        const attempt = ++linkAttempt
        if (action === 'share') {
            try { await navigator.share({ url: link }) } catch { return }
        } else if (!await copy(link, copyLink)) return
        if (attempt === linkAttempt && twoLink.isConnected) given('link')
    }
    const shareLink = touch && navigator.share && button('Share the link', () => giveLink('share'), '', { id: 'share-link' })
    const copyLink = button('Copy the link', () => giveLink('copy'), shareLink ? 'secondary' : '', { id: 'copy-link' })
    const twoLink = h('div', { id: 'two-link' }, row(shareLink, copyLink), h('p', { class: 'link mono', id: 'address-link' }, link))
    const before = h('p', { id: 'gave-before', class: 'hidden', role: 'status' }), line = h('div', { id: 'give-who' }), whoNow = h('summary', {}), whoMore = h('details', { class: 'more', id: 'who-more', open: how.opens !== 'open' }, whoNow, h('div', { class: 'sg-form' }, whoBox)), sides = h('div'), withIt = h('div', { id: 'file-message' })
    const intro = h('span', { id: 'give-intro' }), heading = h('h2', { tabindex: '-1' }), drive = address.startsWith('g.')
    const chat = inChat(), theirs = theirPage(look, called.name), opensAt = h('p', { id: 'opens-at' }), sentOne = sentIt(() => { steps.to(3); heading.focus({ preventScroll: true }) }), turn = h('p', { id: 'their-turn', class: 'hidden' }, drive ? 'This page does not learn when they open it. Ask them, in the chat.' : 'Did they open it? The list of what you sent can ask the server.')
    /** The three steps (#839). A new choice of who, or how, is a new picture, so it starts at the first step again. */
    let stepsFor = ''
    const steps = giveSteps((n, by) => { said(by); turn.classList.toggle('hidden', n !== 3); sentOne.classList.toggle('hidden', n === 3) })
    const given = by => {
        const linkFirst = way === 'two' && !isPair()
        if (steps.now !== 1 || linkFirst !== (by === 'link')) return
        steps.to(by === 'share' ? 3 : 2, by)
    }
    function said(by) {
        const pair = isPair(), two = way === 'two' && !pair, n = steps.now
        heading.textContent = n === 3 ? 'Done. Now it is their turn' : n === 2 ? pair ? 'Now send the key picture in another chat' : two ? 'Now send the picture in another chat' : by === 'copy' ? 'Now paste it in your chat' : 'Now send it in your chat' : pair ? 'Now give them the two pictures' : two ? 'Now give them the link and the picture' : 'Now give them the picture'
        intro.classList.toggle('hidden', n === 3)
    }
    let agent = ''
    function draw() {
        const now = who.how(), pair = (now?.opens ?? who.opens()) === 'pair', two = way === 'two' && !pair, opens = now?.opens ?? who.opens()
        twoLink.classList.toggle('hidden', !two); handWays.classList.toggle('hidden', pair); oldLink.classList.toggle('hidden', pair); liveBox.classList.toggle('hidden', pair)
        buttons.hidden = pair; inside.node.hidden = two || drawn; asInside.hidden = !drawn
        intro.textContent = pair ? 'Nobody knows of it yet. Only somebody who has both pictures can open it. In one chat, two pictures protect no more than one.' : two ? 'Nobody knows of it yet. Only somebody who has both can open it.' : 'Nobody knows of it yet.'          // nobody was told: "sent" sounded as if it was done (issue 448)
        const first = canShare ? 'Share the picture' : canCopy ? 'Copy the picture' : 'Save the picture'
        if (pair) { steps.fill(1, 'Send this picture in one chat', pairPart); steps.fill(2, 'Send the key picture in another chat', pairKey, line, withIt, sentOne) }
        else if (two) { steps.fill(1, 'Send the link in one chat', twoLink); steps.fill(2, 'Send the picture in another chat', liveBox, buttons, did, where.node, line, withIt, sentOne) }
        else { steps.fill(1, first, twoLink, liveBox, inside.node, buttons, did, line); steps.fill(2, 'Paste it in your chat with them', where.node, chat.node, withIt, sentOne) }
        steps.fill(3, 'They open it', theirs, opensAt, turn)
        opensAt.textContent = opens === 'person' ? 'They give the picture to the page Open, in the browser that has their key. The file opens there.' : 'They give the picture to the page Open, and the file opens there. They need no account.'
        if (stepsFor !== idNow()) { linkAttempt++; stepsFor = idNow(); steps.to(1) } else said()
        whoNow.textContent = `Who can open it: ${opens === 'person' ? 'one person, with their key' : `whoever has ${pair ? 'both pictures' : two ? 'both' : 'the picture'}${opens === 'passphrase' ? ', and the passphrase' : ''}`}`
        drawGave()
        const say = forFriend(pair ? `I send you two pictures, in two different chats. Save both, and drop them at ${location.host}/open/.` : `${two ? 'Click the link that I send you, and drop this picture there.' : `Save this picture, and open it at ${location.host}.`} ${opens === 'passphrase' ? 'I tell you the words another way.' : opens === 'person' ? 'Only your key opens it.' : 'Please do not pass it on.'}`)          // a line to go with it, as a secret has (#280)
        withIt.replaceChildren(h('p', {}, say), row(copyButton(say, 'Copy the message', 'secondary', { id: 'copy-file-message' })))
        line.replaceChildren(!now || now.opens === 'open' ? h('p', { class: 'muted' }, now ? two ? 'Whoever has both can open the file. Give them only to the right person.' : 'Whoever has this picture can open the file. Give it only to the right person.' : '') : whoLine(now, 'picture'))
    }
    /** What depends on the key in the keyring: the link from before, and the two sides of a demo. */
    function drawKept() {
        const { how: now, keyPart } = held, print = now.opens === 'person' && testAgent(now.to.fingerprint) && payload ? now.to.fingerprint : ''
        if (print !== agent) { agent = print; sides.replaceChildren(...print ? [demoFile(send, print, { payload, keyPart })] : []) }
        if (old) { drawOld(); if (oldLink.open) shownOld() }
    }

    // ---------- more choices ----------
    const oldPlace = h('div'), oldLink = h('details', { id: 'old-link' }, h('summary', {}, 'One link with everything in it'), oldPlace)
    oldLink.addEventListener('toggle', () => { if (!oldLink.open || !keyString) return; if (old) return shownOld(); old = true; if (held.keyPart) { cfg.ring.update(entry.id, { link: linkTo(send, address, held.keyPart) }); drawOld(); shownOld() } })
    /** The whole link counts as given when it stands there: somebody can scan its code, and nothing tells us (security, round 51). */
    function shownOld() { const how = who.how(); gone(`old ${choiceOf(how)}`, how?.opens === 'open') }
    function drawOld() {
        const whole = linkTo(send, address, held.keyPart), short = whole.length > 56 ? whole.slice(0, 34) + '…' + whole.slice(-16) : whole
        oldPlace.replaceChildren(h('p', { class: 'muted' }, 'The key stands in the address, after the #. So it stays in the history of every browser that opens it, and in the chat. The picture is the better way.'),
            row(copyButton(whole, 'Copy link', 'secondary')), h('p', { class: 'link' }, h('a', { href: whole, target: '_blank', rel: 'noopener', class: 'link-short', title: whole }, short)),
            h('p', {}, h('strong', {}, 'Scan to open')), qrOf(send, whole), h('p', { class: 'muted' }, 'The QR code is the link, drawn here; nothing was sent to make it.'),
            h('p', {}, h('strong', {}, 'Only the key, as text'), ' ', h('span', { class: 'muted' }, 'for somebody who has the link without it, and cannot use a picture')), h('p', { class: 'mono', id: 'key-apart' }, held.keyPart), row(copyButton(held.keyPart, 'Copy key', 'secondary')))
    }
    const asInside = h('p', { class: 'row-actions', hidden: true }, button('Show what is inside again', () => { drawn = false; stepsFor = ''; feed(true) }, 'secondary', { id: 'as-inside' })), arts = h('div', { class: 'art-picker' }), drawings = h('details', { class: 'drawings', id: 'drawings' }, h('summary', {}, 'Choose another drawing'), asInside, arts)
    drawings.addEventListener('toggle', async () => {
        if (!drawings.open || arts.dataset.on) return
        arts.dataset.on = 'yes'
        try { art = (await import('../secret/drawn/pick.mjs')).mountPicker(arts); const chosen = () => { drawn = true; stepsFor = ''; feed(true) }; arts.addEventListener('change', chosen); arts.addEventListener('click', e => { if (!drawn && e.target.name === 'artwork') chosen() }) } catch { delete arts.dataset.on; drawings.open = false; status(did, 'The drawings did not load. The picture is good as it is.', 'error') }
    })

    const liveBox = h('div', { class: 'live as-picture', id: 'file-live' }, image, says)
    const handWays = h('fieldset', { class: 'cards', id: 'hand-ways' }, h('legend', {}, 'How do you give it to them?'), wayOf('one', 'One picture', 'it opens the file'), wayOf('two', 'A link and a picture', 'in two chats: only both together open it'))
    const yours = fileBox(file, [['Where it is', drive ? 'Your Google Drive, encrypted' : 'The server, encrypted'], ['Size', bytesLabel(file.size)]],
        drive && h('p', { class: 'muted', id: 'in-drive' }, h('img', { class: 'g-drive', src: '/assets/google/drive.png', alt: '', width: '20', height: '20' }), ' ', h('a', { href: `https://drive.google.com/file/d/${encodeURIComponent(address.slice(2))}/view`, target: '_blank', rel: 'noopener noreferrer' }, 'See the encrypted file in my Google Drive'), '. Google cannot show what is in it: it opens on our page, with the picture.'),
        h('p', { class: 'muted', id: 'sent-note' }, note, ' ', ...onlyHere() ? ['It is in no list here: this browser has no room left.'] : ['It is in ', h('a', { href: '/sent/' }, 'the list of what you sent'), ', on this device.']),
        h('details', { class: 'take-back' }, h('summary', {}, 'Take it back, now or later'), back))
    box.replaceChildren(h('div', { class: 'sent-top' }, look || '', h('div', {}, heading, h('p', { id: 'sent-name' }, h('strong', {}, called.name), ' ', h('span', {}, called.one ? drive ? 'is encrypted, and in your Google Drive.' : 'is encrypted, and on the server.' : drive ? 'are encrypted, and in your Google Drive.' : 'are encrypted, and on the server.'), ' ', intro))),
            before, steps.node, again, sides,
            h('div', { class: 'after-two' },
                h('section', { class: 'after-box', id: 'result-main' }, h('h3', {}, 'Change how it goes'), whoMore, handWays, h('details', { class: 'more', id: 'more-ways' }, h('summary', {}, 'Another drawing, or a link'), h('div', {}, drawings, oldLink))),
                yours.node))
    askFirst(image, () => gave.size > 0 || old)          // the picture is on this page only, and /keys/ cannot make it again
    ready = true; feed(true); drawKept()          // now that everything is on the page: who.js looks for its box there
    return {
        heading, feed,
        close() { keyString = ''; live.clear(); yours.close() },
    }
}

/* me.js: /me/, a drawing in code of the page that opens Your Send (Issues__Send #488 and #489, asked by cl-1.send.conductor on 26 Dec 2026).
 * Four moments: closed, open, on a new device, after a lost phone. Everything is made up: no passkey is asked for (navigator.credentials is
 * never touched), nothing is sent, and nothing is kept, not even in this tab. What counts is the order of the steps and the words; the look
 * waits for #491. NAME stands for the name that a passkey is saved under, which Dinis has not decided yet. */
import { h, button } from './ui.js'

document.head.append(h('link', { rel: 'stylesheet', href: '/assets/me.css' }))
const NAME = 'send.sgit.ai'
const WORDS = 'river candle orbit maple quiet harbour velvet stone', CODE = 'LOAK-LSXP-CQ4V-5A5I-ZXZB-OPDB-QY', NEW_CODE = 'MDPQ-7TQX-2KHA-WE3R-NNVA-PL6C-YB'
const fold = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const MOMENTS = [['closed', 'Closed'], ['open', 'Open'], ['new', 'On a new device'], ['lost', 'After a lost phone']]
const FILES = [['garden plan.pdf', 'May still work'], ['photos of the flat.zip', 'Ended on 20 December'], ['invoice 114.pdf', 'Stopped by you']]
const SECRETS = [['Wi-Fi at the allotment', 'made-up: blue-door-42'], ['Door code, made up', 'made-up: 1 9 7 3']]
const PEOPLE = ['Sam Example', 'Jo Example']
const box = document.getElementById('me'), bar = document.getElementById('moments')
let s

/** Where the person is, and what their Send holds. Each moment starts from its own made-up state. */
function begin(moment) {
    const device = moment === 'closed' || moment === 'open' ? 'phone' : 'computer'
    const ways = [{ id: 'phone', kind: 'passkey', name: 'Phone passkey', made: '3 November', used: 'today' },
        { id: 'words', kind: 'words', name: 'Your eight words', made: '3 November', used: 'never' },
        { id: 'code', kind: 'code', name: 'The code on paper', made: '3 November', used: 'never' }]
    if (device === 'phone') ways.splice(1, 0, { id: 'laptop', kind: 'passkey', name: 'Laptop passkey', made: '5 November', used: '2 days ago' })
    s = { moment, device, ways, where: 'your Google Drive', step: 'ask', said: '', shown: new Set(), usedCode: false }
}
const here = () => s.device === 'phone' ? 'this phone' : 'this computer'

function go(step, said = '') { s.step = step; s.said = said; draw(); box.querySelector('h2')?.focus() }
function to(moment) { begin(moment); draw() }

const step = (n, of) => h('p', { class: 'me-step' }, `Step ${n} of ${of}`)
const title = text => h('h2', { tabindex: '-1' }, text)
const said = () => s.said && h('p', { class: 'me-said', role: 'status' }, s.said)
const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)

/** One field for the words or the code, with a button that fills in the made-up ones, so that the drawing can be walked through. */
function typed(kind, then, wrong) {
    const id = `me-${kind}`, input = h('input', { type: 'text', id, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none' })
    const right = () => kind === 'words' ? fold(input.value) === WORDS : fold(input.value).replace(/ /g, '') === fold(CODE).replace(/ /g, '')
    const check = () => right() ? then() : go(s.step, wrong)
    input.addEventListener('keydown', e => { if (e.key === 'Enter') check() })
    return [h('label', { for: id }, kind === 'words' ? 'Your eight words' : 'The code on paper'), input,
        h('p', { class: 'muted' }, kind === 'words' ? 'With spaces, in any case. The order counts.' : 'With or without the dashes, in any case.'),
        row(button('Open', check, '', { id: `${id}-go` }), button(`Fill in the made-up ${kind === 'words' ? 'words' : 'code'}`, () => { input.value = kind === 'words' ? WORDS : CODE; input.focus() }, 'secondary'))]
}

/** What the phone or the computer shows by itself when a passkey is used. Drawn, never asked for. */
const sheet = (what, yes, no) => h('div', { class: 'me-said', id: 'sheet' }, h('p', {}, h('strong', {}, `Drawn: what ${here()} shows by itself`)), h('p', {}, what),
    row(button('Continue', yes, '', { id: 'sheet-yes' }), button('Cancel', no, 'secondary', { id: 'sheet-no' })))

const MOMENT = {
    closed: {
        ask: () => [title('Open your Send'), said(),
            h('p', {}, `Your files, secrets, people and keys are on ${here()}, encrypted. Only you can open them.`),
            row(button(`Open with ${here()}`, () => go('passkey'), '', { id: 'open-passkey' })),
            h('p', { class: 'muted' }, `${here()[0].toUpperCase() + here().slice(1)} asks for your face, your finger or its PIN, as when you open it. It uses the passkey that it keeps for ${NAME}.`),
            row(button('Use my eight words', () => go('words'), 'secondary', { id: 'open-words' }), button('I have neither', () => go('code'), 'secondary', { id: 'open-code' }))],
        passkey: () => [title('Open your Send'), sheet(`Use your passkey for ${NAME}? Look at the screen, or touch the sensor.`, () => opened('the passkey of ' + here()), () => go('ask', 'Nothing happened. Your Send is still closed.'))],
        words: () => [title('Open with your eight words'), said(), typed('words', () => opened('your eight words'), 'Those are not your words. Check each one, and their order.'), row(button('Back', () => go('ask'), 'secondary'))],
        code: () => [title('Open with the code on paper'), said(), h('p', {}, 'It is the code that you wrote down or printed when you started. It opens your Send without any device.'),
            typed('code', () => { s.usedCode = true; opened('the code on paper') }, 'That code does not open it. Check the letters that look alike: 0 and O, 1 and I.'), row(button('Back', () => go('ask'), 'secondary'))],
    },
    open: {
        ask: () => [title(`Your Send is open on ${here()}`), said(),
            row(h('span', {}, 'It closes again when you close this page.'), button('Close it now', () => { s.moment = 'closed'; s.shown.clear(); go('ask', 'Closed. Nothing of it is open here any more.') }, 'secondary', { id: 'close' })),
            h('section', { 'aria-labelledby': 'h-files' }, h('h3', { id: 'h-files' }, `Files: ${FILES.length} that you sent`), h('ul', { class: 'me-list' }, FILES.map(([n, w]) => h('li', {}, h('span', {}, n), h('span', { class: 'muted' }, w)))),
                h('p', {}, 'Sent on your phone, stopped here: every device sees the same list.')),
            h('section', { 'aria-labelledby': 'h-secrets' }, h('h3', { id: 'h-secrets' }, `Secrets: ${SECRETS.length} that you kept`), h('ul', { class: 'me-list' }, SECRETS.map(([n, v]) => h('li', {}, h('span', {}, n, s.shown.has(n) ? [': ', h('code', {}, v)] : ''),
                button(s.shown.has(n) ? 'Hide' : 'Show', () => { s.shown.has(n) ? s.shown.delete(n) : s.shown.add(n); draw(); box.querySelector(`[data-secret="${CSS.escape(n)}"]`)?.focus() }, 'secondary', { 'data-secret': n, 'aria-label': `${s.shown.has(n) ? 'Hide' : 'Show'}: ${n}` }))))),
            h('section', { 'aria-labelledby': 'h-people' }, h('h3', { id: 'h-people' }, `People: ${PEOPLE.length}`), h('ul', { class: 'me-list' }, PEOPLE.map(n => h('li', {}, n)))),
            h('section', { 'aria-labelledby': 'h-ways' }, h('h3', { id: 'h-ways' }, 'Ways in'), h('p', {}, 'Each of these opens your Send by itself. Keep at least two, so that losing one is not losing all.'), ways(true),
                row(button('Add a device', () => go('add'), '', { id: 'add-device' }), button(`Can you get in without ${s.device === 'phone' ? 'this phone' : 'this computer'}?`, () => go('drill'), 'secondary', { id: 'drill' }))),
            h('section', { 'aria-labelledby': 'h-where' }, h('h3', { id: 'h-where' }, 'Where it is kept'), h('p', {}, `In ${s.where}, encrypted. ${s.where === 'your Google Drive' ? 'Google keeps it, and cannot read it.' : s.where === 'a Send vault' ? 'We keep it, and cannot read it.' : 'Only here: no other device has it.'}`),
                row(button('Keep it somewhere else', () => go('where'), 'secondary', { id: 'move' })))],
        add: () => [title('Add a device'), step(1, 3), h('p', {}, `On the other device, open ${NAME}/me/ and choose "Yes, open it here".`), row(button('I did', () => go('add2'), '', { id: 'add-1' }), button('Cancel', () => go('ask'), 'secondary'))],
        add2: () => [title('Add a device'), step(2, 3), h('p', {}, `The other device shows a square code. Point the camera of ${here()} at it, and say yes.`), row(button('I did', () => go('add3'), '', { id: 'add-2' }), button('Cancel', () => go('ask'), 'secondary'))],
        add3: () => [title('Add a device'), step(3, 3), h('p', {}, 'The other device asks for its own passkey: its face, finger or PIN. Then it opens your Send by itself, with no phone.'),
            row(button('Done', () => { s.ways.splice(-2, 0, { id: 'tablet', kind: 'passkey', name: 'Tablet passkey', made: 'today', used: 'today' }); go('ask', 'Added: Tablet passkey. It is in the list of ways in.') }, '', { id: 'add-3' }))],
        drill: () => [title(`Can you get in without ${here()}?`), said(), h('p', {}, 'Type the code on paper. Nothing changes: this only checks that it works.'),
            typed('code', () => go('ask', `It works. Without ${here()}, the code on paper opens your Send. Keep the paper away from ${here()}.`), 'That code does not open it. If you cannot find the paper, make a new one now, while this device still opens your Send.'),
            row(button('Make a new code on paper', () => go('newcode'), 'secondary', { id: 'new-code' }), button('Back', () => go('ask'), 'secondary'))],
        newcode: newCode,
        remove: () => removing(),
        where: () => [title('Keep it somewhere else'), h('p', {}, 'We copy it there, read the copy back, and only then remove it here. Nothing else changes: the same ways in open it.'),
            h('div', { class: 'row-actions', role: 'group', 'aria-label': 'Where' }, ['your Google Drive', 'a Send vault', 'only this browser'].map(w => button(w[0].toUpperCase() + w.slice(1), () => { s.where = w; go('ask', `Moved: it is kept in ${w} now, and the old copy is removed.`) }, w === s.where ? '' : 'secondary', { 'aria-pressed': String(w === s.where) }))),
            row(button('Back', () => go('ask'), 'secondary'))],
    },
    new: {
        ask: () => [title('Your Send is not on this computer yet'), said(), h('p', {}, 'Do you have it on another device?'),
            row(button('Yes, open it here', () => go('google'), '', { id: 'have-it' }), button('No, start one', () => go('start'), 'secondary', { id: 'start' })),
            row(button('I lost my phone', () => to('lost'), 'secondary', { id: 'lost-phone' }))],
        start: () => [title('Start your Send'), h('p', {}, 'Starting, and choosing where it is kept, is drawn in #491. Not here.'), row(button('Back', () => go('ask'), 'secondary'))],
        google: () => [title('Open it here'), step(1, 3), h('p', {}, 'Your Send is kept in your Google Drive. Sign in to that Google account. Google sees one hidden file of Send, encrypted: it cannot read it.'),
            row(button('Sign in with Google (drawn)', () => go('open', 'Found your Send in your Google Drive. It was saved 2 hours ago from Phone.'), '', { id: 'google' }), button('Back', () => go('ask'), 'secondary'))],
        open: () => [title('Open it here'), step(2, 3), said(),
            row(button('Use the passkey on my phone', () => go('qr'), '', { id: 'use-phone' })),
            h('p', { class: 'muted' }, 'This computer shows a square code. Your phone reads it with its camera, and asks for your face or finger.'),
            row(button('Use my eight words', () => go('words'), 'secondary', { id: 'open-words' }), button('I lost my phone', () => to('lost'), 'secondary', { id: 'lost-phone' }))],
        qr: () => [title('Open it here'), step(2, 3), h('div', { class: 'me-said', id: 'square' }, h('p', {}, h('strong', {}, 'Drawn: the square code that this computer shows')), h('p', {}, 'Open the camera of your phone and point it at the code. Your phone asks: "Use your passkey for ' + NAME + '?"')),
            row(button('My phone said yes', () => go('add'), '', { id: 'phone-yes' }), button('Back', () => go('open'), 'secondary'))],
        words: () => [title('Open it here'), step(2, 3), said(), typed('words', () => go('add'), 'Those are not your words. Check each one, and their order.'), row(button('Back', () => go('open'), 'secondary'))],
        add: () => [title('It is open. Add this computer?'), step(3, 3), h('p', {}, 'Then next time this computer opens your Send with its own passkey, with no phone and no words.'),
            row(button('Add this computer', () => { addComputer(); s.moment = 'open'; go('ask', 'Added: Computer passkey. Next time this computer opens it by itself.') }, '', { id: 'add-computer' }),
                button('Not now', () => { s.moment = 'open'; go('ask', 'Open this time only. When you close this page, this computer keeps nothing of it.') }, 'secondary', { id: 'not-now' }))],
    },
    lost: {
        ask: () => [title('Lost your phone?'), said(), h('p', {}, 'You can get in without it, and stop it from opening your Send. Three steps.'), step(1, 3),
            h('p', {}, 'First sign in to your Google account on this computer, as on any new device. Then open your Send without the phone:'),
            row(button('Use my eight words', () => go('words'), '', { id: 'open-words' }), button('Use the code on paper', () => go('code'), 'secondary', { id: 'open-code' }))],
        words: () => [title('Open it without the phone'), step(1, 3), said(), typed('words', () => go('remove'), 'Those are not your words. Check each one, and their order. Or use the code on paper.'), row(button('Back', () => go('ask'), 'secondary'))],
        code: () => [title('Open it without the phone'), step(1, 3), said(), typed('code', () => { s.usedCode = true; go('remove') }, 'That code does not open it. Check the letters that look alike: 0 and O, 1 and I.'), row(button('Back', () => go('ask'), 'secondary'))],
        remove: () => removing('phone', 2),
        add: () => [title('Add this computer'), step(3, 3), said(), h('p', {}, 'So that you have a quick way in again, besides your words and the paper.'),
            row(button('Add this computer', () => { addComputer(); go('done') }, '', { id: 'add-computer' }), button('Not now', () => go('done'), 'secondary', { id: 'not-now' }))],
        done: () => [title('Done'), h('p', {}, 'Your Send is open on this computer. Your ways in now:'), ways(false),
            s.usedCode && h('p', {}, 'You typed the code on paper. If this computer is not yours, make a new code.'),
            row(s.usedCode && button('Make a new code on paper', () => go('newcode'), 'secondary', { id: 'new-code' }), button('See your Send', () => { s.moment = 'open'; go('ask') }, '', { id: 'see' }))],
        newcode: newCode,
    },
}

function opened(how) { s.moment = 'open'; go('ask', `Opened with ${how}.`) }
function addComputer() { if (!s.ways.some(w => w.id === 'computer')) s.ways.unshift({ id: 'computer', kind: 'passkey', name: 'Computer passkey', made: 'today', used: 'today' }) }

function newCode() {
    return [title('A new code on paper'), h('p', {}, 'Write it down, or print it, and keep it away from your devices. The old code stops working now.'),
        h('p', {}, h('code', { id: 'the-new-code' }, NEW_CODE), ' (made up)'),
        row(button('I wrote it down', () => { const c = s.ways.find(w => w.id === 'code'); if (c) c.made = 'today'; s.usedCode = false; s.moment = 'open'; go('ask', 'The new code on paper is in place. The old one opens nothing any more.') }, '', { id: 'wrote-it' }))]
}

/** The ways in, as a list: name, when it was made, when it was last used. On the open page each one but this device's can be removed. */
function ways(removable) {
    const mine = s.device === 'phone' ? 'phone' : 'computer'
    return h('ul', { class: 'me-list', id: 'ways' }, s.ways.map(w => h('li', { 'data-way': w.id }, h('span', {}, h('strong', {}, w.name), w.id === mine ? ' (this device)' : '', h('br'), h('span', { class: 'muted' }, `Made ${w.made}, last used ${w.used}`)),
        removable && w.id !== mine && w.kind === 'passkey' && button('Remove', () => { s.removing = w.id; go('remove') }, 'secondary', { 'data-remove': w.id, 'aria-label': `Remove: ${w.name}` }))))
}

/** Removing a way: what it does, and what it cannot do. Never fewer than two ways in. */
function removing(id = s.removing, n = 0) {
    const w = s.ways.find(x => x.id === id), lost = s.moment === 'lost', left = s.ways.length - 1
    const back = () => lost ? go('add') : go('ask')
    return [title(lost ? 'Remove the lost phone' : `Remove ${w.name}?`), n ? step(n, 3) : '', said(),
        h('p', {}, `After this, ${w.name} cannot open your Send any more. We encrypt your Send again with a new key, so that the copy in ${s.where} no longer opens with it.`),
        h('p', {}, 'What it cannot do: a copy that was open on that device may still be there, and what somebody saw or saved there we cannot take back.'),
        lost && h('p', {}, 'If somebody may have your phone and know its PIN, do this now.'),
        left < 2 ? h('p', { class: 'me-said' }, 'Your Send needs at least two ways in. Add another one first.')
            : row(button(lost ? 'Remove the phone' : 'Remove it', () => { s.ways = s.ways.filter(x => x.id !== id); lost ? go('add', `Removed: ${w.name}. It opens your Send no more.`) : go('ask', `Removed: ${w.name}. It opens your Send no more.`) }, 'danger', { id: 'remove-yes' }),
                button(lost ? 'Not now' : 'Keep it', back, 'secondary', { id: 'remove-no' }))]
}

function draw() {
    box.replaceChildren(...[MOMENT[s.moment][s.step]()].flat(2).filter(Boolean))
    for (const b of bar.children) b.setAttribute('aria-pressed', String(b.dataset.moment === s.moment))
}

bar.append(...MOMENTS.map(([m, words]) => button(words, () => { to(m); box.querySelector('h2')?.focus() }, 'secondary', { 'data-moment': m, 'aria-pressed': 'false' })))
to('closed')

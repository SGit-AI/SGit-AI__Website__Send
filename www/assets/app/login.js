/* login.js: /login/, the first screen of Your Send (Issues__Send #507, part of #485). Two ways in, side by side: just this browser (one
 * press, nothing asked for) and with Google (not ready yet). Somebody who is in already sees their own area. The look is the plainest
 * one, for #491 to dress later; the words and their order come from the drawing of /me/.
 *
 * Nothing leaves the browser on this page. The list of what was sent is read from this browser's keyring as it is. Send keeps no list
 * of accounts. */
import { h, button, status } from './ui.js'
import { browserPlace } from './places.mjs'
import { make, load, keep, end } from './account.mjs'
import { rows } from './sent-list.mjs'

document.head.append(h('link', { rel: 'stylesheet', href: '/assets/login.css' }))
const box = document.getElementById('login'), prog = document.getElementById('progress')
const place = browserPlace()
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const time = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const ENDS = { tab: 'When I close this tab', day: 'After one day', never: 'When I remove it' }

/** The files that this browser sent, as /sent/ shows them. Read straight from the keyring of this browser: no API, no server. */
function sent() {
    try { return rows((JSON.parse(localStorage.getItem('send.sgit.ai.keyring.v1')) ?? { entries: [] }).entries.filter(e => e.kind === 'send-transfer')) } catch { return [] }
}

function ways(said = '') {
    const choice = h('fieldset', {}, h('legend', {}, 'It ends'), Object.entries(ENDS).map(([value, words]) =>
        h('label', {}, h('input', { type: 'radio', name: 'ends', value, checked: value === 'day' }), words)))
    box.replaceChildren(
        said && h('p', { class: 'sg-warn', id: 'ended' }, said) || '',
        h('div', { class: 'login-ways' },
            h('section', { 'aria-labelledby': 'way-browser' }, h('h2', { id: 'way-browser' }, 'Just this browser'),
                h('p', {}, 'Nothing to sign in to. One press, and this browser keeps your account. It is not on your other devices.'),
                h('p', { class: 'muted' }, 'Good for a try, for somebody else’s computer, or for one task.'), choice,
                button('Start in this browser', start, '', { id: 'start' })),
            h('section', { 'aria-labelledby': 'way-google' }, h('h2', { id: 'way-google' }, 'With your Google account'),
                h('p', {}, 'Your Send is kept, encrypted, in a hidden folder of your own Google Drive. Google keeps it, and cannot read it. It is on every device where you sign in.'),
                h('p', { class: 'muted' }, 'Good for every day.'),
                button('Not ready yet', () => {}, 'secondary', { id: 'google', disabled: true }),
                h('p', { class: 'muted', id: 'google-says' }, 'It comes next. When it is ready, one press moves an account of this browser there, and nothing is lost.'))),
        h('p', { class: 'muted', id: 'no-list' }, 'We keep no list of accounts. Nobody at Send can see that you have one, or bring it back.'))
}

async function start() {
    const ends = box.querySelector('input[name=ends]:checked')?.value ?? 'day', b = box.querySelector('#start')
    b.disabled = true
    try { await keep(make({ ends }), { place }); await area('Your account is ready, in this browser.') } catch (e) { b.disabled = false; status(prog, e.message, 'error') }
}

async function area(said = '') {
    const { account } = await load({ place })
    if (!account) return ways()
    const files = sent(), last = files.slice(0, 3), lasting = account.ends === 'tab' ? null : await place.lasting()
    const ends = account.ends === 'tab' ? 'It ends when you close this tab. Another tab does not see it.' : account.ends === 'day' ? `It ends on ${day(account.until)} at ${time(account.until)}, as you chose.` : 'It stays until you remove it, or until this browser is cleared.'
    box.replaceChildren(h('div', { class: 'login-area' },
        h('h2', { id: 'mine', tabindex: '-1' }, 'Your account in this browser'),
        h('p', {}, `Made on ${day(account.made)}. ${ends}`),
        h('section', { 'aria-labelledby': 'h-sent' }, h('h3', { id: 'h-sent' }, 'What you sent'),
            files.length ? [h('p', {}, files.length === 1 ? 'One file, from this browser.' : `${files.length} files, from this browser. The newest:`), h('ul', { id: 'last' }, last.map(r => h('li', {}, `${r.name}, ${r.word.toLowerCase()}`))), h('p', {}, h('a', { href: '/sent/' }, 'See them all, stop one, or send one again'))]
                : [h('p', {}, 'Nothing yet.'), h('p', {}, h('a', { class: 'btn', href: '/send/' }, 'Send a file'))]),
        h('section', { 'aria-labelledby': 'h-stays' }, h('h3', { id: 'h-stays' }, 'How long it stays'),
            account.ends === 'tab' ? h('p', {}, 'Only in this tab. Close it, and the account is gone. What you sent stays in this browser.')
                : [h('p', { id: 'kept' }, lasting.persisted ? 'This browser has promised to keep it, unless you clear it yourself.' : 'This browser may clear it by itself when it runs short of space.'),
                    !lasting.persisted && button('Ask this browser to keep it', async ev => { ev.target.disabled = true; const yes = await place.persist(); await area(yes ? 'This browser said yes: it keeps your account until you clear it.' : 'This browser said no, or did not answer. It decides by itself, often by how much this site is used.') }, 'secondary', { id: 'persist' }) || '',
                    h('p', {}, 'When you clear this browser’s history and site data, your account goes, and so does the list of what you sent.'),
                    h('p', { id: 'safari' }, 'In Safari: if you use Safari for seven days without pressing anything on this site, Safari removes what it keeps here. Added to the Home Screen, it counts its own days.')]),
        h('section', { 'aria-labelledby': 'h-more' }, h('h3', { id: 'h-more' }, 'On your other devices'),
            h('p', {}, 'Keep this account in your Google Drive, and it is on every device where you sign in. Not ready yet.'),
            button('Keep this account in my Google Drive', () => {}, 'secondary', { id: 'to-google', disabled: true })),
        h('section', { 'aria-labelledby': 'h-end' }, h('h3', { id: 'h-end' }, 'End it'),
            h('p', {}, 'The account goes from this browser. What you sent stays in What you sent; to remove that too, use Keys.'),
            button('Remove this account', remove, 'danger', { id: 'remove' })),
        h('p', { class: 'muted' }, 'We keep no list of accounts. Nobody at Send can see that you have one, or bring it back.')))
    if (said) { status(prog, said, 'ok'); box.querySelector('#mine').focus() }
}

async function remove() {
    if (!confirm('Remove the account of this browser? What you sent stays in this browser, in What you sent.')) return
    await end({ place }); ways(); status(prog, 'Removed. This browser has no account of Send now.', 'ok'); box.querySelector('#start')?.focus()
}

const { account, ended } = await load({ place }).catch(e => { status(prog, e.message, 'error'); return {} })
if (account) await area()
else ways(ended ? `Your account of this browser ended on ${day(ended.until)}, as you chose. What you sent is still in this browser.` : '')

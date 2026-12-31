/* access-take.js: somebody got an access key as a picture (issue 343), and gave it to /send/, /open/ or /settings/. /secret/ passes it on to /settings/, because it can talk to nobody.
 *
 * What is in the picture comes from a stranger, until the person says who it is from. So nothing is kept before they say yes, and then only a key that the server accepts.
 * It is taken for the server that this browser uses already, and for no other: this never changes the server. A key that is there is replaced only after both were named.
 * The key itself is never shown, put in an address or written to a log: a person sees its last letters. */
import { settings, setToken, keyWorks } from './api.js'
import { h, button, row, status, failed } from './ui.js'
import { unlockSecret } from './unlock.js'

const FRESH = 'Ask the person who gave it to you for a new picture.', when = date => date.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })
/** The last letters, so that two people, or a person with two keys, can tell which one it is. */
export const tail = key => '…' + key.slice(key.length > 12 ? -4 : -1)
const letters = key => h('strong', { class: 'mono' }, tail(key)), host = server => h('strong', {}, new URL(server).host)

/** sealed: the locked bytes. box: an empty place for all of it. current: is it still about this picture? kept: called when the key is in the browser. ways: the way on from there. */
export async function takeAccess({ send, box, sealed, current = () => true, kept = () => {}, ways = () => row(h('a', { class: 'btn', href: '/send/' }, 'Send a file')), joined = null }) {          // joined: the mark of a pair, given only by pairHere in open.js after rejoin() and checked(), for 'access.' (#522 step 5, security). Never read from the secret, a note or the address
    const show = (title, ...inside) => { if (!current()) return; const top = h('h2', { tabindex: '-1' }, title); box.replaceChildren(top, ...inside.flat().filter(Boolean)); box.classList.remove('hidden'); top.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest' }) }
    const stop = (...why) => show('We did not take this access key', h('p', { class: 'sg-warn' }, ...why), h('p', {}, 'Nothing was kept.'))
    const close = () => show('Nothing was kept', h('p', {}, 'The access key is not in this browser. The picture still opens, until its end date.'))
    const card = await import('../secret/access-card.mjs')

    let label
    try { label = send.secret.inspect(sealed) } catch { return stop('This picture was changed on the way, or a newer version of our page made it. Load this page again, and try once more. If that does not help: ', FRESH) }
    if (label.ended) return stop(`This picture ended on ${when(label.endsAt)}, and our pages do not open it any more. That says nothing about the access key in it: it can still work. `, FRESH)
    if (label.opens === 'open' && !joined) return stop('It is not encrypted, so everybody who saw this picture has the key. Our pages make no such pictures. ', FRESH)

    const place = h('div', { id: 'unlock' })
    show('This is an access key for sending files', h('p', {}, 'With it, this browser can send files. Not sure who it is from? Call the person you think sent it, before you open it.'), place)
    let got
    try { const opened = (await unlockSecret({ send, box: place, sealed: send.secret.toText(sealed), noun: 'access key' })).got; got = card.unpack(joined ? { ...opened, template: (await import('../secret/pair.mjs')).checked(opened, joined) } : opened) } catch (e) {
        return stop(e.code === 'ECARDNEW' ? 'A newer version of our page made this picture. Load this page again, and try once more.' : e.code === 'ECARD' ? ['What is in this picture is not an access key that our pages make. ', FRESH] : ['It did not open. ', FRESH])
    }
    if (current()) question()

    /** Asked again when something has changed since, for example in another tab. */
    function question() {
        const now = settings(send), { server, key } = got
        if (server !== now.endpoint) return stop('This access key is for another server, ', host(server), '. This browser uses ', host(now.endpoint), '. A picture cannot change that. If you really use the other one, choose it in Settings first, and then open the picture again.')
        if (key === now.token) return show('You have this access key already', h('p', {}, 'It ends in ', letters(key), ', and it is for ', host(server), '.'), ways())
        const says = h('p', { class: 'progress', role: 'status', id: 'access-says' }), other = now.token
        const yes = button(other ? 'Use the new one' : 'Yes, keep it', async () => {
            const at = settings(send); if (at.token !== other || at.endpoint !== server) return question()
            yes.disabled = no.disabled = true; status(says, 'Asking the server if this key works…')
            try {
                const works = await keyWorks(new send.SendTransfers({ endpoint: server, accessToken: key })); if (!current()) return
                if (!works) return stop('The server ', host(server), ' does not accept this access key. It may have ended. ', other && ['Your own key, ', letters(other), ', is still there. '], FRESH)
            } catch (e) { yes.disabled = no.disabled = false; yes.textContent = 'Try again'; return failed(says, e, 'We could not ask the server if this key works, so we did not keep it yet.') }
            setToken(send, server, key); got = null
            show('It works. You can send files now', h('p', {}, 'The access key is in ', h('a', { href: '/keys/' }, 'your keys'), ', in this browser. It goes only to ', host(server), ', when you send.', other && [' It took the place of the one that ended in ', letters(other), '.']), ways()); kept()
        }, '', { id: 'access-yes' }), no = button(other ? 'Keep the one I have' : 'No', () => { got = null; close() }, 'secondary', { id: 'access-no' })
        show(other ? 'You have another access key already' : 'Keep this access key in your browser?',
            other ? h('p', {}, 'The one that you have ends in ', letters(other), '. The new one ends in ', letters(key), '. Both are for ', host(server), ', and a browser uses one key for each server. Which one do you want?')
                : h('p', {}, 'It is an access key for sending files. It is for the server ', host(server), ', and it ends in ', letters(key), '.'),
            h('ul', {},
                h('li', {}, 'Whoever gave it to you can see how much was sent with it, and can end it at any time. What you send stays encrypted for them.'),
                h('li', {}, 'The name and the line on the picture are the maker\'s own words. We did not check them.'),
                other && h('li', {}, '“Use the new one” takes your own key out of this browser. ', h('a', { href: '/keys/', target: '_blank', rel: 'noopener' }, 'Keep a copy first'), '.')),
            h('p', {}, 'Keep it only if you know who gave it to you.'), row(yes, no), says)
    }
}

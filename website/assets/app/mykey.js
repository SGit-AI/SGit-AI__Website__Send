/* mykey.js: "Your key" on /keys/, and on the page for asking somebody for a secret (ask.js). Make a key in this browser, save a backup of it once, and give people the picture with the open lock: their half of it.
 *
 * The private key is made so that it can be copied out only for the backup, in this page's memory. What is kept (keystore.js)
 * is the same key in a form that no page can take out again, outside an identity; in one, it can leave as a file (#605). The backup is locked with a passphrase before it is saved as a
 * file. The private half and the words are never in storage as text, in an address, in a request or in a log. */
import { h, saveAs, copy, errorText, status, sure, forFriend } from './ui.js'
import { myKeys, leaves, over, never } from './keystore.js'
import { restoreForm } from './unlock.js'
import { compareLine } from './who.js'
import { showPicture } from './paper.js'
import { goTo } from '../for.js'
import { current, SAVED_AT } from './accounts.mjs'
import { leaveNote } from '../secret/pass-on.mjs'          // "take": the user area starts at "Take it with you" (#291); no secret in it

const HERE_LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? ''          // '/pt' on /pt/keys/: the user area in the language of this page, as in login.js

const LOSE = 'Without a backup, clearing this browser loses the key, and nobody can open what was encrypted for it any more. Not you, and not us. Some browsers clear by themselves: Safari does it when you do not use a site for 7 days.'
const AGAIN = 'If this browser ever loses the key, the backup brings it back. We have no copy. Safari can clear it when you do not use a site for 7 days.'
const SAVED = 'You saved one. Keep the file, and keep its words somewhere else.', NOW = 'None yet. You can save one only now, in this tab: open "Save a backup of this key" below.', NEVER = 'None, and it cannot get one any more. If this browser is cleared, it is lost, with everything encrypted for it. To have a key with a backup: make a new key here, and swap keys again.'
const button = (kind, text, onclick, more = {}) => h('button', { class: kind ? `btn ${kind}` : 'btn', type: 'button', onclick, ...more }, text)
const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)

/** saved: called when a key is in this browser and its backup was saved, or was used to bring it back.
 *  job: for a page about one job (issue 303), { page, message }: the page where the other person gives the picture, and the words that go with it.
 *  The public key is in no address (issue 299). An old link to receive, with #to. in it, still opens: send.js reads it. */
/** What an identity's key loses, said where a key is made (security, #605). */
/** What an identity's key can do, and its risk that is not said elsewhere on the page: security's words (#605, PRINCIPLES.md 7 and 9). The same two in login.js. */
export const LEAVES = 'Your key is kept in this browser in a form that can be copied out, so that your persona can move to another browser as a file. Whoever has such a file is you: they can read what was sent to you and sign as you.', CODE = 'Code that attacks this site, or a bad browser extension, could act as you, and copy your key.'
export const LOSS = 'Clearing this browser, or closing a private window, loses this key and everything that was encrypted for it, for good. Nobody can bring it back, not us either.'
/** A key made at once for an identity, with no words and no backup: it can be taken out as a file, so that the identity can move (#605). */
/** "public-key-of-maren-harbour-3f2a….png", or as before for a key with no name: letters and digits of the name only, so that no file system minds it. */
const keyFileName = (name, print) => { const said = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40); return said ? `public-key-of-${said}-${print.slice(7)}.png` : `my-public-key-${print.slice(7)}.png` }
export async function firstKey(send) {
    const to = current()?.keys, pair = await send.keys.makeKeyPair(), { privateKey, publicKey, fingerprint } = await send.keys.importPrivateKey(await send.keys.privateKeyPem(pair.privateKey), { extractable: leaves() })
    const entry = { fingerprint, privateKey, publicText: await send.keys.publicKeyText(publicKey), created: new Date().toISOString(), backup: false }
    const put = async () => {
        if (to && current()?.keys !== to) throw new Error('Your persona is not here any more, so no key was made in it.')          // another tab started it, failed, and ended it while this key was made
        const has = to && (await myKeys.list()).find(k => !k.until && !k.before); return has || myKeys.put(entry)          // another tab was first: that one is the key of this persona, and it has no second one
    }
    const go = () => Promise.race([over, put()])
    return await (navigator.locks ? navigator.locks.request('send.sgit.ai.move', go) : go()) ?? never          // one tab at a time (identity-store.mjs). After "Remove everything" here there is no key and no fault, and no other tab waits for this page
}
export async function myKey({ send, box, counted = () => {}, saved = () => {}, job = {}, given = null, identity = false, tabOnly = false, name = '' }) {          // identity: in an identity, no words and no backup step (#605)          // given: the backup of a key from /tools/key-pair/ (issue 415)
    const page = job.page ?? '/send/', address = () => location.origin + page          // with no language: the page follows the browser of whoever gets the message (#988)
    let making = null                                                       // { pair, print, words }, only between making a key and its backup
    const progress = h('p', { id: 'key-says', class: 'progress', role: 'status' })
    const failed = e => status(progress, errorText(e), 'error')

    function restore(title) {
        const place = h('div')
        restoreForm({ send, box: place, done: async (_, said) => { await draw(); saved(); if (said) box.prepend(h('p', { class: 'sg-note', id: 'backup-card-says', role: 'status' }, said)) } })          // whether the card came back too (#574)
        return h('details', { class: 'under', id: 'backup', ...(location.search === '?backup' ? { open: '' } : {}) }, h('summary', {}, title), place)          // from a letter that has no key here: open at once (#577)
    }

    /** The key from /tools/key-pair/: its backup came with the page, encrypted, and the words that the person saved with it bring it into this browser. */
    function fromTool() {
        const place = h('div')
        restoreForm({ send, box: place, given, done: async () => { given = null; await draw(); saved() } })
        return h('div', { class: 'card my-key', id: 'from-tool' }, h('h3', {}, 'Your key from Make a key pair'), h('p', {}, 'Its backup came with you, encrypted. Type the words that you saved with it, and this browser keeps the key.'), place)
    }

    /** offered: a backup of the newest key can still be saved, under it. Where the offer goes, the pair that it needs goes too. */
    async function draw(offered = false) {
        if (!offered) making = null
        if (given) return box.replaceChildren(fromTool())
        let mine
        const lasting = all => [...all.filter(k => !k.until), ...all.filter(k => k.until)]          // a key for one exchange is never the one to give to people while there is one that stays (swap.js mine)
        try { mine = lasting(await myKeys.list()) } catch (e) { return box.replaceChildren(h('p', { class: 'sg-danger' }, errorText(e))) }
        status(progress, ''); counted(mine.length)
        if (!mine.length && identity) { await firstKey(send); return draw() }          // every identity has a key from its first second, a tab's too, made again in each page (#605, principle 4)
        if (!mine.length) return start()
        if (identity && !job.message && (!mine[0].card || mine[0].until)) { await (await import('./swap.js')).mine(send).catch(() => {}); mine = lasting(await myKeys.list()) }          // the picture here is the card: made before the number is read, or the page would say the number of the key alone until it is loaded again, and never the one that the other person sees (#833)
        for (const k of mine) { k.compare = await numberOf(send, job.message ? { publicText: k.publicText } : k); if (k.card && !job.message) k.alone = await numberOf(send, { publicText: k.publicText }) }          // alone: the number for somebody who has only the text of the key (#833)          // with a message, the picture is the key alone: its number, and not that of a card made on another page (#833)
        const [first, ...older] = mine
        box.replaceChildren(tabOnly ? h('p', { class: 'sg-warn', id: 'tab-only' }, 'This key lasts as long as this tab, across its pages. After you close the tab, it stays in this browser for 14 days, because a reopened tab can bring it back, and goes when this site is opened here after that. To delete it now, sign out. A copy of this tab is the same persona.') : '', newest(first, offered), ...older.map(k => h('div', { class: 'card my-key', 'data-key': k.fingerprint }, h('h3', {}, 'An older key'), facts(k), remove(k))), restore('Bring another key back from a backup'))
    }

    function facts(k, offered = false) {
        return h('dl', { class: 'kv' }, h('dt', {}, 'Fingerprint'), h('dd', { class: 'mono' }, k.fingerprint), h('dt', {}, 'In this browser since'), h('dd', {}, String(k.created).slice(0, 10)),
            h('dt', {}, 'Backup'), h('dd', { 'data-backup': k.fingerprint }, k.before ? 'From before, in this browser only. It is not in the file of your persona, nor in Google Drive.' : k.backup === false ? offered ? NOW : tabOnly ? 'None' : identity ? k.until ? 'None' : inFile(k) : NEVER : SAVED))          // a key from "Swap keys" (issue 410) is made with no backup first
    }

    /** A key of a persona leaves only in the file of the persona. The page knows only whether such a file was saved from this browser, and when (#1031, problem 2). */
    function inFile(k) {
        const account = current(), date = x => x && !Number.isNaN(Date.parse(x)) ? new Date(x).toISOString().slice(0, 10) : null
        let saved = null; try { saved = date(account?.storage.getItem(SAVED_AT)) } catch { /* nothing known */ }
        if (date(k.filed)) return `In the file of your persona, if you still have it: one was saved from this browser on ${date(k.filed)}. If this browser is cleared, that file brings the key back.`
        if (account?.drive) return 'In the copy of your persona in your Google Drive, once it is in step with this browser: Bring it in step now, on its Google Drive page.'          // what the page knows of Drive: that the persona is kept there, not what the copy holds now
        if (saved) return `The file that you saved from this browser on ${saved} does not have this key yet. Save your persona again with Take it with you.`          // a key made or brought in after that file (cl-3.maestro)
        return ['None yet. Save your persona as a file with Take it with you: if this browser is cleared without one, this key is lost, with everything encrypted for it.', ' ', h('a', { id: 'copy-drive', href: '/login/drive/' }, 'You can keep it in your own Google Drive too.')]
    }
    const numbers = k => [compareLine(k), k.alone && k.alone !== k.compare && h('div', { id: 'text-only-compare' }, compareLine({ compare: k.alone, textOnly: true })), h('p', {}, 'Read this to the person who sends you something, on a call for example. If they see the same, they have your key and not somebody else\'s.'),
        k.card && !job.message && h('p', { id: 'swapped-compare' }, 'Did you swap keys with them? Then compare the number beside their name in ', h('a', { href: '/contacts/' }, 'your contacts'), '. They see the same one.')].filter(Boolean)
    /** The one number of a key to compare (Issues__Send #833): with a card, the card's own, from both of its keys (128 bits), which the other person sees in their contacts and
 *  where they send; without a card, the text of the key that encrypts, which is all that they have of it. */
async function numberOf(send, k) {
    if (k.card) try { return (await (await import('../secret/key-card.mjs')).readCard(Uint8Array.from(atob(k.card.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).compare } catch { /* then the key alone */ }
    return send.keys.compareText((await send.keys.readPublicKey(k.publicText)).publicKey)
}
/** In an identity the picture has its name in it, signed with the key (issue 649): the card of swap.js, made at once. */
    function withName() {
        const place = h('div', { id: 'named-picture' }); import('./swap.js').then(m => m.cardHere({ send, box: place, plain: k => keyFileName(k.name, k.fingerprint) })).catch(e => place.replaceChildren(h('p', { class: 'sg-danger' }, errorText(e)))); return place
    }

    function newest(k, offered) {
        const named = identity && !job.message
        const copyKey = button('secondary', 'Copy the key as text', () => copy(k.publicText, copyKey), { id: 'copy-key' })
        const message = job.message && h('textarea', { id: 'ask-message', rows: 7, readonly: true, 'aria-label': 'The message to send' }), copyAll = button('', 'Copy the message', () => copy(message.value, copyAll), { id: 'copy-ask' })
        if (message) message.value = forFriend(`${job.message}\nSave this picture of my public key. On this page, choose it under “The picture with their public key”.\n${address()}`)
        return h('div', { class: 'card my-key', 'data-key': k.fingerprint },
            named ? [h('h3', {}, 'Give this to people'), h('p', {}, 'It is your key, with your name on it. With it they can send you something that only you can open. It is not secret.'), withName()]
                : [h('h3', {}, message ? '1. Send them your public key' : 'Your public key'),
            h('p', {}, message ? 'It is this picture. It can only encrypt, so it is not secret, and the same one works for everybody.' : 'Give this picture to people, or to an AI. With it they can send you something that only you can open. It can only encrypt, so it is not secret.'),
            showPicture({ id: 'public-picture', make: () => ({ which: 'drawPublic', text: k.publicText, print: k.fingerprint, name, filename: keyFileName(name, k.fingerprint) }), words: message ? () => message.value : undefined })],          // whose key it is, in the picture, its text and its file (#646)
            !message && h('p', { id: 'get-theirs' }, 'Did they give you theirs? ', h('a', { href: '/contacts/' }, 'Add them to your contacts'), '.'),
            message && [h('h3', {}, '2. Send this message with it'), message, row(copyAll)],
            !message && !named && cardPlace(),
            h('details', { class: 'under', id: 'key-as-text' }, h('summary', {}, 'They cannot see a picture, or it is for an AI agent?'), h('p', {}, 'This is the same key as text. It can only encrypt too.'),
                h('p', { class: 'mono link-box', id: 'receive-key', tabindex: '0', role: 'region', 'aria-label': 'Your public key as text' }, k.publicText), row(copyKey)),
            row(button('secondary', 'Try it: send yourself something', () => goTo(k.publicText, job.page ? page : HERE_LANG + page, job.message ? null : k.card), { id: 'try-it' })),          // "Try it" is for oneself, so in the language of this page; the address for others stays without one (#988)
            named ? h('details', { class: 'under', id: 'about-my-key' }, h('summary', {}, 'About this key'), facts(k, offered), ...numbers(k)) : [facts(k, offered), ...numbers(k)],
            h('p', { class: 'muted' }, job.message ? ['Open the answer in this browser: your key is here.', ' ', h('span', { id: 'if-lost' }, k.backup === false ? LOSE : AGAIN)] : LOSE),
            identity && !job.message && !k.before ? keepAsFile() : '',          // a key in a persona leaves only in the persona's file, from the one place that hands it out (cl-1.security.semgrep, #988 problem 2, (b))
            remove(k))
    }

    /** Beside the warning: the way to keep a key of a persona, a link to "Take it with you" in the user area, which saves nothing here (security's words, #291). */
    const keepAsFile = () => h('p', { class: 'muted', id: 'keep-as-file' }, 'To keep this key when the browser is cleared, save this persona as a file:', ' ', h('a', { href: `${HERE_LANG}/login/`, id: 'to-take', onclick: () => { leaveNote('', 'take') } }, 'Take it with you →'), '. That file holds your private keys and is not encrypted, so keep it like a password, and never send it to anyone.')

    /** The card of the swap, here too (#574 A1): the same key, with the name and a key that signs. It is made at a press, by swap.js. */
    function cardPlace() {
        const place = h('div', { id: 'swap-card-place' }), go = button('secondary', 'Show my card for swapping keys', () => { go.disabled = true; import('./swap.js').then(m => m.cardHere({ send, box: place })).catch(e => { go.disabled = false; place.replaceChildren(h('p', { class: 'sg-danger' }, errorText(e))) }) }, { id: 'show-card' })
        return h('div', { class: 'swap-card-box' }, h('h3', {}, 'Your card for swapping keys'), h('p', {}, 'The same key, with your name on it and a key that signs, so that what you send later can be checked as yours.'), row(go), place)
    }

    const remove = k => row(button('danger', 'Delete this key', async () => {
        const after = 'What was encrypted for it opens again only if you bring the key back from your backup.'
        if (!sure(`Delete the key ${k.fingerprint} from this browser?\n\n${after}`)) return
        await myKeys.remove(k.fingerprint)
        await draw()
    }, { 'data-delete': true }))

    function start() {
        const go = button('', 'Make my key', async () => {
            go.disabled = true
            status(progress, 'Making your key. This can take a few seconds…')
            try {
                if (!identity && !leaves() && await (await import('./first-persona.mjs')).begin(name).catch(() => null)) { identity = true; if (!(await myKeys.list().catch(() => [])).length) await firstKey(send); await draw(); const came = (await import('./first-persona.mjs')).broughtIn(); return box.append(...came.length ? [h('p', { class: 'muted', id: 'brought-in' }, came.length === 1 ? 'This contact came into your persona with your key: ' : 'These contacts came into your persona with your key: ', h('span', { translate: 'no' }, came.join(', ')), '.')] : [], fileOffer()) }          // who came in with it (security, #843)          // else as before: things from before, or a browser that keeps nothing          // a first key starts the persona at this press, and is made in it (#843 c, security 30 Dec)
                const pair = await send.keys.makeKeyPair()
                making = { pair, print: await send.keys.fingerprint(pair.publicKey), words: send.friendly.randomWords(8).join(' ') }
                await keep(!identity)          // the key at once, also outside an identity; a backup is offered, never asked for (#605)
            } catch (e) { failed(e); go.disabled = false }
        }, { id: 'make-key' })
        box.replaceChildren(h('p', {}, job.message ? 'Your browser makes your key. One half is a picture to give away. The other half stays here.' : 'With a key of your own, people can send you something that only you can open. Your browser makes it, and the private half stays here. You give people a picture with the other half.'),
            row(go), identity ? [h('p', { id: 'key-leaves' }, LEAVES, ' ', CODE), h('p', { class: 'muted', id: 'key-loss' }, LOSS)] : '', progress, restore('I have a backup of my key'))
    }

    /** After a first key, which starts the persona (#843 c): the file of the persona, offered where the backup of a key was, so that nobody loses that step (the conductor). */
    function fileOffer() {
        const says = h('p', { class: 'progress', role: 'status', id: 'file-offer-says' }), save = button('', 'Save it as a file', async () => { save.disabled = true; if (await (await import('./persona-save.mjs')).saveFile(says)) saved(); save.disabled = false }, { id: 'save-persona-file' })
        return h('details', { class: 'under', id: 'file-offer' }, h('summary', {}, 'Save it as a file'), h('p', {}, 'Your key is kept in your persona. Saved as a file, it outlives this browser. Whoever has the file is you: keep it to yourself.'), h('p', { class: 'row-actions' }, save), says)
    }
    /** A backup, offered once after the key is made, as something small that one can leave (#605): it can be made only now, from this tab. */
    function offerBackup(fingerprint) {
        const offer = h('details', { class: 'under', id: 'backup-offer' }, h('summary', {}, 'Save a backup of this key')), state = text => box.querySelector(`[data-backup="${fingerprint}"]`)?.replaceChildren(text)
        const save = button('', 'Save the backup', async () => {
            save.disabled = true
            try {
                const sealed = await send.keys.backupKey({ privateKey: making.pair.privateKey, passphrase: making.words })
                const { backupText, backupName } = await import('./key-backup.mjs')
                saveAs(new TextEncoder().encode(backupText(making.print, sealed)), backupName(making.print), 'text/plain')
                const k = await myKeys.get(fingerprint); if (k) await myKeys.put({ ...k, backup: true })
                making = null; saved(); state(SAVED); box.querySelector('#if-lost')?.replaceChildren(AGAIN); offer.replaceChildren(h('p', { id: 'backup-saved' }, 'Saved. Keep the words apart from the file.'))
            } catch (e) { failed(e); save.disabled = false }
        }, { id: 'save-backup' })
        setTimeout(() => { if (making && offer.isConnected) { making = null; state(NEVER); offer.replaceChildren(h('p', { class: 'muted', id: 'backup-gone' }, 'The backup can no longer be made from this tab.')) } }, 5 * 60e3)          // the pair that could be exported is dropped after five minutes (security round 226)
        offer.append(h('p', {}, 'Only now, from this tab. Write these words down, or put them in a password manager: they open the backup file.'),
            h('p', { class: 'words', id: 'backup-words', translate: 'no' }, making.words), row(save))
        return offer
    }

    async function keep(offer = false) {
        const { privateKey, publicKey, fingerprint } = await send.keys.importPrivateKey(await send.keys.privateKeyPem(making.pair.privateKey), { extractable: leaves() })   // outside an identity it cannot be taken out from here on
        await myKeys.put({ fingerprint, privateKey, publicText: await send.keys.publicKeyText(publicKey), created: new Date().toISOString(), backup: false })
        if (!offer) making = null
        await draw(offer)
        if (offer) box.append(offerBackup(fingerprint)); else saved()          // the badge of a key holder comes with the backup, outside an identity
    }
    addEventListener('pagehide', () => { making = null })
    await draw()
}

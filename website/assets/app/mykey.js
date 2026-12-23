/* mykey.js: "Your key" on /keys/. Make a key in this browser, save a backup of it once, and give people the link to receive.
 *
 * The private key is made so that it can be copied out only for the backup, in this page's memory. What is kept (keystore.js)
 * is the same key in a form that no page can take out again. The backup is locked with a passphrase before it is saved as a
 * file. The private half and the words are never in storage as text, in an address, in a request or in a log. */
import { h, saveAs, copy, errorText, status, qrOf } from './ui.js'
import { myKeys } from './keystore.js'
import { restoreForm } from './unlock.js'
import { compareLine } from './who.js'
import { offerPicture } from './paper.js'

const LOSE = 'Without a backup, clearing this browser loses the key, and nobody can open what was locked for it any more. Not you, and not us. Some browsers clear by themselves: Safari does it when you do not use a site for 7 days.'
const receiveLink = text => `${location.origin}/send/#${text}`
const button = (kind, text, onclick, more = {}) => h('button', { class: kind ? `btn ${kind}` : 'btn', type: 'button', onclick, ...more }, text)
const row = (...inside) => h('p', { class: 'row-actions' }, ...inside)

export async function myKey({ send, box, counted = () => {} }) {
    let making = null                                                       // { pair, print, words }, only between making a key and its backup
    const progress = h('p', { id: 'key-says', class: 'progress', role: 'status' })
    const failed = e => status(progress, errorText(e), 'error')

    function restore(title) {
        const place = h('div')
        restoreForm({ send, box: place, done: draw })
        return h('details', { class: 'under' }, h('summary', {}, title), place)
    }

    async function draw() {
        let mine
        try { mine = await myKeys.list() } catch (e) { return box.replaceChildren(h('p', { class: 'sg-danger' }, errorText(e))) }
        status(progress, ''); counted(mine.length)
        if (!mine.length) return start()
        for (const k of mine) k.compare = await send.keys.compareText((await send.keys.readPublicKey(k.publicText)).publicKey)
        const [first, ...older] = mine
        box.replaceChildren(newest(first), ...older.map(k => h('div', { class: 'card my-key', 'data-key': k.fingerprint }, h('h3', {}, 'An older key'), facts(k), remove(k))), restore('Bring another key back from a backup'))
    }

    function facts(k) {
        return h('dl', { class: 'kv' }, h('dt', {}, 'Fingerprint'), h('dd', { class: 'mono' }, k.fingerprint), h('dt', {}, 'In this browser since'), h('dd', {}, String(k.created).slice(0, 10)),
            h('dt', {}, 'Backup'), h('dd', {}, 'You saved one. Keep the file, and keep its words somewhere else.'))
    }

    function newest(k) {
        const link = receiveLink(k.publicText), copyIt = button('', 'Copy your link', () => copy(link, copyIt), { id: 'copy-receive' })
        return h('div', { class: 'card my-key', 'data-key': k.fingerprint },
            h('h3', {}, 'Your link to receive'),
            h('p', {}, 'Give this link to people. With it they can send you something that only you can open. It is not secret.'),
            h('div', { class: 'two' },
                h('div', {}, h('p', { class: 'mono link-box', id: 'receive-link', tabindex: '0', role: 'region', 'aria-label': 'Your link to receive' }, link), row(copyIt, h('a', { class: 'btn secondary', href: link }, 'Try it: send yourself something')), facts(k)),
                h('div', {}, qrOf(send, link))),
            offerPicture({ label: 'Make a picture of your public key', id: 'public-picture', after: 'Give it to people, or to an AI that has to lock an answer for you. It is not secret.',
                make: () => ({ which: 'drawPublic', text: k.publicText, print: k.fingerprint, filename: `my-public-key-${k.fingerprint.slice(7)}.png`, alt: `The picture of your public key: a light card with an open lock that smiles. It says: Give this to anybody. The key is ${k.fingerprint}.` }) }),
            compareLine(k), h('p', {}, 'Read this to the person who sends you something, on a call for example. If they see the same, they have your key and not somebody else\'s.'),
            h('p', { class: 'muted' }, LOSE),
            remove(k))
    }

    const remove = k => row(button('danger', 'Delete this key', async () => {
        const after = 'What was locked for it opens again only if you bring the key back from your backup.'
        if (!confirm(`Delete the key ${k.fingerprint} from this browser?\n\n${after}`)) return
        await myKeys.remove(k.fingerprint)
        await draw()
    }, { 'data-delete': true }))

    function start() {
        const go = button('', 'Make my key', async () => {
            go.disabled = true
            status(progress, 'Making your key. This can take a few seconds…')
            try {
                const pair = await send.keys.makeKeyPair()
                making = { pair, print: await send.keys.fingerprint(pair.publicKey), words: send.friendly.randomWords(8).join(' ') }
                backup()
            } catch (e) { failed(e); go.disabled = false }
        }, { id: 'make-key' })
        box.replaceChildren(h('p', {}, 'With a key of your own, people can send you something that only you can open. Your browser makes it, and the private half stays here. You give people a link with the other half.'),
            row(go), progress, restore('I have a backup of my key'))
    }

    /** The only moment when a backup can be made. The key is kept only after the backup is saved, so there is no key without one, and a tab that is closed here leaves nothing half done. */
    function backup() {
        const title = h('h3', { tabindex: '-1' }, 'Your key is made. Now save a backup')
        const save = button('', 'Save the backup', async () => {
            save.disabled = true
            status(progress, 'Locking the backup in this browser…')
            try {
                const sealed = await send.keys.backupKey({ privateKey: making.pair.privateKey, passphrase: making.words })
                const text = ['A backup of a key for send.sgit.ai. It is locked with words that are not in this file.', '', `Key: ${making.print}`, `Made: ${new Date().toISOString().slice(0, 10)}`, '',
                    'To bring the key back: open https://send.sgit.ai/keys/ and choose "I have a backup of my key".', 'Then give it this file, and type the words.', '', sealed, ''].join('\n')
                saveAs(new TextEncoder().encode(text), `send-key-backup-${making.print.slice(7)}.txt`, 'text/plain')
                await keep()
            } catch (e) { failed(e); save.disabled = false }
        }, { id: 'save-backup' })
        status(progress, '')
        box.replaceChildren(h('div', { class: 'card' }, title,
            h('p', {}, `This is the only moment when you can. ${LOSE}`),
            h('p', {}, h('strong', {}, '1. Write these words down,'), ' or put them in a password manager. They open the backup, and this page does not show them again.'),
            h('p', { class: 'words', id: 'backup-words', translate: 'no' }, making.words),
            h('p', {}, h('strong', {}, '2. Save the backup file,'), ' in another place than the words.'),
            row(save), progress))
        title.focus()
    }

    async function keep() {
        const { privateKey, publicKey, fingerprint } = await send.keys.importPrivateKey(await send.keys.privateKeyPem(making.pair.privateKey))   // cannot be taken out from here on
        await myKeys.put({ fingerprint, privateKey, publicText: await send.keys.publicKeyText(publicKey), created: new Date().toISOString(), backup: true })
        making = null
        await draw()
    }
    addEventListener('pagehide', () => { making = null })
    await draw()
}

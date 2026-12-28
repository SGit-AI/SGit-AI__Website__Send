/* key-pair.mjs: /tools/key-pair/. A key pair for encryption, of the kind that Send and sgit use, or one for signing.
 *
 * The private half is made so that it can be copied out, because giving it to the person is what this page is for. It is put on the page as
 * text only after a press. It is never in storage, in an address, in the title, in a request or in a log. */
import { $, show, say, copy, saveAs, sure, leaving } from './common.mjs'
import { prints } from './read.mjs'
import { keys, randomWords } from './api.mjs'

const SIGNING = { name: 'ECDSA', namedCurve: 'P-256' }, BACKUP_WORDS = 8
const subtle = crypto.subtle, der = async (format, key) => new Uint8Array(await subtle.exportKey(format, key))
let made = null                                          // { pair, signing, short, publicPem, words, saved }
let round = 0                                            // goes up when the page is cleared, so a key that comes late is dropped

/** The browser asks before the page is left, as long as the only copy of the private key is here. */
const ask = e => { e.preventDefault(); e.returnValue = '' }
const unsaved = on => on ? addEventListener('beforeunload', ask) : removeEventListener('beforeunload', ask)
const save = (text, name) => saveAs(new TextEncoder().encode(text), name, 'text/plain')
const nameOf = half => `${half}-key-${made.short.slice(7)}.pem`

function clear() {
    round++; made = null; unsaved(false)
    for (const id of ['public', 'private', 'words', 'short', 'long', 'making']) $(id).textContent = ''
    for (const id of ['says-public', 'says-private', 'says-backup']) say($(id), '')
    $('keep-on-send').disabled = true; $('says-keep').textContent = 'Save the backup first.'
    for (const id of ['result', 'backup', 'open-key']) show($(id), false)
    show($('choose'), true); $('make').disabled = false; $('show').textContent = 'Show the private key'; $('show').setAttribute('aria-expanded', 'false')
}

async function make() {
    if ($('make').disabled) return
    const signing = document.querySelector('input[name=for]:checked').value === 'sign', mine = round
    $('make').disabled = true; $('making').textContent = 'Making your key pair. This can take a few seconds.'
    let next
    try {
        const pair = signing ? await subtle.generateKey(SIGNING, true, ['sign', 'verify']) : await keys.makeKeyPair()
        const { short, long } = await prints(await der('spki', pair.publicKey))
        next = { pair, signing, short, long, publicPem: await keys.publicKeyPem(pair.publicKey), words: signing ? '' : randomWords(BACKUP_WORDS).join(' '), saved: false }
    } catch { if (mine === round) { $('making').textContent = 'Your browser could not make this kind of key.'; $('make').disabled = false } return }
    if (mine !== round) return
    made = next; unsaved(true)
    $('public').textContent = made.publicPem; $('short').textContent = made.short; $('long').textContent = made.long; $('words').textContent = made.words
    for (const el of document.querySelectorAll('[data-for]')) show(el, el.dataset.for === (signing ? 'sign' : 'lock'))
    $('making').textContent = ''; show($('choose'), false); show($('result'), true)
    $('show').classList.toggle('secondary', !signing)
    $('ready').focus()
}

async function reveal() {
    const on = $('open-key').hidden, mine = round
    const pem = on ? await keys.privateKeyPem(made.pair.privateKey) : ''
    if (mine !== round) return
    $('private').textContent = pem; say($('says-private'), ''); show($('open-key'), on)
    $('show').textContent = on ? 'Hide the private key' : 'Show the private key'; $('show').setAttribute('aria-expanded', String(on))
}
function kept() { made.saved = true; unsaved(false) }

/** The same file as the backup of /keys/: locked with the words by send-keys.js. "I have a backup of my key" takes it there. */
async function backup() {
    const mine = round, { pair, words, short } = made
    $('save-backup').disabled = true; $('says-backup').textContent = 'Encrypting the backup, in this browser.'
    try {
        const sealed = await keys.backupKey({ privateKey: pair.privateKey, passphrase: words })
        if (mine !== round) return
        save(['A backup of a key for send.sgit.ai. It is encrypted with words that are not in this file.', '', `Key: ${short}`, `Made: ${new Date().toISOString().slice(0, 10)}`, '',
            'To bring the key back: open https://send.sgit.ai/keys/ and choose "I have a backup of my key".', 'Then give it this file, and type the words.', '', sealed, ''].join('\n'), `send-key-backup-${short.slice(7)}.txt`)
        kept(); made.sealed = sealed; $('keep-on-send').disabled = false; $('says-keep').textContent = ''; $('says-backup').textContent = 'Saved. Look that the file is there, and that you have the words.'
    } catch { if (mine === round) $('says-backup').textContent = 'The backup could not be made. Show the private key, and save it as a file.' }
    finally { $('save-backup').disabled = false }
}

function again() {
    if (made && !made.saved && !sure('You did not save this private key. Make another one, and lose this one?')) return
    clear(); $('make').focus()
}

$('make').addEventListener('click', make)
$('again').addEventListener('click', again)
$('copy-public').addEventListener('click', () => copy(made.publicPem, $('says-public'), $('public'), 'Copied. Paste it anywhere: it is not secret.'))
$('save-public').addEventListener('click', () => { save(made.publicPem, nameOf('public')); say($('says-public'), 'Saved.') })
$('show').addEventListener('click', reveal)
$('copy-private').addEventListener('click', () => copy($('private').textContent, $('says-private'), $('private'), 'Copied. It is on your clipboard, and it is not encrypted. Put it in a safe place, and then copy something else.'))
$('save-private').addEventListener('click', () => { save($('private').textContent, nameOf('private')); kept(); say($('says-private'), 'Saved. The file is not encrypted. Look that it is there, and keep it in a safe place.') })
$('to-backup').addEventListener('click', () => { const on = $('backup').hidden; show($('backup'), on); $('to-backup').setAttribute('aria-expanded', String(on)) })
$('save-backup').addEventListener('click', backup)
/** "Keep it on Send" (#415): the backup that was saved goes on to /keys/, encrypted, as the note of this tab (hand-on.mjs). Keys asks for the words. */
$('keep-on-send').addEventListener('click', async () => {
    if (!made?.sealed) return
    $('keep-on-send').disabled = true
    try { if (!(await import('./hand-on.mjs')).toKeys(made.sealed)) throw new Error('no note') } catch { $('keep-on-send').disabled = false; $('says-keep').textContent = 'This browser keeps no note for the next page. On Keys choose "I have a backup of my key", and give it the file.' }
})
leaving(clear, clear)
clear()

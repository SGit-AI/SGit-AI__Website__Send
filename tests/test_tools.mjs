/* test_tools.mjs: /tools/, in Chromium: a password, a passphrase, a key pair, and reading a key.
 *
 *   node --test tests/test_tools.mjs
 *
 * It needs openssl and ssh-keygen, which are on every machine that we use, and asks sgit too when it is there. Every key is made while the
 * test runs, and none is written down. PART=make, keys or look runs one part. AXE and SHOTS as in browser.mjs. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, WWW, WAIT, send, origin, browser, start, end, visitor, says, saved, look, go, lockSecret, toSend, picture, openText } from './browser.mjs'
import { below, KINDS, ALIKE, alphabets, password, passwords, bits, howLong, strength } from '../website/assets/tools/chance.mjs'
import { v4, v7, shape, make as uuids } from '../website/assets/tools/ids.mjs'
import { DRAWINGS } from '../website/assets/secret/drawn/index.mjs'
import { parts } from './stop.mjs'

const TOOLS = ['photo-data', 'see-inside', 'smaller-photo', 'cover-part-of-a-picture', 'crop-a-photo', 'password', 'passphrase', 'key-pair', 'read-a-key', 'uuid', 'cards'], { skip } = parts('make', 'keys', 'look', 'uuid', 'hand', 'cards')
const { WORDS } = await import(path.join(path.resolve(process.env.SEND_API ?? path.join(ROOT, '..', 'SGit-AI__Website__Send__API')), 'releases', JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')).release, 'send/send-words.js'))
let folder
before(async () => { await start(); folder = await mkdtemp(path.join(tmpdir(), 'send-tools-')) })
after(async () => { await end(); if (folder) await rm(folder, { recursive: true }) })
const run = (command, args, input) => execFileSync(command, args, { input, stdio: ['pipe', 'pipe', 'ignore'] })
const put = async (name, body) => { const f = path.join(folder, name); await writeFile(f, body, { mode: 0o600 }); return f }

/** One tool, when its code runs. */
async function tool(name, options) {
    const v = await visitor(options), { page } = v
    v.leaves = 0; page.on('dialog', d => { if (d.type() === 'beforeunload') v.leaves++ })
    await go(page, `/tools/${name}/`); await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }); return v
}
const text = (page, id) => page.locator('#' + id).textContent()
/** Everything that a page could leave behind or give away. */
const traces = page => page.evaluate(async () => JSON.stringify([location.href, history.length, history.state, document.title, name, { ...localStorage }, { ...sessionStorage }, document.cookie, (await indexedDB.databases()).length, (await caches.keys()).length]))
/** From here on there is no internet: whatever the page asks for fails, and is counted. */
async function offline(v) { await v.page.waitForLoadState('networkidle'); await v.context.setOffline(true); v.sent.length = 0; v.before = await traces(v.page) }
async function quiet(v, ...made) {
    assert.deepEqual(v.sent.filter(s => !/^GET blob:/.test(s)), [], 'a request'); assert.deepEqual(v.faults, []); assert.equal(await traces(v.page), v.before, 'something was left behind')
    const said = v.said.join('\n') + await v.page.title() + v.page.url() + (await v.page.$$eval('a[href]', a => a.map(x => x.href).join('\n')))
    for (const m of made) assert.ok(m.length > 3 && !said.includes(m), 'what was made is in the console, the title, the address or a link')
}
/** Of what a screen reader says by itself, how many places hold this text. */
const heard = (page, words) => page.evaluate(w => [...document.querySelectorAll('output, [role=status], [role=alert], [aria-live]')].filter(e => e.textContent.includes(w)).length, words)
/** How far a count is from an even spread, in standard deviations of chi-squared. Below 5 for anything that is even. */
const uneven = counts => { const mean = counts.reduce((a, b) => a + b) / counts.length, k = counts.length - 1; return (counts.reduce((s, c) => s + (c - mean) ** 2 / mean, 0) - k) / Math.sqrt(2 * k) }
const every = (alphabet, length) => length ? every(alphabet, length - 1).flatMap(s => [...alphabet].map(c => s + c)) : ['']

describe('make: a password and a passphrase', { skip: skip('make') }, () => {
    test('below(n): what lies above the last whole multiple of n is drawn again, and the spread is even', () => {
        for (const n of [3, 10, 77, 320, 2 ** 31 + 1]) {
            const top = Math.floor(2 ** 32 / n) * n, give = [2 ** 32 - 1, top, top - 1]; let asked = 0
            assert.equal(below(n, a => { a[0] = give[asked++] }), n - 1); assert.equal(asked, top === 2 ** 32 ? 1 : 3, String(n))
        }
        const counts = Array(77).fill(0); for (let i = 0; i < 77 * 3000; i++) counts[below(77)]++
        assert.ok(Math.abs(uneven(counts)) < 5, String(uneven(counts))); assert.ok(uneven(counts.map((c, i) => i < 8 ? c * 1.1 : c)) > 5, 'the measure sees ten percent too many of eight'); for (const n of [0, 1.5, 2 ** 32 + 1, NaN]) assert.throws(() => below(n), RangeError)
    })
    test('each character of a password is equally likely, at every place', () => {
        const all = [KINDS.small, KINDS.capital, KINDS.digit, KINDS.sign], one = Array(26).fill(0), first = Array(26).fill(0)
        for (let i = 0; i < 6000; i++) { const p = password(20, all); assert.equal(p.length, 20); for (const s of all) assert.ok([...p].some(c => s.includes(c))); [...p].forEach((c, at) => { const k = KINDS.small.indexOf(c); if (k >= 0) { one[k]++; if (at < 4) first[k]++ } }) }
        assert.ok(Math.abs(uneven(one)) < 5 && Math.abs(uneven(first)) < 5, `${uneven(one)} ${uneven(first)}`)
    })
    test('one of each kind is in it, every password that fits is equally likely, and the count is exact', () => {
        const sets = ['ab', 'C', '12'], fit = new Map(every('abC12', 4).filter(p => sets.every(s => [...p].some(c => s.includes(c)))).map(p => [p, 0]))
        assert.equal(passwords(4, sets), BigInt(fit.size)); for (const [n, s] of [[1, ['ab']], [3, ['ab', 'C']], [3, sets], [5, ['a', 'b', 'c', 'd']]]) assert.equal(passwords(n, s), BigInt(every(s.join(''), n).filter(p => s.every(k => [...p].some(c => k.includes(c)))).length), s.join())
        for (let i = 0; i < fit.size * 300; i++) { const p = password(4, sets); assert.ok(fit.has(p), p); fit.set(p, fit.get(p) + 1) }
        assert.ok(Math.abs(uneven([...fit.values()])) < 5, String(uneven([...fit.values()]))); assert.throws(() => password(2, sets), RangeError)
    })
    test('the bits are log2 of that count, and the words say it without promising more', () => {
        for (const [n, want] of [[1n, 0], [2n, 1], [1024n, 10], [2n ** 700n, 700], [320n ** 6n, 6 * Math.log2(320)]]) assert.ok(Math.abs(bits(n) - want) < 1e-9, String(n))
        assert.deepEqual([[2n], [10n ** 14n], [320n ** 6n], [10n ** 40n]].map(([n]) => howLong(n)), ['less than a second', 'about 50 seconds', 'about 9 minutes', 'longer than the universe is old'])
        assert.match(strength(320n ** 6n, 'passphrase', '').use, /^Good where each guess is slow[\s\S]*Too weak for what somebody can copy/); assert.match(strength(320n ** 4n, 'passphrase', '').use, /^Weak/); assert.equal(strength(320n ** 10n, 'passphrase', '').level, 'strong')
    })
    test('/tools/password/: one is there at once; the length, the kinds, a new one, copy; and the number follows the choices', async () => {
        const v = await tool('password'), { page } = v, made = () => text(page, 'made'), seen = new Set(); await offline(v)
        const fits = async (length, kinds) => { const p = await made(); assert.equal(p.length, length); seen.add(p); const sets = alphabets(kinds, await page.isChecked('#alike')); for (const c of p) assert.ok(sets.join('').includes(c), c); for (const s of sets) assert.ok([...p].some(c => s.includes(c))); assert.equal(await text(page, 'bits'), `About ${Math.round(bits(passwords(length, sets)))} bits`); return p }
        const all = Object.keys(KINDS), first = await fits(20, all); assert.equal(await text(page, 'bits'), 'About 125 bits'); assert.equal(await heard(page, first), 1, 'heard once')
        await page.click('#another'); await fits(20, all); await page.getByRole('button', { name: 'One longer' }).click(); await fits(21, all); await page.getByRole('button', { name: 'One shorter' }).click(); await fits(20, all)
        await page.fill('#length', '32'); await fits(32, all); await page.fill('#length', '2'); await fits(32, all); await page.press('#length', 'Tab'); await fits(4, all); assert.match(await text(page, 'use'), /^Weak/); await page.fill('#length', '900'); await page.press('#length', 'Tab'); await fits(100, all); await page.fill('#length', ''); await page.press('#length', 'Tab'); assert.equal(await page.inputValue('#length'), '100')
        await page.fill('#length', '12'); await page.check('#alike'); await fits(12, all); for (const c of ALIKE) assert.ok(!alphabets(all, true).join('').includes(c))
        for (const k of ['small', 'capital', 'sign']) await page.uncheck(`input[value=${k}]`); await fits(12, ['digit']); await page.click('input[value=digit]'); await says(page, '#says', /One kind has to stay/); assert.ok(await page.isChecked('input[value=digit]')); await fits(12, ['digit'])
        const last = await made(); await page.click('#copy'); await says(page, '#says', /^Copied\./); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), last); assert.equal(await heard(page, last), 1)
        await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('no') } }); await page.click('#copy'); await says(page, '#says', /did not let us copy/); assert.equal(await page.evaluate(() => getSelection().toString()), last)
        assert.ok(seen.size >= 9, 'each one is new'); await quiet(v, ...seen)
    })
    test('/tools/passphrase/: the words are from the list, the strength is from its real length, and nothing between them loses nothing', async () => {
        assert.equal(WORDS.length, 320); assert.deepEqual(WORDS.filter(w => WORDS.some(x => x !== w && x.startsWith(w))), [], 'no word starts with another, so words with nothing between them can be told apart')
        const v = await tool('passphrase'), { page } = v, seen = []; await offline(v)
        const words = async (n, between) => { const t = await text(page, 'made'), w = between ? t.split(between) : t.match(new RegExp(WORDS.join('|'), 'g')); assert.equal(w.length, n, t); for (const x of w) assert.ok(WORDS.includes(x), x); assert.equal(w.join(between), t); seen.push(t); return w }
        const six = await words(6, ' '); assert.equal(await text(page, 'bits'), 'About 50 bits'); assert.match(await text(page, 'why'), /on average, about 9 minutes/); assert.match(await text(page, 'use'), /Too weak for what somebody can copy[\s\S]*password manager/); assert.equal(await heard(page, six.join(' ')), 1)
        for (const [value, sign] of [['hyphen', '-'], ['stop', '.'], ['none', ''], ['space', ' ']]) { await page.check(`input[value=${value}]`); assert.deepEqual(await words(6, sign), six, 'the same words') }
        await page.click('#another'); assert.notDeepEqual(await words(6, ' '), six); for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'One word more' }).click(); await words(10, ' '); assert.equal(await text(page, 'bits'), 'About 83 bits'); assert.match(await text(page, 'use'), /^Good also for/)
        await page.fill('#count', '3'); await words(3, ' '); assert.match(await text(page, 'use'), /^Weak/); await page.click('#copy'); await says(page, '#says', /^Copied\./); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), seen.at(-1)); await quiet(v, ...seen)
    })
    test('coming back to a page after leaving it: the old one is gone', async () => {
        for (const name of ['password', 'passphrase']) { const { page } = await tool(name), old = await text(page, 'made'); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide'))); assert.equal(await text(page, 'made'), ''); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); const now = await text(page, 'made'); assert.ok(now && now !== old) }
    })
    test('the policy of each page is the strict one, and the browser refuses to send', async () => {
        for (const p of ['', ...TOOLS.map(t => t + '/')]) {
            const html = await readFile(path.join(WWW, 'tools', p, 'index.html'), 'utf8'), rule = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1]; assert.match(rule, /^default-src (&#x27;|')none/); assert.doesNotMatch(rule, /connect-src|unsafe|\*/); const inline = [...html.matchAll(/<script(?![^>]*src=)(?! type="importmap")[^>]*>([^]*?)<\/script>/g)]; assert.equal(inline.length, 1); assert.ok(rule.includes(`sha256-${createHash('sha256').update(inline[0][1]).digest('base64')}`), p)
            const { page, faults } = await visitor({ refuses: /\/icon/ }); await go(page, '/tools/' + p); assert.equal(await page.evaluate(() => fetch('/icon').then(() => 'sent', () => 'refused')), 'refused'); assert.ok(faults.some(f => /Content Security Policy/.test(f)))
        }
    })
    test('a page that does not load its code says so, and a page inside another page does not work', async () => {
        const v = await visitor(); await v.context.route('https://api.send.sgit.ai/**', r => r.abort()); await v.context.route('**/api/v0.1.3/**', r => r.abort()); await go(v.page, '/tools/passphrase/'); await says(v.page, '[data-tool]', /This page did not load[\s\S]*Nothing was made/)          // the API is aborted wherever it is served from
        const { page } = await visitor(); await go(page, '/learn/'); await page.evaluate(src => { const f = document.createElement('iframe'); f.src = src; document.body.append(f) }, origin + '/tools/key-pair/'); await page.frameLocator('iframe').getByText('Open this page on its own').waitFor(); assert.equal(await page.frameLocator('iframe').locator('#make').count(), 0)
    })
})

const print = der => run('openssl', ['dgst', '-sha256', '-r'], der).toString().split(' ')[0]
const derOf = pem => run('openssl', ['pkey', '-pubin', '-outform', 'DER'], pem)
async function makePair(page, kind) { if (kind) await page.check(`input[value=${kind}]`); await page.click('#make'); await page.waitForSelector('#result:not([hidden])', { timeout: WAIT }) }

describe('keys: a key pair, and reading a key', { skip: skip('keys') }, () => {
    test('a key pair for encryption, with the internet off: both halves, the files, the fingerprint; openssl and sgit read it, and it opens what Send encrypted for it', async () => {
        const v = await tool('key-pair'), { page } = v; await offline(v); await makePair(page)
        const pub = await text(page, 'public'), short = await text(page, 'short'), long = await text(page, 'long'); assert.match(pub, /^-----BEGIN PUBLIC KEY-----\n/); assert.equal(await page.evaluate(() => document.activeElement.id), 'ready')
        assert.ok(!/PRIVATE KEY-----/.test(await page.content()), 'the private key is not on the page before the press'); assert.ok(await page.isHidden('#open-key'))
        const all = print(derOf(pub)); assert.equal(short, 'sha256:' + all.slice(0, 16)); assert.equal(long.replace(/ /g, ''), all.slice(0, 32)); const read = await send.keys.readPublicKey(pub); assert.equal(read.fingerprint, short); assert.equal(await send.keys.compareText(read.publicKey), long)
        await page.click('#copy-public'); await says(page, '#says-public', /^Copied/); assert.equal((await page.evaluate(() => navigator.clipboard.readText())), pub); const publicFile = await saved(page, () => page.click('#save-public')); assert.equal(publicFile.body.toString(), pub); assert.equal(publicFile.name, `public-key-${short.slice(7)}.pem`)
        await page.click('#show'); await page.waitForSelector('#open-key:not([hidden])'); const pem = await text(page, 'private'); assert.match(pem, /^-----BEGIN PRIVATE\sKEY-----\n/); assert.equal(await heard(page, pem.slice(40, 90)), 0, 'not read aloud'); await page.click('#copy-private'); await says(page, '#says-private', /not encrypted/); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), pem)
        const privateFile = await saved(page, () => page.click('#save-private')); assert.equal(privateFile.body.toString(), pem); await page.click('#show'); assert.equal(await text(page, 'private'), ''); await quiet(v, pem.slice(40, 90), pub.slice(40, 90))
        // openssl takes both halves, and they belong together
        assert.match(run('openssl', ['pkey', '-check', '-noout'], pem).toString(), /Key is valid/); assert.deepEqual(run('openssl', ['pkey', '-pubout', '-outform', 'DER'], pem), derOf(pub)); assert.match(run('openssl', ['pkey', '-pubin', '-text', '-noout'], pub).toString(), /4096 bit/)
        // what Send locks for it, it opens; another key does not
        const sealed = await send.secret.seal({ text: 'tulip-ladder-42', opens: 'person', to: read.publicKey, endsAt: null }), { privateKey } = await send.keys.importPrivateKey(pem); assert.equal((await send.secret.open(sealed, { privateKey })).text, 'tulip-ladder-42'); await assert.rejects(send.secret.open(sealed, { privateKey: (await send.keys.makeKeyPair()).privateKey }))
        // sgit, when it is there: it locks for the public file, and its own code opens that with the private file
        if (!spawnSync('sgit', ['--version']).error) {
            const env = { ...process.env, HOME: folder, PYTHONUSERBASE: process.env.PYTHONUSERBASE ?? path.join(process.env.HOME, '.local') }, bundle = await put('bundle.json', JSON.stringify({ encrypt: pub, label: 'made-up' })), plain = await put('plain.txt', 'tulip-ladder-42'), sgit = (...a) => execFileSync('sgit', ['pki', ...a], { env, stdio: ['ignore', 'pipe', 'pipe'] }).toString()
            assert.ok(sgit('import', bundle).includes(short)); sgit('encrypt', plain, '--recipient', short); await put('pair.pem', pem)
            const got = spawnSync('python3', ['-c', 'import sys,glob\nfrom sgit_ai.crypto.PKI__Crypto import PKI__Crypto as P\nd=sys.argv[1]; f=[x for x in glob.glob(d+"/plain.txt*") if not x.endswith(".txt")][0]\np=P(); print(p.hybrid_decrypt(p.import_private_key_pem(open(d+"/pair.pem").read()), open(f).read())["plaintext"],end="")', folder], { env: process.env }); assert.equal(got.stdout.toString(), 'tulip-ladder-42', got.stderr.toString())
            v.sgit = true
        }
        console.log(v.sgit ? 'sgit read the keys too' : 'sgit is not on this machine: openssl alone read the keys')
    })
    test('the encrypted backup goes into /keys/, and what somebody encrypts on /send/ for that key opens there', async () => {
        const v = await tool('key-pair'), { page } = v; await makePair(page); const short = await text(page, 'short'), pub = await text(page, 'public'); await page.click('#to-backup'); const words = await text(page, 'words'); assert.equal(words.split(' ').length, 8); for (const w of words.split(' ')) assert.ok(WORDS.includes(w))
        assert.ok(await page.isDisabled('#keep-on-send'), 'not before the backup is saved'); const file = await saved(page, () => page.click('#save-backup')); await says(page, '#says-backup', /^Saved/); assert.equal(file.name, `send-key-backup-${short.slice(7)}.txt`); const inside = file.body.toString(); assert.ok(inside.includes(short) && !inside.includes(words) && !words.split(' ').slice(0, 3).every(w => inside.includes(w)) && !/PRIVATE KEY/.test(inside))
        await page.click('#keep-on-send'); await page.waitForURL(/\/keys\/$/, { timeout: WAIT }); assert.equal(v.leaves, 0, 'saved, so nobody asks')          // one press, and the backup goes on encrypted, as the note of this tab (#415)
        await page.waitForSelector('#from-tool #backup-phrase', { timeout: WAIT }); assert.equal(await page.locator('#backup-file').count(), 0, 'no file is asked for'); assert.equal(await page.evaluate(() => sessionStorage.getItem('send.sgit.ai.pass-on')), null, 'the note was read once')
        await page.fill('#backup-phrase', words); await page.getByRole('button', { name: 'Bring my key back' }).click(); await says(page, '#my-key', new RegExp(short)); const receive = await page.textContent('#receive-key'); assert.ok(receive.startsWith('to.'))
        const other = await visitor(); await toSend(other.page, '#' + receive); const locked = await lockSecret(other.page, 'tulip-ladder-42'); await openText(page, locked); await says(page, '#secret-text', /tulip-ladder-42/); assert.equal((await send.keys.readPublicKey(receive)).fingerprint, (await send.keys.readPublicKey(pub)).fingerprint)
    })
    test('the browser asks before an unsaved private key is lost, and not after it is saved; making another one asks too', async () => {
        const v = await tool('key-pair'), { page } = v; await page.check('input[value=sign]'); await go(page, '/tools/key-pair/'); assert.equal(v.leaves, 0, 'nothing made yet'); await page.waitForSelector('[data-tool]:not([hidden])')
        await makePair(page, 'sign'); const first = await text(page, 'short'); v.accept = false; await page.click('#again'); assert.match(v.asked, /did not save this private key/); assert.ok(!v.asked.includes(first.slice(7))); assert.equal(await text(page, 'short'), first); await page.evaluate(() => { location.href = '/tools/' }).catch(() => {}); await page.waitForTimeout(300); assert.equal(v.leaves, 1); assert.ok(page.url().endsWith('/key-pair/'))
        v.accept = true; await page.click('#show'); await saved(page, () => page.click('#save-private')); await says(page, '#says-private', /^Saved/); v.asked = ''; await page.click('#again'); assert.equal(v.asked, ''); assert.ok(await page.isVisible('#make')); for (const id of ['public', 'private', 'words', 'short', 'long']) assert.equal(await text(page, id), '', id)
        await makePair(page, 'sign'); assert.notEqual(await text(page, 'short'), first); await page.goto(origin + '/tools/'); assert.equal(v.leaves, 2)
    })
    test('a key pair for signing: what it signs, openssl confirms, and the page does not send it to /keys/', async () => {
        const v = await tool('key-pair'), { page } = v; await offline(v); await makePair(page, 'sign'); const pub = await text(page, 'public'); await page.click('#show'); await page.waitForSelector('#open-key:not([hidden])'); const pem = await text(page, 'private')
        const files = [await put('sign.pem', pem), await put('sign-pub.pem', pub), await put('text.txt', 'a made-up text'), path.join(folder, 'text.sig')]; run('openssl', ['dgst', '-sha256', '-sign', files[0], '-out', files[3], files[2]]); assert.match(run('openssl', ['dgst', '-sha256', '-verify', files[1], '-signature', files[3], files[2]]).toString(), /Verified OK/)
        assert.match(run('openssl', ['pkey', '-pubin', '-text', '-noout'], pub).toString(), /P-256/); assert.equal(await text(page, 'short'), 'sha256:' + print(derOf(pub)).slice(0, 16)); assert.ok(await page.isHidden('#to-backup')); assert.equal(await page.getByRole('link', { name: 'Use it on Send' }).count(), 0); await quiet(v, pem.slice(30, 80))
    })
    /** One key in every form that the page says it reads. */
    async function forms() {
        const pair = await send.keys.makeKeyPair(), pub = await send.keys.publicKeyPem(pair.publicKey), pem = await send.keys.privateKeyPem(pair.privateKey), f = await put('ssh.pub.pem', pub), short = await send.keys.publicKeyText(pair.publicKey)
        return { pub, pem, pair, print: await send.keys.fingerprint(pair.publicKey), long: await send.keys.compareText(pair.publicKey), der: derOf(pub), short, all: { 'a PEM block': pub, 'a PEM block of the older kind': run('openssl', ['rsa', '-pubin', '-RSAPublicKey_out'], pub).toString(), 'a line of OpenSSH': run('ssh-keygen', ['-i', '-m', 'PKCS8', '-f', f]).toString().trim() + ' somebody@made-up.example', 'a JWK': JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey)), 'the file of sgit': JSON.stringify({ encrypt: pub }), 'a link of Send': `https://send.sgit.ai/send/#${short}`, 'base64 alone': derOf(pub).toString('base64') } }
    }
    test('one key in every form has one fingerprint and is the same key; another one is not; with the internet off', async () => {
        const f = await forms(), v = await tool('read-a-key'), { page } = v; await offline(v)
        for (const [name, form] of Object.entries(f.all)) { await page.fill('#one-text', form); await says(page, '#one-says', new RegExp(f.print)).catch(e => { throw new Error(name + ': ' + e.message) }); const t = await page.innerText('#one-says'); assert.match(t, /Public key, RSA[\s\S]*4096 bits/, name); assert.ok(t.includes(f.long), name); assert.ok(!t.includes('somebody@')); await page.fill('#two-text', f.pub); await says(page, '#verdict', /^The same key$/); assert.ok(await page.isVisible('#on-send')); await page.fill('#two-text', '') }
        await page.fill('#one-text', f.all['a line of OpenSSH']); await says(page, '#one-says', new RegExp(run('ssh-keygen', ['-l', '-f', await put('line.pub', f.all['a line of OpenSSH'])]).toString().split(' ')[1].replace(/[+/]/g, '\\$&')))
        const other = run('openssl', ['genpkey', '-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:2048']), otherPub = run('openssl', ['pkey', '-pubout'], other).toString(); await page.fill('#two-text', otherPub); await says(page, '#verdict', /^Two different keys$/); await says(page, '#two-says', /2048 bits/)
        for (const file of [{ name: 'k.der', mimeType: 'application/octet-stream', buffer: f.der }, { name: 'k.pem', mimeType: 'application/x-pem-file', buffer: Buffer.from(f.pub) }]) { await page.click('#empty'); await page.setInputFiles('#one-file', file); await says(page, '#one-says', new RegExp(f.print)) }
        await page.fill('#one-text', otherPub); await says(page, '#one-says', /2048 bits/); assert.ok(await page.isHidden('#on-send')); await quiet(v, f.print.slice(7), f.long)
    })
    test('keys of other kinds: the kind, the size, and the fingerprint that openssl and ssh-keygen say', async () => {
        const { page } = await tool('read-a-key')
        for (const [args, kind, size] of [[['EC', '-pkeyopt', 'ec_paramgen_curve:P-256'], 'P-256', '256'], [['EC', '-pkeyopt', 'ec_paramgen_curve:P-384'], 'P-384', '384'], [['EC', '-pkeyopt', 'ec_paramgen_curve:P-521'], 'P-521', '521'], [['EC', '-pkeyopt', 'ec_paramgen_curve:secp256k1'], 'secp256k1', '256'], [['ED25519'], 'Ed25519, for signing', '256'], [['X25519'], 'X25519, for encryption', '256']]) {
            const pub = run('openssl', ['pkey', '-pubout'], run('openssl', ['genpkey', '-algorithm', ...args])).toString(); await page.fill('#one-text', pub); await says(page, '#one-says', new RegExp(`${kind}[\\s\\S]*${size} bits[\\s\\S]*sha256:${print(derOf(pub)).slice(0, 16)}`)); assert.ok(await page.isHidden('#on-send'))
        }
        for (const [type, more, kind] of [['ed25519', [], 'Ed25519'], ['ecdsa', ['-b', '384'], 'P-384']]) { const at = path.join(folder, 'id_' + type); run('ssh-keygen', ['-q', '-t', type, ...more, '-N', '', '-f', at]); await page.fill('#one-text', await readFile(at + '.pub', 'utf8')); await says(page, '#one-says', new RegExp(kind)); assert.ok((await page.innerText('#one-says')).includes(run('ssh-keygen', ['-l', '-f', at + '.pub']).toString().split(' ')[1])); await page.fill('#two-text', await readFile(at, 'utf8')); await says(page, '#two-says', /PRIVATE key[\s\S]*cannot show its public half/); assert.equal(await page.inputValue('#two-text'), ''); assert.equal(await text(page, 'verdict'), '') }
    })
    test('a picture: the card of a public key that /keys/ makes, a QR code of the link, and a private one', async () => {
        const f = await forms(), v = await tool('read-a-key'), { page } = v
        const png = async (draw, arg) => Buffer.from(await (async () => { const p = (await visitor()).page; await go(p, '/learn/'); return p.evaluate(draw, arg) })(), 'base64')
        const card = await png(async ([text, print]) => { const [papers, { toBytes }] = await Promise.all([import('/assets/secret/papers.mjs'), import('/assets/secret/carry.mjs')]), c = document.createElement('canvas'); papers.drawPublic(c, { bytes: toBytes(text), print }); return c.toDataURL().split(',')[1] }, [f.short, f.print])
        const code = await png(async link => { const { modules } = await import('/api/v0.1.3/send/send-qr.js'), m = modules(link, { ecc: 'L' }), c = document.createElement('canvas'), k = 6; c.width = c.height = (m.size + 8) * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.width); x.fillStyle = '#000'; for (let r = 0; r < m.size; r++) for (let q = 0; q < m.size; q++) if (m.dark(r, q)) x.fillRect((q + 4) * k, (r + 4) * k, k, k); return c.toDataURL().split(',')[1] }, f.all['a link of Send'])
        const secret = await png(async text => { const [papers, { toBytes }] = await Promise.all([import('/assets/secret/papers.mjs'), import('/assets/secret/carry.mjs')]), c = document.createElement('canvas'); papers.drawPublic(c, { bytes: toBytes(text), print: 'sha256:0000000000000000' }); return c.toDataURL().split(',')[1] }, await send.keys.privateKeyText(f.pair.privateKey))
        await offline(v); await page.setInputFiles('#one-file', picture(card)); await says(page, '#one-says', new RegExp(f.print)); await page.setInputFiles('#two-file', picture(code)); await says(page, '#two-says', new RegExp(f.print)); await says(page, '#verdict', /^The same key$/)
        await page.setInputFiles('#two-file', picture(secret)); await says(page, '#two-says', new RegExp(`PRIVATE key[\\s\\S]*${f.print}`)); await says(page, '#verdict', /two halves/)
        await page.setInputFiles('#two-file', picture(Buffer.from('89504e470d0a1a0a00', 'hex'))); await says(page, '#two-says', /could not be read/); await quiet(v, f.print.slice(7))
    })
    test('a private key does not stay: pasted, typed or as a file it is gone at once, and only the fingerprint of its public half is shown', async () => {
        const f = await forms(), v = await tool('read-a-key'), { page } = v; await offline(v); const pkcs1 = run('openssl', ['pkey', '-traditional'], f.pem).toString(), locked = run('openssl', ['pkcs8', '-topk8', '-passout', 'pass:made-up', '-scrypt'], f.pem).toString(); assert.match(pkcs1, /BEGIN RSA PRIVATE/)
        const jwk = JSON.stringify(await crypto.subtle.exportKey('jwk', f.pair.privateKey)), bare = f.pem.replace(/-----[^-]+-----/g, '').trim(), body = f.pem.slice(200, 240), gone = async at => { assert.equal(await page.inputValue('#one-text'), '', at); const all = await page.evaluate(() => document.documentElement.outerHTML + [...document.querySelectorAll('textarea, input')].map(x => x.value).join()); assert.ok(!all.includes(body), at) }
        for (const [name, key, half] of [['PKCS #8', f.pem, 1], ['PKCS #1', pkcs1, 1], ['the short form', await send.keys.privateKeyText(f.pair.privateKey), 1], ['base64 alone', bare, 1], ['one that is encrypted', locked, 0], ['a JWK', jwk, 0], ['cut', f.pem.slice(0, 900), 0]]) {
            await page.click('#empty'); await page.focus('#one-text'); await page.evaluate(k => { const data = new DataTransfer(); data.setData('text/plain', k); const e = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }); window.stopped = !document.querySelector('#one-text').dispatchEvent(e) }, key); assert.ok(await page.evaluate(() => window.stopped), name + ': it does not get into the box')
            await says(page, '#one-says', half ? new RegExp(`That is a PRIVATE key[\\s\\S]*Public half of a private key, RSA[\\s\\S]*${f.print}`) : /That is a PRIVATE key[\s\S]*cannot show its public half/); await gone(name)
            await page.click('#empty'); await page.fill('#one-text', key); await gone(name + ', typed'); await says(page, '#one-says', /That is a PRIVATE key/); await gone(name)
        }
        await page.setInputFiles('#one-file', { name: 'x.pem', mimeType: 'text/plain', buffer: Buffer.from(f.pem) }); await says(page, '#one-says', new RegExp(f.print)); await gone('a file'); await page.setInputFiles('#one-file', { name: 'x.der', mimeType: '', buffer: Buffer.from(bare, 'base64') }); await says(page, '#one-says', new RegExp(f.print)); await gone('a DER file')
        await page.fill('#two-text', f.pub); await says(page, '#verdict', /^The same key: these are its two halves$/); assert.ok(await page.isHidden('#on-send')); await quiet(v, body)
    })
    test('a public half that only stands beside a private key is not believed', async () => {
        const { page } = await tool('read-a-key'), ec = () => run('openssl', ['pkcs8', '-topk8', '-nocrypt', '-outform', 'DER'], run('openssl', ['ecparam', '-name', 'prime256v1', '-genkey', '-noout'])), a = ec(), b = ec(), label = 'PRIVATE KEY', pem = d => `-----BEGIN ${label}-----\n${d.toString('base64')}\n-----END ${label}-----\n`
        await page.fill('#one-text', pem(a)); await says(page, '#one-says', new RegExp('sha256:' + print(run('openssl', ['pkey', '-inform', 'DER', '-pubout', '-outform', 'DER'], a)).slice(0, 16)))
        const mixed = Buffer.concat([a.subarray(0, a.length - 64), b.subarray(b.length - 64)]); await page.fill('#one-text', pem(mixed)); await says(page, '#one-says', /cannot show its public half/); assert.doesNotMatch(await page.innerText('#one-says'), /sha256/)
    })
    test('what is not a whole key is refused in plain words, and never with a piece of it', async () => {
        const f = await forms(), { page } = await tool('read-a-key'), bytes = Buffer.from(f.der), wrap = d => `-----BEGIN PUBLIC KEY-----\n${Buffer.from(d).toString('base64')}\n-----END PUBLIC KEY-----`; const offCurve = Buffer.from(derOf(run('openssl', ['pkey', '-pubout'], run('openssl', ['genpkey', '-algorithm', 'EC', '-pkeyopt', 'ec_paramgen_curve:P-256'])))); offCurve[offCurve.length - 1] ^= 1
        for (const [given, want] of [[f.pub.slice(0, 500), /damaged or incomplete/], [wrap(bytes.subarray(0, 300)), /damaged/], [wrap(Buffer.concat([bytes, Buffer.from([0])])), /damaged/], [wrap(offCurve), /damaged/], [f.short.slice(0, -3) + 'AAA', /damaged/], [f.pub + f.pub, /more than one key/], ['a letter to my aunt', /no key in this/], [f.print, /This is a fingerprint/], [f.long, /This is a fingerprint/], ['-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----', /certificate/], ['-----BEGIN PGP PUBLIC KEY BLOCK-----', /PGP/], [send.secret.toText(await send.secret.seal({ text: 'x', passphrase: 'y', endsAt: null })), /something that Send encrypted/], ['{"kty":', /damaged/], ['{"a":1}', /no key/]]) { await page.fill('#one-text', given); await says(page, '#one-says', want); assert.equal(await page.locator('#one-says dl').count(), 0) }
        await page.setInputFiles('#one-file', { name: 'big.txt', mimeType: 'text/plain', buffer: Buffer.alloc(200000, 65) }); await says(page, '#one-says', /too large/)
    })
})

describe('cards: /tools/cards/ (#525)', { skip: skip('cards') }, () => {
    const unfold = page => page.evaluate(() => { document.getElementById('card-options').open = true })          // the choices that most people never need are folded (#1128)
    const ready = page => page.waitForFunction(() => document.querySelector('#says').textContent === 'Your card is ready.' && !document.querySelector('#save').disabled, null, { timeout: WAIT })
    test('each occasion gives a card with its own words and drawing; what a person wrote stays; and the picture opens on /open/ as a message, with the way to send one back', async () => {
        const v = await tool('cards'), { page } = v; await ready(page); await unfold(page); await offline(v); const drawings = new Set()
        for (const [i, title] of ['Happy New Year!', 'Happy Birthday!', 'Congratulations!', 'Thank you!', 'Good luck!'].entries()) { await page.check(`input[name=event][value="${i}"]`); assert.equal(await page.inputValue('#title'), title); assert.ok((await page.inputValue('#line')).startsWith(title)); drawings.add(await page.locator('input[name=drawing]:checked').inputValue()) }
        assert.equal(drawings.size, 5); await page.fill('#text', 'A slice of cake \u{1F382} for you, Maren.'); await page.check('input[name=event][value="1"]'); assert.equal(await page.inputValue('#text'), 'A slice of cake \u{1F382} for you, Maren.')
        await page.waitForTimeout(500); await ready(page); const file = await saved(page, () => page.click('#save')); assert.equal(file.name, 'a-card-for-you.png'); await quiet(v, 'A slice of cake')
        await page.fill('#text', 'x'.repeat(1401)); await page.waitForFunction(() => /too long/.test(document.querySelector('#says').textContent)); assert.ok(await page.isDisabled('#save')); await page.fill('#text', ''); await page.waitForFunction(() => /Write a message/.test(document.querySelector('#says').textContent)); assert.ok(await page.isDisabled('#copy')); await v.context.close()
        const b = await visitor(); await go(b.page, '/open/'); await b.page.setInputFiles('#open-picture', { name: 'card.png', mimeType: 'image/png', buffer: file.body }); await b.page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await text(b.page, 'read-text'), 'A slice of cake \u{1F382} for you, Maren.')
        assert.equal(await text(b.page, 'read-label'), 'A message for you'); assert.equal(await b.page.getAttribute('#read-next-link', 'href'), '/tools/cards/'); assert.equal(await b.page.innerText('#read-next-link'), 'Make one back'); assert.ok(await b.page.locator('#read-steps').isHidden(), 'one next step (#606)'); assert.doesNotMatch(await b.page.innerText('#read'), /keep passwords|Plain secret|^Secret$/m); await b.context.close()
    })
    test('on a phone the card, its message and the occasions stand on one screen, in that order; the rest is folded; each occasion is a radio button, 44 pixels high, and reached by the arrow keys (#1128)', async () => {
        for (const [at, locale] of [['/tools/cards/', 'en-GB'], ['/pt/tools/cards/', 'pt-PT']]) for (const [width, height] of [[390, 844], [320, 568]]) {
            const v = await visitor({ viewport: { width, height }, locale }), { page } = v; await go(page, at); await page.waitForFunction(() => !document.querySelector('#save').disabled, null, { timeout: WAIT })
            const r = await page.evaluate(() => { const b = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY] }; return { order: ['#events', '#card', '#text', '#save', '#line', '#card-options', '#try'].map(s => b(s)[0]), from: b('#events')[0], line2: b('#text')[0] + 64, bar: document.querySelector('header').getBoundingClientRect().height, low: [...document.querySelectorAll('#events label')].filter(l => l.getBoundingClientRect().height < 44).length, side: document.documentElement.scrollWidth - innerWidth, big: document.querySelector('#card').height / innerHeight } })
            assert.deepEqual([...r.order].sort((a, b) => a - b), r.order); assert.equal(r.low, 0); assert.ok(r.side <= 0); assert.ok(r.big > .4 && r.big < .47, String(r.big)); if (height > 800) assert.ok(r.line2 - r.from <= height - r.bar, `${r.line2 - r.from} in ${height - r.bar}`)
            for (const id of ['title', 'drawings', 'moods', 'modes', 'languages', 'where']) assert.ok(await page.isHidden('#' + id), id)
            await page.focus('input[name=event]:checked'); await page.keyboard.press('ArrowRight'); assert.ok(await page.locator('input[name=event][value="1"]').isChecked()); await page.waitForFunction(() => { const l = document.querySelector('#events label:has(:checked)').getBoundingClientRect(); return l.left >= 0 && l.right <= innerWidth }, null, { timeout: WAIT })
            await page.click('#card-options summary'); assert.ok(await page.isVisible('#title')); await page.locator('input[name=mode][value="1"]').check(); await page.waitForFunction(() => !document.querySelector('#word-box').hidden, null, { timeout: WAIT }); assert.match(await text(page, 'where'), /large words|palavras grandes/); assert.deepEqual(v.faults, []); await v.context.close()
        }
        const v = await visitor({ viewport: { width: 1280, height: 800 } }), { page } = v; await go(page, '/tools/cards/'); await ready(page); await unfold(page); await page.locator('#modes').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); const b = await page.locator('#card').boundingBox(); assert.ok(b.y > 0 && b.y + b.height <= 800, 'on a computer the card stays in sight'); assert.ok(b.x > (await page.locator('#text').boundingBox()).x + 300); await v.context.close()
    })
    test('on a phone the card, the message and the button that shares it stand on one screen, the line that goes along comes next, and after sharing the page says so and where it is opened (#1324)', async () => {
        for (const [at, locale, says] of [['/tools/cards/', 'en-GB', 'Shared. They open it at send.sgit.ai/open/'], ['/pt/tools/cards/', 'pt-PT', JSON.parse(readFileSync(new URL('../website/lang/pt/tools-key-in-card.json', import.meta.url), 'utf8'))['Shared. They open it at send.sgit.ai/open/']]]) {
            const v = await visitor({ viewport: { width: 390, height: 664 }, locale }), { page } = v; await page.addInitScript(() => { navigator.canShare = () => true; navigator.share = async what => { if (window.closed1) throw new DOMException('closed', 'AbortError'); window.went = what.text } })
            await go(page, at); await page.waitForFunction(() => document.querySelector('#share') && !document.querySelector('#share').disabled, null, { timeout: WAIT })
            const r = await page.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(); return { room: innerHeight - document.querySelector('header').getBoundingClientRect().height, all: b('#share').bottom - b('#card').top, line: b('#line').top - b('#copy').bottom, side: document.documentElement.scrollWidth - innerWidth } })
            assert.ok(r.all <= r.room, `${r.all} in ${r.room}`); assert.ok(r.line > 0 && r.line < 80, String(r.line)); assert.ok(r.side <= 0)
            await page.waitForFunction(() => document.querySelector('#says').textContent, null, { timeout: WAIT }); const before = await text(page, 'says'); await page.evaluate(() => { window.closed1 = true }); await page.click('#share'); await page.waitForTimeout(300); assert.equal(await text(page, 'says'), before, 'closed: nothing was shared, and the page does not say so')
            await page.evaluate(() => { window.closed1 = false }); await page.click('#share'); await page.waitForFunction(t => document.querySelector('#says').textContent === t, says, { timeout: WAIT }); assert.equal(await page.evaluate(() => window.went), await page.inputValue('#line')); const file = await saved(page, () => page.click('#save')); assert.deepEqual(v.faults, []); await v.context.close()
            const b = await visitor({ viewport: { width: 390, height: 664 }, locale }); await go(b.page, '/open/'); await b.page.setInputFiles('#open-picture', { name: 'card.png', mimeType: 'image/png', buffer: file.body }); await b.page.waitForSelector('#read-next-link', { state: 'visible', timeout: WAIT }); assert.ok(await b.page.evaluate(() => getComputedStyle(document.querySelector('#read-text')).fontFamily === getComputedStyle(document.querySelector('#read')).fontFamily), 'a greeting is not in the letters of a typewriter, in both languages'); await b.context.close()
        }
    })
    test('on a phone a small copy of the card stays in sight while its colours are chosen, and shows the new ones; no reader opens it, a screen reader does not meet it, and on a computer there is none (#1128)', async () => {
        for (const [at, locale, fold, open, says] of [['/tools/cards/', 'en-GB', '#card-options', async () => {}, /use one line/], ['/pt/tools/cards/', 'pt-PT', '#card-options', async () => {}, /usa uma linha/], ['/pt/', 'pt-PT', '#card-options', page => page.click('[data-make=card]'), /usa uma linha/], ['/use-cases/send-an-invitation/', 'en-GB', '#invitation-options', async () => {}, /use one line/]]) {
            const v = await visitor({ viewport: { width: 390, height: 664 }, locale }), { page } = v, made = () => page.waitForFunction(() => document.querySelector('#card-seen')?.dataset.ready === 'true' && !document.querySelector('#save').disabled, null, { timeout: WAIT }), look = () => page.evaluate(() => document.querySelector('#card-seen canvas').toDataURL())
            await go(page, at); await open(page); await page.waitForSelector('#text', { timeout: WAIT }); await page.fill('#text', 'A made-up greeting'); await made(); assert.ok(await page.isHidden('#card-seen'), 'it is in the fold'); await page.click(`${fold} > summary`)
            await page.locator('#moods input').nth(1).focus(); await page.waitForTimeout(200); const seen = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { top: r('#card-seen').top - r('.sg-header').bottom, bottom: r('#card-seen').bottom, focus: document.activeElement.getBoundingClientRect().top, card: r('#card').bottom, side: document.documentElement.scrollWidth - innerWidth } })
            assert.ok(seen.top >= -1 && seen.bottom <= 220 && seen.focus >= seen.bottom && seen.side <= 0, `${at} ${JSON.stringify(seen)}`)
            const before = await look(); await page.keyboard.press('Space'); await page.locator('#moods input').nth(1).check(); await page.waitForFunction(b => document.querySelector('#card-seen canvas').toDataURL() !== b, before, { timeout: WAIT }); await made()
            assert.equal(await page.evaluate(async () => {
                const [{ readPicture, KINDS }, { loadPicture }] = await Promise.all([import('/assets/secret/kinds/index.mjs'), import('/assets/secret/picture.mjs')]), blob = await new Promise(ok => document.querySelector('#card-seen canvas').toBlob(ok)), p = await loadPicture(blob)
                try { return (await readPicture(p, KINDS))?.length ?? 0 } catch { return 0 } finally { p.close() }
            }), 0, 'it cannot be read'); assert.equal(await page.getAttribute('#card-seen', 'aria-hidden'), 'true')
            await page.locator('input[name=mode][value="1"]').check(); await page.fill('#word', 'A WORD THAT IS FAR TOO LONG'); await page.waitForFunction(w => new RegExp(w).test(document.querySelector('#says').textContent) && new RegExp(w).test(document.querySelector('#card-seen p').textContent), says.source, { timeout: WAIT }); assert.equal(await page.getAttribute('#card-seen', 'data-ready'), 'false')
            await page.setViewportSize({ width: 1280, height: 800 }); assert.ok(await page.isHidden('#card-seen'), 'the card stands beside'); assert.deepEqual(v.faults, []); await v.context.close()
        }
    })
    test('while one types the card stands still: no picture for each letter, never two in one second, and nothing on the page moves (Dinis, 28 December 2026)', async () => {
        const v = await visitor({ viewport: { width: 1280, height: 900 } }), { page } = v; await page.addInitScript(() => { navigator.canShare = () => true; navigator.share = async () => {} }); await go(page, '/tools/cards/'); await ready(page); await page.click('#text')
        await page.evaluate(() => {
            const pic = document.querySelector('#card'), at = () => [pic.getBoundingClientRect().height, ...['#text', '#says', '#share', '#copy', '#save', '#line'].map(s => document.querySelector(s).getBoundingClientRect().top + scrollY)].map(Math.round).join(), first = at(); window.seen = { pictures: [], moved: 0 }
            new MutationObserver(() => { if (pic.src) seen.pictures.push(performance.now()) }).observe(pic, { attributeFilter: ['src'] }); (function each() { if (at() !== first) seen.moved++; requestAnimationFrame(each) })()
        })
        const now = () => page.evaluate(() => ({ ...seen, n: seen.pictures.length })), text0 = 'Hello from the harbour'
        await page.press('#text', 'ControlOrMeta+a'); for (const c of text0) { await page.keyboard.type(c); await page.waitForTimeout(450) }          // slower than the pause of before
        assert.equal((await now()).n, 0, 'no picture while one types'); assert.equal(await page.innerText('#says'), 'Making the card')
        const cover = page.locator('.live-cover'); assert.equal(await cover.count(), 1); assert.deepEqual(await cover.evaluate(c => [c.width > 600, getComputedStyle(c).opacity]), [true, '1'], 'the card from before, as it was')
        assert.equal(await page.evaluate(async () => {          // and no reader takes it for the message
            const [{ readPicture, KINDS }, { loadPicture }] = await Promise.all([import('/assets/secret/kinds/index.mjs'), import('/assets/secret/picture.mjs')]), blob = await new Promise(ok => document.querySelector('.live-cover').toBlob(ok)), p = await loadPicture(blob)
            try { return (await readPicture(p, KINDS))?.length ?? 0 } catch { return 0 } finally { p.close() }
        }), 0, 'it cannot be read')
        await ready(page); await page.waitForFunction(() => !document.querySelector('.live-cover'), null, { timeout: WAIT }); assert.equal((await now()).n, 1, 'one picture, after the last letter')
        for (const i of [1, 2, 3, 4, 0]) { await page.locator('#events label').nth(i).click(); await page.waitForTimeout(300) } await ready(page)          // switches, one after the other
        const { pictures, moved } = await now(); assert.equal(moved, 0, 'nothing moves'); assert.ok(pictures.slice(1).every((t, i) => t - pictures[i] >= 700), `apart: ${pictures.map(Math.round)}`)
        await v.context.close()
    })
    for (const at of ['/tools/cards/', '/pt/tools/cards/']) test(`${at}: a title that was typed stays when the occasion changes and comes back; one that was not follows the occasion (#632)`, async () => {
        const v = await visitor(), { page } = v, mine = { title: 'Harbour 42', text: 'Two boats', line: 'Blue sails' }, press = async i => { await page.focus(`input[name=event][value="${i}"]`); await page.keyboard.press('Space') }, done = () => page.waitForFunction(() => !document.querySelector('#save').disabled, null, { timeout: WAIT })          // in either language
        await go(page, at); await done(); await unfold(page); const given = await page.inputValue('#title'); await press(1); const next = await page.inputValue('#title'); assert.notEqual(next, given, 'an untouched title follows the occasion'); await press(0); assert.equal(await page.inputValue('#title'), given)
        for (const [id, value] of Object.entries(mine)) await page.fill('#' + id, value)
        await press(1); await press(0); for (const [id, value] of Object.entries(mine)) assert.equal(await page.inputValue('#' + id), value, id)
        await page.waitForTimeout(500); await done(); assert.match(await page.getAttribute('#card', 'alt'), /Harbour 42/, 'and the card has it'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('a card in Portuguese: its occasions, the line and every word on the picture; what a person wrote stays; it opens as every other card, in all seven drawings; and a browser in Portuguese begins with it', async () => {
        const PT = JSON.parse(await readFile(path.join(ROOT, 'website/lang/pt/card.json'), 'utf8')), v = await tool('cards'), { page } = v, pt = 'input[name=language][value="1"]', alt = () => page.getAttribute('#card', 'alt'); await ready(page); await unfold(page); assert.equal(await page.inputValue('#title'), 'Happy New Year!'); assert.ok(!v.sent.some(s => /lang\/pt/.test(s)), 'it loads only when it is chosen')
        await page.check(pt); await page.waitForFunction(() => document.querySelector('#title').value === 'Feliz Ano Novo!', null, { timeout: WAIT }); await page.waitForTimeout(100); await ready(page); assert.match(await page.inputValue('#line'), /^Feliz Ano Novo! Há uma mensagem dentro desta imagem\. .*https:\/\/send\.sgit\.ai\/open\/$/); for (const w of Object.values(PT.words)) assert.ok((await alt()).includes(w), w)
        assert.deepEqual(Object.keys(PT.says).sort(), DRAWINGS.map(d => d.id).sort(), 'every drawing has its words'); const theirs = [...(await readFile(path.join(ROOT, 'website/assets/tools/cards.mjs'), 'utf8')).matchAll(/^    \['.+?, '(\w+)', (\d), '/gm)].map(m => [m[1], Number(m[2])]); assert.equal(theirs.length, 6); assert.equal(PT.occasions.length, theirs.length, 'the same occasions in the same order')
        await page.fill('#text', 'Um beijinho, São João \u{1F382}'); await page.fill('#title', 'Bom dia, Maren!'); await page.check('input[name=language][value="0"]'); await page.waitForTimeout(200); assert.equal(await page.inputValue('#title'), 'Bom dia, Maren!'); assert.equal(await page.inputValue('#text'), 'Um beijinho, São João \u{1F382}'); await page.check(pt); await page.waitForTimeout(200)
        for (let i = 0; i < DRAWINGS.length; i++) {
            await page.check(`input[name=drawing][value="${i}"]`); await page.waitForTimeout(100); await ready(page); assert.ok((await alt()).includes(PT.says[DRAWINGS[i].id].join(' ')) && (await alt()).includes('Bom dia, Maren!')); const file = await saved(page, () => page.click('#save')); assert.equal(file.name, 'um-cartao-para-ti.png'); if (process.env.SHOTS) await writeFile(path.join(process.env.SHOTS, `card-pt-${i}.png`), file.body)
            const b = await visitor(); await go(b.page, '/open/'); await b.page.setInputFiles('#open-picture', { name: 'c.png', mimeType: 'image/png', buffer: file.body }); await b.page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await text(b.page, 'read-text'), 'Um beijinho, São João \u{1F382}'); await b.context.close()
        }
        const [friend] = await Promise.all([v.context.waitForEvent('page'), page.click('#try')]); await friend.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await text(friend, 'read-text'), 'Um beijinho, São João \u{1F382}'); assert.deepEqual(v.faults, []); await v.context.close()
        const w = await visitor({ locale: 'pt-PT' }); await go(w.page, '/tools/cards/'); await w.page.waitForFunction(() => document.querySelector('#title').value === 'Feliz Ano Novo!', null, { timeout: WAIT }); assert.ok(await w.page.locator(pt).isChecked()); await w.context.close()
    })
    test('the line at the top can be changed alone: the picture is made again with it', async () => {
        const v = await tool('cards'), { page } = v; await ready(page); await unfold(page); await page.fill('#title', 'For Maren, from the sea'); await page.waitForTimeout(500); await ready(page); assert.match(await page.getAttribute('#card', 'alt'), /For Maren, from the sea/); await v.context.close()
    })
    test('a card with words: in a word and any drawing, and in words alone; it opens on /open/ and with Try it; an empty field takes the word of the occasion; too many letters, too fine a word and too long a message are said; and Portuguese has its own', async () => {
        const v = await tool('cards'), { page } = v, mode = async n => { await page.check(`input[name=mode][value="${n}"]`) }, alt = () => page.getAttribute('#card', 'alt'), again = async () => { await page.waitForTimeout(500); await ready(page) }, year = String(new Date(Date.now() + 183 * 86400000).getFullYear())
        const opens = async (want, name) => { const file = await saved(page, () => page.click('#save')); if (process.env.SHOTS) await writeFile(path.join(process.env.SHOTS, `words-${name}.png`), file.body); const b = await visitor(); await go(b.page, '/open/'); await b.page.setInputFiles('#open-picture', { name: 'c.png', mimeType: 'image/png', buffer: file.body }); await b.page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await text(b.page, 'read-text'), want, name); await b.context.close() }
        await ready(page); await unfold(page); assert.ok(await page.isHidden('#word')); assert.ok(!v.sent.some(s => /drawn\/words/.test(s)), 'the maker of words loads only when it is chosen')
        const said = 'A slice of cake \u{1F382} for you, Maren.'; await page.fill('#text', said); await mode(1); await again(); assert.ok(await page.isVisible('#drawings')); assert.equal(await page.inputValue('#word'), year); assert.match(await alt(), new RegExp(`the words ${year} in large letters, and under them`))
        await page.fill('#word', 'hi maren'); await again(); assert.match(await alt(), /the words HI MAREN in/)
        for (let i = 0; i < DRAWINGS.length; i++) { await page.check(`input[name=drawing][value="${i}"]`); await again(); assert.ok((await alt()).includes(DRAWINGS[i].alt)); await opens(said, `under-${i}`) }
        for (const w of ['Feliz sábado', 'Feliz sábado'.normalize('NFD')]) { await page.fill('#word', w); await again(); assert.match(await alt(), /the words FELIZ SÁBADO in/, 'an accent typed apart is one letter (#929)'); assert.equal(await page.inputValue('#word'), w, 'what was typed stays'); assert.equal(await page.inputValue('#text'), said, 'the message stays') }
        await page.fill('#word', 'Thirteen long'); await page.waitForFunction(() => /up to 12 letters/.test(document.querySelector('#says').textContent), null, { timeout: WAIT }); assert.ok(await page.isDisabled('#save')); await page.fill('#word', 'HI'); await page.fill('#text', 'x'.repeat(1390)); await page.waitForFunction(() => /about \d+ letters too long/.test(document.querySelector('#says').textContent), null, { timeout: WAIT })
        const over = Number(/about (\d+)/.exec(await text(page, 'says'))[1]); await page.fill('#text', 'x'.repeat(1390 - over)); await again(); await opens('x'.repeat(1390 - over), 'full'); await page.fill('#text', said)
        await page.fill('#word', ''); await again(); assert.ok((await alt()).includes(year), 'the word of the occasion'); await mode(2); await page.fill('#word', 'happy\nnew\nyear'); await again(); assert.ok(await page.isHidden('#drawings')); assert.match(await alt(), /the words HAPPY NEW YEAR in large letters, made/); await opens(said, 'alone')
        await page.fill('#word', 'feliz\nsábado'.normalize('NFD')); await again(); assert.match(await alt(), /the words FELIZ SÁBADO in large letters/, 'in words alone too (#929)'); await page.fill('#word', 'happy\nnew\nyear'); await again()
        const [friend] = await Promise.all([v.context.waitForEvent('page'), page.click('#try')]); await friend.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await text(friend, 'read-text'), said); await friend.close()
        const PT = JSON.parse(await readFile(path.join(ROOT, 'website/lang/pt/card.json'), 'utf8')); await page.fill('#word', year); await page.check('input[name=language][value="1"]'); await again(); assert.equal(await page.inputValue('#word'), year); assert.ok((await alt()).includes(PT.alone.join(' '))); await opens(said, 'pt-alone')
        await page.fill('#word', 'Feliz sábado'.normalize('NFD')); await again(); assert.ok((await alt()).includes('FELIZ SÁBADO'), 'and in Portuguese (#929)'); await page.fill('#word', year); await again()
        await mode(1); await page.check('input[name=event][value="4"]'); await again(); assert.ok((await alt()).includes(PT.under.join(' ')) || (await alt()).includes(PT.under[0])); await opens(said, 'pt-under')
        await mode(0); await again(); assert.ok(await page.isHidden('#word')); assert.doesNotMatch(await alt(), /large letters/); await opens(said, 'drawing'); assert.deepEqual(v.faults, []); await v.context.close()
    })
    test('Try it opens the card in a new tab as the friend reads it, and this tab keeps the card and no note', async () => {
        const v = await tool('cards'), { page, context } = v; await ready(page); await page.fill('#text', 'A made-up message for Maren.'); await page.waitForTimeout(500); await ready(page)
        const [friend] = await Promise.all([context.waitForEvent('page'), page.click('#try')]); await friend.waitForSelector('#read:not([hidden])', { timeout: WAIT }); assert.equal(await text(friend, 'read-text'), 'A made-up message for Maren.')
        assert.ok(!friend.url().includes('#') && !friend.url().includes('?')); for (const p of [page, friend]) assert.equal(await p.evaluate(() => sessionStorage.length), 0); assert.equal(await page.inputValue('#text'), 'A made-up message for Maren.'); assert.ok(await page.isEnabled('#save')); await v.context.close()
    })
    test('Copy says what it does: when it works, when the browser refuses, and when it never answers; and a browser that cannot copy a picture shows no such button', async () => {
        for (const [how, want, label] of [['async () => {}', /^Copied\. Paste it/, 'Copied'], ['async () => { throw Error() }', /did not copy it\. Save it/, 'Not copied'], ['() => new Promise(() => {})', /did not copy it\. Save it/, 'Not copied']]) {
            const v = await tool('cards'), { page } = v; await ready(page); await unfold(page); await page.evaluate(how => { navigator.clipboard.write = { 'async () => {}': async () => {}, 'async () => { throw Error() }': async () => { throw Error() }, '() => new Promise(() => {})': () => new Promise(() => {}) }[how] }, how)
            await page.click('#copy'); if (/Promise/.test(how)) await page.waitForFunction(() => document.querySelector('#copy').textContent === 'Copying')
            await page.waitForFunction(l => document.querySelector('#copy').textContent === l, label, { timeout: WAIT }); await page.waitForTimeout(60); assert.match(await text(page, 'says'), want); await page.waitForFunction(() => document.querySelector('#copy').textContent === 'Copy the picture', null, { timeout: WAIT }); await v.context.close()
        }
        const v = await visitor(); await v.context.addInitScript(() => { delete window.ClipboardItem }); await go(v.page, '/tools/cards/'); await ready(v.page); assert.ok(await v.page.isHidden('#copy')); assert.ok(await v.page.isVisible('#save')); await v.context.close()
    })
})

describe('uuid: /tools/uuid/ (#415)', { skip: skip('uuid') }, () => {
    const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    test('the format of RFC 9562, every form, and 100,000 of each with no double; version 7 sorts in the order of making, also in one millisecond and with a clock that goes back', () => {
        for (const [version, form] of [[4, V4], [7, V7]]) { const all = uuids(100000, version, {}); assert.ok(all.every(u => form.test(u)), `version ${version}`); assert.equal(new Set(all).size, 100000, `no double, version ${version}`); if (version === 7) assert.deepEqual([...all].sort(), all, 'sorted as made') }
        const at = Date.now() + 1e6, same = Array.from({ length: 5000 }, () => shape(v7(at))); assert.deepEqual([...same].sort(), same, 'one millisecond, 5,000 of them: they count up, and go on into the next one'); assert.equal(new Set(same).size, 5000)
        const back = [shape(v7(at + 10)), shape(v7(at + 5))]; assert.ok(back[0] < back[1], 'a clock that went back does not break the order')
        const T = at + 1e7; assert.equal(shape(v7(T), { dashes: false }).slice(0, 12), T.toString(16).padStart(12, '0'), 'a version 7 begins with its time in milliseconds')
        const b = Uint8Array.from({ length: 16 }, (_, i) => i * 17); assert.equal(shape(b), '00112233-4455-6677-8899-aabbccddeeff'); assert.equal(shape(b, { dashes: false }), '00112233445566778899aabbccddeeff'); assert.equal(shape(b, { capitals: true, braces: true }), '{00112233-4455-6677-8899-AABBCCDDEEFF}')
        assert.ok(V4.test(shape(v4())))
    })
    test('the page: one at once; 1,000, copied and saved, one on each line; version 7 and the forms; it says that a UUID is not a secret; and it reaches no server', async () => {
        const v = await tool('uuid'), { page } = v; assert.match(await text(page, 'made'), V4); assert.match(await page.innerText('.t-next'), /A UUID is a name, not a secret[^]*Never use one as a password/)
        await offline(v); await page.fill('#count', '1000'); await page.waitForFunction(() => document.querySelector('#made').textContent.split('\n').length === 1000)
        const all = (await text(page, 'made')).split('\n'); assert.equal(new Set(all).size, 1000); assert.ok(all.every(u => V4.test(u)))
        const file = await saved(page, () => page.click('#save')); assert.equal(file.name, 'uuids.txt'); assert.equal(file.body.toString(), all.join('\n') + '\n')
        await page.check('input[name=version][value="7"]'); const seven = (await text(page, 'made')).split('\n'); assert.ok(seven.every(u => V7.test(u))); assert.deepEqual([...seven].sort(), seven)
        await page.fill('#count', '2'); await page.check('#braces'); await page.check('#capitals'); await page.uncheck('#dashes'); assert.ok((await text(page, 'made')).split('\n').every(u => /^\{[0-9A-F]{32}\}$/.test(u)))
        await quiet(v, all[0], seven[0]); await v.context.close()
    })
})
test('a UUID as a star chart: each byte has a star of its own, the same UUID the same chart; another one beside it is compared, and each star that is not the same has a ring (#531)', { skip: skip('uuid') }, async () => {
    const v = await tool('uuid'), { page } = v; await page.waitForLoadState('networkidle'); v.sent.length = 0; assert.ok(await page.isHidden('#stars')); await page.click('#to-stars'); await page.waitForSelector('#stars canvas', { timeout: WAIT }); assert.equal(v.sent.filter(r => /stars\.mjs/.test(r)).length, 1, 'its code comes at the press'); const id = await text(page, 'made')
    assert.ok(await page.evaluate(async () => { const { star } = await import('/assets/tools/stars.mjs'); for (let i = 0; i < 16; i++) if (new Set(Array.from({ length: 256 }, (_, b) => { const s = star(b, i); return [s.x, s.y, s.r].map(n => n.toFixed(4)).join() })).size !== 256) return false; return true }), 'no two bytes have the same star')
    assert.equal(await page.getAttribute('.t-sky', 'aria-label'), `The star chart of ${id}`); const chart = n => page.evaluate(n => document.querySelectorAll('.t-sky')[n].toDataURL(), n), alone = await chart(0), other = id.slice(0, -1) + (id.endsWith('0') ? '1' : '0')
    await page.fill('#other-uuid', `{${id.toUpperCase()}}`); assert.equal(await text(page, 'stars').then(t => /The same UUID\./.test(t)), true); assert.equal(await chart(0), await chart(1)); assert.equal(await chart(0), alone); await page.fill('#other-uuid', other); assert.match(await text(page, 'stars'), /Not the same\. One star is different: it has a ring\./); assert.notEqual(await chart(0), alone, 'the ring')
    await page.fill('#other-uuid', 'hello'); assert.match(await text(page, 'stars'), /This is no UUID/); assert.equal(await page.locator('.t-sky:visible').count(), 1); const file = await saved(page, () => page.click('#save-stars')); assert.equal(file.name, `stars-${id.slice(0, 8)}.png`); assert.equal(file.body.subarray(1, 4).toString(), 'PNG')
    await page.click('#another'); assert.notEqual(await page.getAttribute('.t-sky', 'aria-label'), `The star chart of ${id}`, 'it follows the new one'); assert.deepEqual(v.faults, []); await v.context.close()
})
for (const at of ['/tools/uuid/', '/pt/tools/uuid/']) test(`uuid, ${at}: a form only changes how the same UUIDs are written; Make others, a new version and more of them do what they say (#628)`, { skip: skip('uuid') }, async () => {
    const v = await visitor(), { page } = v, lines = async () => (await text(page, 'made')).split('\n'), bare = u => u.replace(/[{}-]/g, '').toLowerCase()
    await go(page, at); await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }); await page.fill('#count', '2'); await page.waitForFunction(() => document.querySelector('#made').textContent.split('\n').length === 2)
    for (const version of ['4', '7']) {
        await page.check(`input[name=version][value="${version}"]`); const first = await lines()
        for (const box of ['#capitals', '#dashes', '#braces']) {
            await page.focus(box); await page.keyboard.press('Space'); const now = await lines(); assert.notDeepEqual(now, first, box); assert.deepEqual(now.map(bare), first.map(bare), `${box}, version ${version}: the same UUIDs, in the same order`)
            const file = await saved(page, () => page.click('#save')); assert.equal(file.body.toString(), now.join('\n') + '\n', 'what is saved is what is shown')
            await page.focus(box); await page.keyboard.press('Space'); assert.deepEqual(await lines(), first, `${box} back: the very same text`)
        }
        await page.fill('#count', '3'); await page.waitForFunction(() => document.querySelector('#made').textContent.split('\n').length === 3); const three = await lines(); assert.deepEqual(three.slice(0, 2), first, 'more of them: the ones there stay'); assert.equal(new Set(three).size, 3)
        await page.fill('#count', '2'); await page.waitForFunction(() => document.querySelector('#made').textContent.split('\n').length === 2); assert.deepEqual(await lines(), first)
        await page.click('#another'); const fresh = await lines(); assert.equal(fresh.length, 2); assert.ok(fresh.every(u => !first.includes(u)), 'Make others makes others')
    }
    await page.check('input[name=version][value="4"]'); assert.ok((await lines()).every(u => /^[0-9a-f]{8}-[0-9a-f]{4}-4/.test(u)), 'another version makes that version'); assert.deepEqual(v.faults, []); await v.context.close()
})
// #531, #628. The browser has its own clipboard. Compare inside the page without printing its contents.
for (const path of ['/tools/uuid/', '/pt/tools/uuid/']) test(path + ' copy the displayed UUIDs after changing the form', { skip: skip('uuid') }, async () => {
    const v = await visitor({ clipboard: true, viewport: { width: 320, height: 640 } }), { page } = v
    try {
        await go(page, path)
        await page.waitForFunction(() => document.querySelector('#made')?.textContent.length === 36)
        const read = () => page.textContent('#made')
        const toggle = id => page.locator(id).press('Space')
        const copy = async () => {
            await page.locator('#copy').press('Enter')
            await page.waitForFunction(() => document.querySelector('#says').textContent.length > 0)
        }
        for (const version of [4, 7]) {
            await page.check('input[name=version][value="' + version + '"]')
            for (const count of [1, 2]) {
                await page.fill('#count', String(count))
                const first = await read()
                assert.equal(first.split('\n').length, count)
                for (const id of ['#dashes', '#capitals', '#braces']) await toggle(id)
                const expected = first.split('\n').map(id => '{' + id.replaceAll('-', '').toUpperCase() + '}').join('\n')
                assert.equal(await read(), expected)
                await copy()
                assert.ok(await page.evaluate(async () => await navigator.clipboard.readText() === document.querySelector('#made').textContent))
                const file = await saved(page, () => page.click('#save'))
                assert.equal(file.body.toString(), expected + '\n')
                for (const id of ['#braces', '#capitals', '#dashes']) await toggle(id)
                assert.equal(await read(), first)
            }
        }
        // Simulate a refusal. The full two-line result should be selected for manual copying.
        await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('denied') } })
        await toggle('#braces')
        await copy()
        assert.ok(await page.evaluate(() => getSelection().toString() === document.querySelector('#made').textContent))
        assert.equal(v.faults.length, 0)
    } finally { await v.context.close() }
})
describe('hand on: what a tool made goes on, and the tools still reach no server (#415)', { skip: skip('hand') }, () => {
    const ours = r => /^GET (http:\/\/localhost:\d+\/(?:(?:r\/[0-9a-f]{10}\/)?assets|api\/v\d+\.\d+\.\d+)\/[\w./-]+|https:\/\/api\.send\.sgit\.ai\/v\d+\.\d+\.\d+\/[\w./-]+|blob:\S+) /.test(r)          // only our own code comes, and nothing goes: no POST, no query, no other host
    async function opens(picture) {
        const o = await visitor(); await go(o.page, '/secret/'); await o.page.waitForSelector('#open:not([hidden])', { timeout: WAIT }); await o.page.setInputFiles('#file', { name: 'p.png', mimeType: 'image/png', buffer: picture.body })
        await o.page.waitForSelector('#read:not([hidden])', { timeout: WAIT }); const got = await o.page.textContent('#read-text'); await o.context.close(); return got
    }
    /** /open/ gives a secret that needs no key to the page for secrets: by a change of page, or in its hidden frame once that is there (#749). */
    async function readOnOpen(page) {
        await Promise.race([page.waitForURL(/\/secret\/$/, { timeout: WAIT }), page.waitForSelector('#secret-frame.shown', { timeout: WAIT })])
        const at = new URL(page.url()).pathname === '/secret/' ? page.locator('#read-text') : page.frameLocator('#secret-frame').locator('#read-text'); await at.waitFor({ timeout: WAIT }); return at.textContent()
    }
    const SAYS_PICTURE = /Anyone who gets the picture can read it, also after \d+ \w+ \d{4}, when our pages stop opening it\. Send it only where the right person alone will see it\./
    for (const [name, file] of [['password', 'send-password.png'], ['passphrase', 'send-passphrase.png']]) test(`/tools/${name}/: one press shows the live picture with it, it opens on another device with nothing more (#522 e), and a new one is in the picture at once`, async () => {
        const v = await tool(name), { page } = v; await page.waitForLoadState('networkidle'); const before = v.sent.length, made = await text(page, 'made')
        await page.click('#as-picture'); await page.waitForSelector('#tool-card[data-state=ready]', { timeout: WAIT }); assert.ok(await page.isHidden('#as-picture')); assert.ok(await page.isHidden('#save-tool-file'), 'one way at a time')
        assert.equal(await page.locator('#tool-words, #tool-told').count(), 0, 'no words'); assert.ok(await page.isChecked('input[name=tool-who][value=open]')); assert.match(await page.innerText('body'), SAYS_PICTURE)
        const picture = await saved(page, () => page.click('#save-tool-card')); assert.equal(picture.name, file)
        assert.deepEqual(v.sent.slice(before).filter(r => !ours(r)), [], 'only our own code was fetched; nothing left the page'); assert.ok(!v.sent.some(r => /^(POST|PUT)/.test(r)))
        v.refuses = /\/icon/; assert.equal(await page.evaluate(() => fetch('/icon').then(() => 'sent', () => 'refused')), 'refused', 'the policy still refuses every connection')
        assert.equal(await opens(picture), made, 'it opens on another device, with nothing more')
        await page.click('#another'); const next = await text(page, 'made'); assert.notEqual(next, made); await page.waitForSelector('#tool-card[data-state=ready]', { timeout: WAIT })
        const leaves = () => page.evaluate(() => !dispatchEvent(new Event('beforeunload', { cancelable: true })))
        const again = await saved(page, () => page.click('#save-tool-card')); assert.equal(await opens(again), next, 'the picture follows the new one'); assert.ok(!await leaves(), 'no words to lose: nothing to ask'); assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), [])
        await v.context.close()
    })
    test('"Save as a file": encrypted with its key in it, and /open/ takes the file; plain only when asked, and it says so (#415, second slice; #522 e)', async () => {
        const v = await tool('password'), { page } = v; await page.waitForLoadState('networkidle'); const before = v.sent.length, made = await text(page, 'made')
        await page.click('#as-picture'); await page.waitForSelector('#tool-card[data-state=ready]', { timeout: WAIT })
        const to = async way => { await page.click('#tool-change'); await page.click('#as-' + way) }; await to('file'); assert.ok(await page.isHidden('#tool-live')); assert.match(await page.innerText('body'), /Anyone who gets the file can read it, also after/)
        const file = await saved(page, () => page.click('#save-tool-file')); assert.equal(file.name, 'send-password.txt'); const body = file.body.toString(); assert.ok(!body.includes(made), 'the password is not in it as it is'); assert.match(body, /^A secret for send\.sgit\.ai, encrypted, with its key in this file: whoever has the file can read it\./)
        const o = await visitor(); await go(o.page, '/open/'); await o.page.setInputFiles('#open-picture', { name: file.name, mimeType: 'text/plain', buffer: file.body }); assert.equal(await readOnOpen(o.page), made, 'the file opens on /open/'); await o.context.close()
        await page.click('#another'); assert.equal(await page.textContent('#tool-card-did'), '', 'no words to name'); await page.waitForSelector('#tool-card[data-state=ready]', { state: 'attached', timeout: WAIT }); await saved(page, () => page.click('#save-tool-file')); await to('picture'); await saved(page, () => page.click('#save-tool-card'))
        { const w = await visitor({ viewport: { width: 320, height: 568 } }), p = w.page; await go(p, '/open/'); await p.waitForLoadState('networkidle'); assert.equal(await p.getByText('Choose a picture or a file', { exact: true }).count(), 1); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            await p.setInputFiles('#open-picture', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('see you at eight') }); await says(p, '#progress', /There is no message from Send in this file/); await p.setInputFiles('#open-picture', { name: file.name, mimeType: 'text/plain', buffer: file.body }); assert.equal(await readOnOpen(p), made); await w.context.close() }
        await to('file'); await page.click('.t-plain summary'); assert.match(await page.innerText('.t-plain'), /Not encrypted: whoever finds the file can read it/); const flat = await saved(page, () => page.click('#save-tool-plain')); assert.equal(flat.name, 'plain-password.txt'); assert.equal(flat.body.toString(), await text(page, 'made') + '\n')
        assert.deepEqual(v.sent.slice(before).filter(r => !ours(r)), []); assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
    test('"For one person": a contact who swapped keys gets it signed, somebody known only by the picture of their key gets it unsigned, as a picture and as a file, and each opens it with their key', async () => {
        const keyed = async name => { const k = await visitor(); await go(k.page, '/keys/'); const got = await k.page.evaluate(async n => { const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(), e = await (await import('/assets/app/swap.js')).mine(send); return { publicText: e.publicText, card: e.card, fingerprint: e.fingerprint, n } }, name); return { ...k, ...got } }
        const ben = await keyed('Ben'), cid = await keyed('Cid'), v = await tool('password'), { page } = v
        await go(page, '/keys/'); await page.evaluate(async b => { const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(); await (await import('/assets/app/swap.js')).mine(send); const { contacts } = await import('/assets/app/keystore.js'); await contacts.put({ fingerprint: b.fingerprint, publicText: b.publicText, name: 'Ben Made-Up', from: 'a key card', created: new Date().toISOString(), card: b.card }) }, { fingerprint: ben.fingerprint, publicText: ben.publicText, card: ben.card })
        const cidPicture = Buffer.from(await page.evaluate(async ([text, print]) => { const [papers, { toBytes }] = await Promise.all([import('/assets/secret/papers.mjs'), import('/assets/secret/carry.mjs')]), c = document.createElement('canvas'); papers.drawPublic(c, { bytes: toBytes(text), print }); return c.toDataURL().split(',')[1] }, [cid.publicText, cid.fingerprint]), 'base64')
        await go(page, '/tools/password/'); await page.waitForSelector('[data-tool]:not([hidden])'); const made = await text(page, 'made')
        await page.click('#as-picture'); await page.check('input[name=tool-who][value=person]'); await page.waitForSelector('#tool-contact option[value]:not([value=""])', { state: 'attached', timeout: WAIT }); await page.selectOption('#tool-contact', ben.fingerprint)
        await says(page, '#tool-person-says', /^For Ben Made-Up\. Signed by you, because you swapped keys\. Not compared yet\./); assert.equal(await page.locator('#tool-words').count(), 0); await page.waitForSelector('#tool-card[data-state=ready]', { timeout: WAIT })
        await look(page, 'tool-for-one-person'); await page.setViewportSize({ width: 320, height: 700 }); await look(page, 'tool-for-one-person-320'); await page.setViewportSize({ width: 1280, height: 800 })
        const forBen = await saved(page, () => page.click('#save-tool-card')); await go(ben.page, '/open/'); await ben.page.setInputFiles('#open-picture', { name: 'p.png', mimeType: 'image/png', buffer: forBen.body })
        await ben.page.waitForSelector('#signed-by', { timeout: WAIT }); assert.match(await ben.page.innerText('#signed-by'), /^Signed by a key that is not in your contacts/, 'signed: Ben has no contact for Ana yet'); await ben.page.waitForFunction(m => document.querySelector('#secret-text')?.textContent === m, made, { timeout: WAIT })
        await page.setInputFiles('#tool-key-picture', { name: 'cid.png', mimeType: 'image/png', buffer: cidPicture }); await says(page, '#tool-person-says', /^For the owner of this key\. Not signed: you have not swapped keys with them\./); await page.waitForSelector('#tool-card[data-state=ready]', { timeout: WAIT })
        await page.click('#tool-change'); await page.click('#as-file'); assert.match(await page.innerText('#tool-person-says'), /^For the owner of this key/, 'the person stays'); const forCid = await saved(page, () => page.click('#save-tool-file')); assert.match(forCid.body.toString(), /^A secret for send\.sgit\.ai, encrypted for one person\. Only their key opens it\./)
        await go(cid.page, '/open/'); await cid.page.setInputFiles('#open-picture', { name: forCid.name, mimeType: 'text/plain', buffer: forCid.body }); await cid.page.waitForFunction(m => document.querySelector('#secret-text')?.textContent === m, made, { timeout: WAIT }); assert.equal(await cid.page.locator('#signed-by').count(), 0, 'not signed')
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); for (const x of [v, ben, cid]) await x.context.close()
    })
    test('through our server, for whoever has an access key: a password goes on to the box, for the person who was chosen, or for whoever has the picture, which stays when the way is changed (#415, third slice; no words since #522 e)', async () => {
        const ben = await visitor(); await go(ben.page, '/keys/'); const theirs = await ben.page.evaluate(async () => { const { loadApi } = await import('/assets/app/api.js'), send = await loadApi(), e = await (await import('/assets/app/swap.js')).mine(send); return { publicText: e.publicText, fingerprint: e.fingerprint } })
        const v = await tool('password', { token: true, viewport: { width: 320, height: 700 } }), { page } = v, picture = Buffer.from(await page.evaluate(async ([text, print]) => { const [papers, { toBytes }] = await Promise.all([import('/assets/secret/papers.mjs'), import('/assets/secret/carry.mjs')]), c = document.createElement('canvas'); papers.drawPublic(c, { bytes: toBytes(text), print }); return c.toDataURL().split(',')[1] }, [theirs.publicText, theirs.fingerprint]), 'base64')
        const start = async () => { await page.click('#as-transfer'); await page.waitForSelector('#tool-continue', { timeout: WAIT }) }, boxed = async who => { await page.waitForURL(origin + '/', { timeout: WAIT }); await page.waitForFunction(w => document.querySelector('#send-form')?.dataset.stage === 'file' && document.querySelector('input[name=who]:checked').value === w, who, { timeout: WAIT }); assert.ok(await page.isChecked('input[name=via][value=transfer]')) }
        const uploads = () => v.sent.filter(r => /^(POST|PUT)/.test(r)); await start(); await look(page, 'tool-on'); await page.click('#tool-continue'); await boxed('open'); assert.deepEqual(uploads(), [], 'nothing is sent before the press'); assert.match(await page.innerText('#picked'), /password\.txt/)
        await page.locator('#via-google').click(); assert.ok(await page.isChecked('input[name=who][value=open]'), 'another way keeps the choice'); await look(page, 'tool-on-box')
        await go(page, '/tools/password/'); await page.waitForSelector('[data-tool]:not([hidden])'); await start(); await page.check('input[name=tool-who][value=person]'); await page.click('#tool-continue'); await says(page, '#tool-person-says', /Choose first who it is for/)
        await page.setInputFiles('#tool-key-picture', { name: 'ben.png', mimeType: 'image/png', buffer: picture }); await says(page, '#tool-person-says', /^For the owner of this key/); const made = await text(page, 'made'); await page.click('#tool-continue'); await boxed('person'); await says(page, '#to-notice', /can be opened only by them/)
        await page.waitForFunction(() => document.querySelector('#their-print')?.textContent, null, { timeout: WAIT }); assert.equal(await page.textContent('#their-print'), theirs.fingerprint); assert.deepEqual(uploads(), []); await page.click('#go'); await page.waitForSelector('#give-save', { timeout: WAIT }); await page.waitForFunction(() => /Ready/.test(document.querySelector('#file-card-says')?.textContent ?? document.querySelector('#file-live')?.innerText ?? ''), null, { timeout: WAIT })
        const card = await saved(page, () => page.click('#give-save')); await go(ben.page, '/open/'); await ben.page.setInputFiles('#open-picture', { name: 'f.png', mimeType: 'image/png', buffer: card.body }); const file = await saved(ben.page, () => ben.page.click('#save-file', { timeout: WAIT })); assert.equal(file.name, 'password.txt'); assert.equal(String(file.body), made)
        assert.ok(!v.sent.some(r => r.includes(made)), 'the password is in no request'); assert.deepEqual([...v.faults, ...ben.faults], []); await v.context.close(); await ben.context.close()
    })
    test('all the ways stand side by side: with the keyboard, at every width and with larger letters; one at a time, and "Change" goes back to the same button with the same password (#474)', async () => {
        for (const name of ['password', 'passphrase']) for (const width of [320, 390, 820, 1280]) {
            const v = await tool(name, { viewport: { width, height: 844 } }), { page } = v, made = await text(page, 'made'), ways = page.locator('#routes button:visible'); assert.deepEqual(await ways.allInnerTexts(), ['Make a picture', 'Save a file', 'Use Google Drive'], 'no access key: no way through our server')
            assert.ok(!v.sent.some(s => /hand-on|live\.mjs|google\.js/.test(s)), 'nothing heavy loads before a press');
            await page.focus('#as-google'); await page.keyboard.press('Enter'); await page.waitForSelector('#tool-continue', { timeout: WAIT }); assert.equal(await page.evaluate(() => document.activeElement.id), 'tool-route'); assert.equal(await page.innerText('#tool-route'), 'Through your Google Drive')
            for (const x of ['#tool-live', '#save-tool-card', '#save-tool-file', '.t-plain', '#routes']) assert.ok(await page.isHidden(x), x + ' is out of the way'); await look(page, `ways-${name}-${width}`)
            await page.evaluate(() => { document.documentElement.style.fontSize = '200%' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'larger letters do not scroll sideways')
            await page.focus('#tool-change'); await page.keyboard.press('Enter'); assert.equal(await page.evaluate(() => document.activeElement.id), 'as-google'); assert.equal(await text(page, 'made'), made); assert.deepEqual(v.sent.filter(r => /^(POST|PUT)/.test(r)), []); await v.context.close()
        }
        const inside = await tool('password', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]' }); assert.deepEqual(await inside.page.locator('#routes button:visible').allInnerTexts(), ['Make a picture', 'Save a file'], 'inside another app Google has no way'); await inside.context.close()
    })
    test('for one person, with no contacts: no empty list, and "Continue" goes to the button for the picture of their key, with what it means beside it; a look that failed says so (#476)', async () => {
        for (const name of ['password', 'passphrase']) for (const [width, height, size] of [[320, 568, '100%'], [390, 844, '200%'], [820, 1180, '100%'], [1280, 800, '100%']]) {
            const v = await tool(name, { viewport: { width, height } }), { page } = v; await page.evaluate(s => { document.documentElement.style.fontSize = s }, size); await page.click('#as-google'); await page.waitForSelector('#tool-continue', { timeout: WAIT })
            await page.check('input[name=tool-who][value=person]'); await says(page, '#tool-person-says', /^You have no contacts in this browser\. Give the picture of their key\.$/); assert.ok(await page.isHidden('#tool-contact')); assert.equal(await page.innerText('label[for=tool-key-picture]'), 'Choose their key picture'); assert.ok(await page.isHidden('label[for=tool-contact]'))
            await page.focus('#tool-continue'); await page.keyboard.press('Enter'); await says(page, '#tool-person-says', /^Choose first who it is for: give the picture of their key\.$/)
            assert.deepEqual(await page.evaluate(() => { const a = document.activeElement, seen = e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 }; return [a.id, a.getAttribute('aria-describedby'), document.querySelector('#tool-person-says').getAttribute('role'), seen(a), seen(document.querySelector('#tool-person-says'))] }), ['tool-key-picture', 'tool-person-says', 'status', true, true], `${name} ${width}`)
            assert.match(page.url(), new RegExp(`/tools/${name}/$`)); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await look(page, `one-person-${name}-${width}`)
            await page.focus('input[name=tool-who][value=person]'); await page.keyboard.press('ArrowUp'); assert.ok(await page.isChecked('input[name=tool-who][value=open]')); assert.ok(await page.isHidden('#tool-person')); assert.deepEqual(v.faults, []); await v.context.close()
        }
        const v = await tool('password'), { page } = v; await page.evaluate(() => new Promise(ok => { const r = indexedDB.open('send.sgit.ai.keys'); r.onsuccess = () => { r.result.close(); ok() } })); await page.route('**/keystore.js*', r => r.abort())
        await page.click('#as-google'); await page.check('input[name=tool-who][value=person]'); await says(page, '#tool-person-says', /^We could not look at your contacts\. Give the picture of their key\.$/); await v.context.close()
    })
    test('/tools/read-a-key/: one press takes a public key to /send/, with its owner chosen, by the note of this tab and not in the address', async () => {
        const maker = await tool('key-pair'); await makePair(maker.page); const pub = await text(maker.page, 'public'); await maker.context.close()
        const v = await tool('read-a-key'), { page } = v; await page.fill('#one-text', pub); await page.waitForSelector('#on-send:not([hidden])', { timeout: WAIT })
        await page.click('#to-send'); await page.waitForURL(/\/send\/$/, { timeout: WAIT }); await page.waitForFunction(() => document.querySelector('input[name=who][value=person]')?.checked, null, { timeout: WAIT })
        await says(page, '#to-notice', /came here with somebody's key/); assert.ok(!page.url().includes('#'), 'nothing in the address'); assert.equal((await send.keys.readPublicKey(await page.inputValue('#their-key'))).fingerprint, (await send.keys.readPublicKey(pub)).fingerprint)
        assert.deepEqual(v.faults.filter(f => !/Content Security Policy/.test(f)), []); await v.context.close()
    })
})
describe('look: the pages', { concurrency: 2, skip: skip('look') }, () => {
    test('the menu of the tools, in English and Portuguese, at 320, 390 and 1280 px, normal and double text: no sideways scroll, room for the list, every link seen whole with the keyboard, and one row where it fits (#633)', async () => {
        const v = await visitor(), { page } = v
        for (const lang of ['', '/pt']) for (const name of ['photo-data', 'cards', 'uuid']) for (const width of [320, 390, 1280]) for (const size of ['', '200%']) {
            const at = `${lang}/tools/${name}/ ${width} ${size || '100%'}`; await page.setViewportSize({ width, height: 800 }); await go(page, `${lang}/tools/${name}/`); await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }); await page.evaluate(s => { document.documentElement.style.fontSize = s }, size)
            const r = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth, room: document.querySelector('.t-nav div').clientWidth, one: Math.abs(document.querySelector('.t-nav div').getBoundingClientRect().top - document.querySelector('.t-all').getBoundingClientRect().top) < 2 }))
            assert.ok(!r.wide, `${at}: no sideways scroll`); assert.ok(r.room >= Math.min(200, width - 40), `${at}: room for the list, ${r.room} px`); if (width === 1280 && !size) assert.ok(r.one, `${at}: one row`)
            await page.focus('.t-all'); for (let i = 0; i < 7; i++) { await page.keyboard.press('Tab'); const seen = await page.evaluate(() => { const a = document.activeElement, row = document.querySelector('.t-nav div'), b = a.getBoundingClientRect(), o = row.getBoundingClientRect(); return !row.contains(a) || b.left >= o.left - 1 && b.right <= o.right + 1 && b.width > 0 }); assert.ok(seen, `${at}: link ${i + 1} seen whole`) }
        }
        assert.deepEqual(v.faults, []); await v.context.close()
    })
    const loaded = async (page, name) => { await go(page, `/tools/${name}`); if (name) await page.waitForSelector('[data-tool]:not([hidden])', { timeout: WAIT }) }
    for (const colorScheme of ['light', 'dark']) test(`no page is wider than the screen, with normal and double text and wide letters, and the accessibility check finds nothing, ${colorScheme}`, async () => {
        const { page } = await visitor({ colorScheme }), pub = run('openssl', ['pkey', '-pubout'], run('openssl', ['genpkey', '-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:4096'])).toString(), bad = []
        for (const name of ['', ...TOOLS.map(t => t + '/')]) {
            await loaded(page, name); const states = [['', async () => {}]]
            if (name === 'key-pair/') states.push(['-made', async () => { await makePair(page); await page.click('#to-backup'); await page.click('#show'); await page.waitForSelector('#open-key:not([hidden])') }])
            if (name === 'read-a-key/') states.push(['-read', async () => { await page.fill('#one-text', pub); await page.fill('#two-text', pub); await says(page, '#verdict', /same/) }])
            if (name === 'uuid/') states.push(['-stars', async () => { await page.click('#to-stars'); await page.fill('#other-uuid', '7f0c2b4e-91d3-4a6f-8b21-c05e7d9a1f34'); await page.waitForSelector('.t-sky:nth-child(2):not([hidden])') }])
            for (const [state, act] of states) { await act(); for (const width of [320, 390, 768, 1280]) {
                await page.setViewportSize({ width, height: 844 })
                for (const [size, letters] of [['200%', ''], ['', '"DejaVu Sans"'], ['200%', '"DejaVu Sans"'], ['', '']]) { const wide = await page.evaluate(async ([s, l]) => { document.documentElement.style.fontSize = s; document.body.style.fontFamily = l; await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))); return document.documentElement.scrollWidth }, [size, letters]); if (wide > width) bad.push(`${name}${state} ${width} ${size} ${letters}: ${wide}`) }
                if (width === 390 || width === 1280) await look(page, `tools-${name.replace('/', '') || 'list'}${state}-${width}-${colorScheme}`)
            } }
        }
        assert.deepEqual(bad, [])
    })
    test('the list leads to each tool and to a secret as a picture; every tool has a way on, one main button first, and its words for a search', async () => {
        const { page } = await visitor(); await go(page, '/tools/'); assert.deepEqual(await page.$$eval('.h-links a', a => a.map(x => x.getAttribute('href'))), [...TOOLS.map(t => `/tools/${t}/`), '/secret/share/', 'https://video-recorder.tool.sovereignweb.site/v0.2.2/', 'https://narrated-review.tool.sovereignweb.site/v0.1.1/']);
        assert.equal((await page.innerText('main')).split('Nothing that you type or make is sent, nothing is kept, no ads.').length, 2, 'once'); assert.match(await page.innerText('main'), /Switch off the internet\.[\s\S]*Content-Security-Policy/)          // the recorder has an address of its own: a browser gives the camera to a whole site (#416)
        for (const [name, words] of Object.entries({ password: /password generator/i, passphrase: /passphrase generator/i, 'key-pair': /public key and a private key/i, 'read-a-key': /fingerprint/i, uuid: /UUID generator/i, 'photo-data': /EXIF viewer and remover/i, 'smaller-photo': /smaller, in KB or MB/i, 'cover-part-of-a-picture': /black out part of a picture/i, 'crop-a-photo': /crop and turn/i })) { await loaded(page, name + '/'); assert.match(await page.title() + await page.getAttribute('meta[name=description]', 'content'), words); assert.equal(await page.locator({ password: '#as-picture', passphrase: '#as-picture', 'key-pair': '#keep-on-send', 'read-a-key': '#to-send', uuid: '.t-next a[href="/tools/password/"]', 'photo-data': '.t-next a[href="/send/"]', 'smaller-photo': '.t-next a[href="/send/"]', 'cover-part-of-a-picture': '.t-next a[href="/send/"]', 'crop-a-photo': '.t-next a[href="/send/"]' }[name]).count(), 1, name + ': its way on (#415)'); assert.equal(await page.locator('h1').count(), 1); assert.equal(await page.locator('[data-tool] button:not(.secondary):not([data-step]):visible').count(), 1, name + ': one main button') }
    })
    test('the menu and the foot lead there, and the row of the menu stays one row at 1160 px in a wide font', async () => {
        const { page } = await visitor({ viewport: { width: 1160, height: 800 } }); for (const p of ['/', '/tools/', '/tools/password/']) { await go(page, p); await page.evaluate(() => { document.body.style.fontFamily = '"DejaVu Sans"' }); assert.ok(await page.isHidden('.nav-toggle'), p); assert.ok((await page.locator('.sg-header').boundingBox()).height <= 66, p); assert.equal(await page.locator('nav.site a[href="/tools/"]').count(), 2) }
        assert.match(await page.locator('nav.site .nl.here').innerText(), /^Tools/); assert.equal(await page.locator('nav.site .sub a[href="/tools/"]').textContent(), 'All tools');
        // Tools stands at the top with the main ones below it (Dinis, 31 December 2026, #676); a card is under Send too, and belongs to Tools
        const group = page.locator('.nav-items > .ni:has(> .nl[href="/tools/"])'); assert.deepEqual(await group.locator('.sl').evaluateAll(a => a.map(x => x.getAttribute('href'))), ['/tools/photo-data/', '/tools/password/', '/tools/key-pair/', '/tools/read-a-key/', '/tools/cards/', 'https://video-recorder.tool.sovereignweb.site/', '/tools/'])
        assert.ok(await group.locator('.sub').isHidden()); await group.locator('.nl').hover(); await group.locator('.sub').waitFor(); await go(page, '/tools/cards/'); assert.match(await page.locator('nav.site .nl.here').innerText(), /^Tools/);  await go(page, '/tools/password/'); assert.equal(await page.getAttribute('.t-nav .t-all', 'href'), '/tools/'); assert.equal(await page.locator('.t-nav [aria-current]').innerText(), 'Password'); assert.equal(await page.locator('footer a[href="/tools/"]').count(), 1)
    })
    test('with the keyboard alone: another password, a kind less, one longer, and copy', async () => {
        const { page } = await tool('password'), press = async (...keys) => { for (const k of keys) await page.keyboard.press(k) }, at = () => page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return [a.id || a.value || a.getAttribute('aria-label'), s.outlineStyle !== 'none'] })
        await page.locator('.t-nav div a').last().focus(); await press('Tab'); assert.deepEqual(await at(), ['copy', true]); await press('Enter'); await says(page, '#says', /^Copied/); await press('Tab'); assert.deepEqual(await at(), ['another', true]); const old = await text(page, 'made'); await press('Enter'); assert.notEqual(await text(page, 'made'), old)
        await press('Tab', 'Tab', 'Tab'); assert.deepEqual(await at(), ['One longer', true]); await press('Enter'); assert.equal((await text(page, 'made')).length, 21); await press('Tab'); assert.deepEqual(await at(), ['small', true]); await press('Space'); assert.doesNotMatch(await text(page, 'made'), /[a-z]/)
    })
})

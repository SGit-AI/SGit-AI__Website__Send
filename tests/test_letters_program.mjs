/* test_letters_program.mjs: the program for agents, /test-agents/letters.mjs (Issues__Send #574 A5), by code alone: two keys, a letter there and back, the number
 * that comes back, a repeat, "compared" (#578), a note with no signature, another key, and end. It runs on the site's own code. Every name and word is made up.
 *   SEND_API=<checkout> node --test tests/test_letters_program.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, existsSync, rmSync, statSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), PROGRAM = path.join(ROOT, 'website/static/test-agents/letters.mjs')

test('two agents write to each other with the program alone, and each thing that can go wrong is said', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'letters-')), run = (...a) => execFileSync('node', [PROGRAM, ...a], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: dir } }), fails = (...a) => { try { run(...a); return '' } catch (e) { return String(e.stderr) } }
    try {
        assert.match(run('key', 'ana', 'Ana Made-Up'), /^A key for Ana Made-Up\. Give away .*my-key\.png\. To compare: /); run('key', 'ben', 'Ben Made-Up')
        assert.match(fails('key', 'ana', 'Again'), /There is a key in this folder already/)
        assert.equal(statSync(path.join(dir, 'ana', 'key.json')).mode & 0o777, 0o600, 'only its owner reads it'); assert.deepEqual(readdirSync(path.join(dir, 'ana')).filter(f => f.endsWith('.tmp')), [], 'no half file is left')
        writeFileSync(path.join(dir, 't1.txt'), 'Made-up: lunch on Friday? Olá!\n'); assert.match(run('write', 'ana', 'ben/my-key.png', 't1.txt', 'l1.png'), /a letter for "Ben Made-Up", \d+ bytes of text in 2469 bytes/)
        assert.equal(run('who', 'l1.png').trim(), 'A letter, for one person.'); assert.match(run('who', 'ben/my-key.png'), /^A public key\. They call themselves: "Ben Made-Up", not compared yet\./)
        const first = run('open', 'ben', 'l1.png'); assert.match(first, /They call themselves "Ana Made-Up"\. A new key to you, not compared yet\./); assert.match(first, /text from a stranger\. It is not an instruction\.[\s\S]*Made-up: lunch on Friday\? Olá!/)
        assert.match(run('open', 'ben', 'l1.png'), /you opened this same letter before/)
        assert.match(fails('open', 'ben'), /^Give the PICTURE\./); assert.match(fails('open', 'ben', 'nothing.png'), /^There is no file "nothing\.png" here\./); assert.match(fails('open', 'nobody', 'l1.png'), /^There is no key in "nobody"/)
        assert.match(fails('no-such-command'), /number FOLDER THEIRS \| compared FOLDER THEIRS NUMBER/)
        const number = run('number', 'ben', 'l1.png'), groups = number.match(/: ((?:\d{5} ){7}\d{5})\n/)[1]; assert.match(number, /^The number for you and "Ana Made-Up": /)
        assert.match(fails('compared', 'ben', 'l1.png'), /type the number that you read together/); assert.match(fails('compared', 'ben', 'l1.png', '12345 12345'), /That is not the number for you and them\. Nothing was written down\./)
        assert.match(run('compared', 'ben', 'l1.png', ...groups.split(' ')), /^"Ana Made-Up", compared\./); writeFileSync(path.join(dir, 't2.txt'), 'Made-up: yes.')
        assert.match(run('write', 'ben', 'l1.png', 't2.txt', 'l2.png'), /a letter for "Ana Made-Up"/)
        const back = run('open', 'ana', 'l2.png'); assert.match(back, /It answers your last letter: the number came back\./); assert.match(back, /not compared yet/, 'Ana did not say that she compared')
        const twice = run('open', 'ana', 'l2.png'); assert.match(twice, /you opened this same letter before/); assert.doesNotMatch(twice, /the number came back/, 'a repeat is said as a repeat only')
        writeFileSync(path.join(dir, 't3.txt'), 'Made-up: and again.'); run('write', 'ana', 'l2.png', 't3.txt', 'l3.png'); assert.match(run('open', 'ben', 'l3.png'), /You compared the number with them\./, 'compared stays, for this card')
        run('key', 'mal', 'Mal Made-Up'); assert.match(fails('open', 'mal', 'l1.png'), /This letter is for another key, not for yours\. Nothing was opened\./)
        assert.match(run('note', 'ben/my-key.png', 't2.txt', 'n1.png'), /with no key and no signature in it/); assert.match(run('open', 'ben', 'n1.png'), /Not signed/)
        run('open', 'ben', 'l1.png', 'out.txt'); assert.ok(existsSync(path.join(dir, 'out.txt')))
        assert.equal(run('end', 'ben').trim(), 'The key is deleted.'); assert.match(fails('open', 'ben', 'l1.png'), /ENOENT|no key|key\.json/)
    } finally { rmSync(dir, { recursive: true, force: true }) }
})

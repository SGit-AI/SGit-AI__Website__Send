/* test_keyscan_exception.mjs: the one named exception of the leak tripwire (tools/check.py EXCEPTIONS). identity-file.mjs may hold its one line that
 * writes the first line of a PEM block, and nothing more: a real private key put into the same file is still found, and the same line in any other
 * file still fails (cl-1.security.semgrep rounds 239 to 241; the conductor's decision of 27 December 2026). The key is made here, at run time.
 *   node --test tests/test_keyscan_exception.mjs */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..'), real = readFileSync(path.join(root, 'website/assets/app/identity-file.mjs'), 'utf8')
function scan(files) {
    const at = mkdtempSync(path.join(tmpdir(), 'keyscan-'))
    try {
        for (const [name, text] of Object.entries(files)) { mkdirSync(path.dirname(path.join(at, name)), { recursive: true }); writeFileSync(path.join(at, name), text) }
        const r = spawnSync('python3', [path.join(root, 'tools/check.py'), '--tripwire', at], { encoding: 'utf8' })
        return { ok: r.status === 0, said: (r.stdout + r.stderr) }
    } finally { rmSync(at, { recursive: true, force: true }) }
}

describe('the named exception of the tripwire', () => {
    test('identity-file.mjs as it is passes', () => { const r = scan({ 'website/assets/app/identity-file.mjs': real }); assert.ok(r.ok, r.said) })
    test('a real private key in identity-file.mjs is still found', () => {
        const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }), pem = privateKey.export({ type: 'pkcs8', format: 'pem' })
        const r = scan({ 'website/assets/app/identity-file.mjs': real + '\n/* ' + pem + ' */\n' }); assert.equal(r.ok, false); assert.match(r.said, /a private key, sha256:/)
    })
    test('the same line in another file still fails', () => {
        const line = real.split('\n').find(l => l.startsWith('const pem = der =>')); assert.ok(line)
        const r = scan({ 'website/assets/app/other.mjs': line + '\n' }); assert.equal(r.ok, false); assert.match(r.said, /a private key/)
    })
    test('the line twice in identity-file.mjs fails: the exception takes out one line, once', () => {
        const line = real.split('\n').find(l => l.startsWith('const pem = der =>'))
        const r = scan({ 'website/assets/app/identity-file.mjs': real + '\n' + line + '\n' }); assert.equal(r.ok, false)
    })
})

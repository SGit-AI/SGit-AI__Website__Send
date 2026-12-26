/* taken/test_taken.mjs: a tool of somebody else's, copied at a fixed commit, is the same as at its source (Issues__Send #416, "Done when": the files are the
 * same as at their source, and a test says so). taken/<tool>/copy/ is made by tools/take-over.py; its SOURCE.json holds the commit and the hash of
 * every file. Our changes are never in copy/: they are files of our own. It needs nothing outside taken/, so that the folder can move as it is.
 *   node --test taken/test_taken.mjs        PART=hashes (no network) or source (clones the source at its commit, and makes the copy again) */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const TAKEN = import.meta.dirname, PART = process.env.PART ?? ''
const skip = part => PART !== '' && PART !== 'all' && PART !== part
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
async function filesIn(dir, base = dir) { const out = []; for (const e of await readdir(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) out.push(...await filesIn(p, base)); else out.push(path.relative(base, p).split(path.sep).join('/')) } return out.sort() }
const tools = (await readdir(TAKEN, { withFileTypes: true })).filter(e => e.isDirectory() && (e.name !== '__pycache__')).map(e => e.name).filter(n => existsSync(path.join(TAKEN, n, 'tool.json')))          // a tool is a folder with a tool.json
const read = async (tool, f) => JSON.parse(await readFile(path.join(TAKEN, tool, f), 'utf8'))

describe('every file that we took over is the file of its source, and nothing else is there', { skip: skip('hashes') }, () => {
    test('there is a tool taken over', () => assert.ok(tools.includes('video-recorder'), tools.join(' ')))
    for (const tool of tools) test(`${tool}: SOURCE.json says what tool.json asks for, every file has its hash, none is missing or added, the licence is there`, async () => {
        const spec = await read(tool, 'tool.json'), source = await read(tool, 'copy/SOURCE.json'), copy = path.join(TAKEN, tool, 'copy')
        assert.match(source.commit, /^[0-9a-f]{40}$/, 'a full commit, never a branch')
        for (const k of ['repository', 'commit', 'version', 'licence']) assert.equal(source[k], spec[k], k)
        assert.deepEqual(source.entries, spec.entries); assert.deepEqual(source.companions, spec.companions ?? []); assert.deepEqual(source.left_out, [...spec.left_out].sort())
        const listed = Object.keys(source.files).sort(), there = (await filesIn(path.join(copy, 'files')))
        assert.deepEqual(there, listed, 'the files that are there are exactly the files that SOURCE.json lists')
        for (const f of listed) { const bytes = await readFile(path.join(copy, 'files', f)); assert.equal(sha(bytes), source.files[f].sha256, `${f} differs from its source`); assert.equal(bytes.length, source.files[f].bytes, f) }
        for (const f of spec.left_out) assert.ok(!listed.includes(f), `${f} is replaced by a file of ours, so it is not taken`)
        for (const f of spec.entries) assert.ok(listed.includes(f), `${f} is an entry`)
        const licence = await readFile(path.join(copy, 'LICENSE')); assert.equal(sha(licence), source.licence_sha256); assert.match(licence.toString().slice(0, 200), /Apache License/)
        assert.deepEqual((await readdir(copy)).sort(), ['LICENSE', 'SOURCE.json', 'files'])
    })
    for (const tool of tools) test(`${tool}: no file that we took imports from another site`, async () => {
        const source = await read(tool, 'copy/SOURCE.json')
        for (const f of Object.keys(source.files).filter(f => /\.(m?js|css)$/.test(f))) {
            const text = await readFile(path.join(TAKEN, tool, 'copy/files', f), 'utf8')
            assert.doesNotMatch(text, /\b(?:import|from)\s*\(?\s*['"](?:[a-z][a-z0-9+.-]*:|\/\/)/i, `${f} imports from another site`); assert.doesNotMatch(text, /@import\s+(?:url\()?\s*['"]?(?:[a-z]+:|\/\/)/i, f)
        }
    })
})

describe('made again from the source at its commit, the copy is the same, byte for byte', { skip: skip('source') }, () => {
    for (const tool of tools) test(`${tool}: tools/take-over.py check against a fresh clone`, async () => {
        const spec = await read(tool, 'tool.json'), dir = await mkdtemp(path.join(tmpdir(), 'taken-'))
        try {
            const git = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 600_000 })
            git('init', '-q'); git('remote', 'add', 'origin', spec.repository); git('fetch', '-q', '--depth', '1', 'origin', spec.commit)
            const said = execFileSync('python3', [path.join(TAKEN, 'take-over.py'), 'check', dir, path.join(TAKEN, tool, 'tool.json')]).toString()
            assert.match(said, /the copy is the same as the source, byte for byte/)
        } finally { await rm(dir, { recursive: true, force: true }) }
    })
})

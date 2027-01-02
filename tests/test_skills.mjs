/* test_skills.mjs: the skills that agents load, skills/ and their zips on /skills/ (Issues__Send #824).
 *
 *   node --test tests/test_skills.mjs          needs python3. No browser. No network in a clone with tags; without them one test fetches the tag that it reads
 *
 * A skill may name an older release of ours: it was read for security with that one. So nothing here compares it with the site of today, but for the address of a page. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..'), HERE = path.join(ROOT, 'skills'), read = f => readFileSync(path.join(HERE, f), 'utf8'), py = (...a) => spawnSync('python3', ['-B', ...a], { encoding: 'utf8' })
const files = at => readdirSync(path.join(HERE, at), { recursive: true, withFileTypes: true }).filter(f => f.isFile() && !f.parentPath.includes('__pycache__')).map(f => path.relative(HERE, path.join(f.parentPath, f.name)))
const skills = readdirSync(HERE, { withFileTypes: true }).filter(f => f.isDirectory() && f.name !== '__pycache__').map(f => f.name), TEXTS = files('.').filter(f => f.endsWith('.md'))

test('each zip on /skills/ is its folder, byte for byte, and unpacks into one folder', () => {
    const r = py(path.join(HERE, 'pack.py'), '--check'); assert.equal(r.status, 0, r.stderr)
    for (const s of skills) {
        const to = mkdtempSync(path.join(tmpdir(), 'skill-'))
        try { const u = py('-m', 'zipfile', '-e', path.join(ROOT, 'website/static/skills', `${s}.zip`), to); assert.equal(u.status, 0, u.stderr); assert.deepEqual(readdirSync(to), [s]); for (const f of files(s)) assert.ok(readFileSync(path.join(to, f)).equals(readFileSync(path.join(HERE, f))), f) } finally { rmSync(to, { recursive: true, force: true }) }
    }
})
test('the page /skills/ shows the SHA-256 of each zip, in each language, and skills/SHA256SUMS has the same', () => {
    for (const s of skills) { const sum = createHash('sha256').update(readFileSync(path.join(ROOT, 'website/static/skills', `${s}.zip`))).digest('hex'); assert.ok(read('SHA256SUMS').includes(`${sum}  ${s}.zip\n`), `write ${sum}`); for (const page of ['skills', 'pt/skills']) assert.ok(readFileSync(path.join(ROOT, 'www', page, 'index.html'), 'utf8').includes(sum), `/${page}/: write ${sum} into website/pages/skills/index.md`) }
})
test('SKILL.md says its own name, when to use it, and its version', () => {
    assert.ok(skills.length); for (const s of skills) { const [, head] = read(`${s}/SKILL.md`).match(/^---\n([\s\S]*?)\n---\n/); assert.match(head, new RegExp(`^name: ${s}$`, 'm')); assert.match(head, /^description: .{80,1024}$/m); assert.match(head, /^ {2}version: "\d+\.\d+\.\d+"$/m) }
})
test('every file of the skill that a text names is there', () => {
    for (const f of TEXTS) for (const [, to] of read(f).matchAll(/`((?:references|scripts)\/[\w.-]+)`/g)) assert.ok(existsSync(path.join(HERE, f.split('/')[0], to)), `${f}: ${to}`)
})
test('every page of ours that a skill names is on the site', () => {
    for (const f of TEXTS) for (const [, to] of read(f).matchAll(/send\.sgit\.ai(\/[\w./-]*?)(?=[^\w./-]|\.?$|\.\s)/gm)) { const at = path.join(ROOT, 'www', to.replace(/\.$/, '')); assert.ok(existsSync(to.endsWith('/') ? path.join(at, 'index.html') : at), `${f}: ${to}`) }
})
test('use-send: read.py is the file that its README names, and it opens a picture of ours', () => {
    const at = path.join(HERE, 'use-send/scripts/read.py'), sha = createHash('sha256').update(readFileSync(at)).digest('hex'); assert.ok(read('use-send/scripts/README.md').includes(sha), sha)
    const set = path.join(ROOT, 'website/static/agents/read/pictures'), { text } = Object.values(JSON.parse(readFileSync(path.join(set, 'answers.json'), 'utf8'))).flat().find(a => a.picture === 'p01')
    const r = py('-I', at, path.join(set, 'p01.png')); assert.equal(r.status, 0, r.stderr); assert.ok(r.stdout.includes(text))
})
test('use-send: every text names one release, its four git numbers are those of that release, and read.py is the one of it', () => {
    const git = (...a) => spawnSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }), all = files('use-send').filter(f => f.endsWith('.md')).flatMap(f => [...read(f).matchAll(/\bv\d+\.\d+\.\d+\b/g)].map(m => m[0])), [release] = all
    assert.ok(release); assert.deepEqual([...new Set(all)], [release]); const find = () => git('rev-parse', '--verify', `${release}^{commit}`); let at = find()
    if (at.status !== 0) { git('fetch', '--quiet', ...(git('rev-parse', '--is-shallow-repository').stdout.trim() === 'true' ? ['--depth', '1'] : []), 'origin', 'tag', release); at = find() }          // the machines of ci.yml get one commit and no tags
    assert.equal(at.status, 0, `the tag ${release} is not in this clone: git fetch origin tag ${release}`)
    const text = read('use-send/references/get-the-program.md'), folders = [...text.matchAll(/^ {4}HEAD:([\w/-]+)/gm)].map(m => m[1]); assert.equal(folders.length, 4)
    assert.deepEqual(text.match(/^[0-9a-f]{40}$/gm), folders.map(f => git('rev-parse', `${release}:${f}`).stdout.trim()), 'bash: git rev-parse <release>:<folder>')
    assert.equal(git('hash-object', path.join(HERE, 'use-send/scripts/read.py')).stdout.trim(), git('rev-parse', `${release}:website/static/agents/read/read.py`).stdout.trim())
})

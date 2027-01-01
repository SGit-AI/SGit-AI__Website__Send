/* test_signers.mjs: who may release (tools/signers.py). A small repository is made here, with keys made here, and each thing that must stop a deploy is really done in it. Then the workflow: nothing in it goes past this check.
 *   node --test tests/test_signers.mjs */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..'), read = f => readFileSync(path.join(root, f), 'utf8'), dir = mkdtempSync(path.join(tmpdir(), 'signers-')), LIST = 'tools/signers.json'
after(() => rmSync(dir, { recursive: true, force: true }))
const env = { PATH: process.env.PATH, HOME: dir, LC_ALL: 'C', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'made up', GIT_AUTHOR_EMAIL: 'made-up@example.com', GIT_COMMITTER_NAME: 'made up', GIT_COMMITTER_EMAIL: 'made-up@example.com' }
const KEYS = Object.fromEntries([['anna', 'ecdsa'], ['ben', 'ecdsa'], ['eve', 'ecdsa'], ['cloud', 'ed25519']].map(([n, t]) => { execFileSync('ssh-keygen', ['-q', '-t', t, '-N', '', '-C', n, '-f', path.join(dir, n)]); return [n, readFileSync(path.join(dir, `${n}.pub`), 'utf8').split(' ').slice(0, 2).join(' ')] }))
const list = (names, through = []) => JSON.stringify({ keys: names.map(n => ({ name: `${n}@example`, key: KEYS[n], why: 'for the test' })), let_through: through })
const hashOf = f => createHash('sha256').update(readFileSync(path.join(root, f))).digest('hex')
/** What GitHub runs, word for word as the workflow has it, and with the shell that it takes. */
const STEP = read('.github/workflows/deploy-pages.yml').split('\n  signer:\n')[1].split('\n  gate:\n')[0].split('\n        run: |\n')[1].replace(/^ {10}/gm, '') + '\n'
let count = 0
function repo() {
    const at = path.join(dir, `r${count++}`); mkdirSync(path.join(at, 'tools'), { recursive: true }); copyFileSync(path.join(root, 'tools/signers.py'), path.join(at, 'tools/signers.py'))
    const git = (...a) => execFileSync('git', a, { cwd: at, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(), sign = who => who ? ['-c', 'gpg.format=ssh', '-c', `user.signingkey=${path.join(dir, who)}`] : []
    const commit = (who, files = {}) => { for (const [f, t] of Object.entries(files)) writeFileSync(path.join(at, f), t); git('add', '-A'); git(...sign(who), 'commit', '-q', '--allow-empty', who ? '-S' : '--no-gpg-sign', '-m', `by ${who}`); return git('rev-parse', 'HEAD') }
    const begins = () => { const c = git('log', '--first-parent', '--reverse', '--diff-filter=A', '--format=%H', '--', LIST).split('\n')[0]; return c ? createHash('sha256').update(execFileSync('git', ['show', `${c}:${LIST}`], { cwd: at, env })).digest('hex') : '0'.repeat(64) }
    const sum = () => { try { return createHash('sha256').update(readFileSync(path.join(at, LIST))).digest('hex') } catch { return '0'.repeat(64) } }, check = (cwd = at, hash = sum(), first = begins()) => { const r = spawnSync('python3', ['-B', 'tools/signers.py', ...hash ? [hash, first] : []], { cwd, env, encoding: 'utf8' }); return { ok: r.status === 0, said: r.stdout + r.stderr } }
    git('init', '-q', '-b', 'dev'); const first = commit(null, { 'page.txt': 'before there was a list' })
    return { at, git, sign, commit, check, begins, first }
}
const begun = names => { const r = repo(); r.start = r.commit('anna', { [LIST]: list(names || ['anna', 'ben']) }); r.begun = r.begins(); return r }
const stops = (r, why) => { const { ok, said } = r.check(); assert.equal(ok, false, said); assert.match(said, why); assert.match(said, /Nothing is published/); assert.doesNotMatch(said, /Traceback/) }
const passes = r => { const { ok, said } = r.check(); assert.equal(ok, true, said); return said }

test('a commit signed with a key of the list goes on, and what was there before the list does not matter', () => {
    const r = begun(); assert.match(passes(r), /signed by anna@example/); r.commit('ben'); assert.match(passes(r), /signed by ben@example\n2 commits, each signed/)
})
test('another key, the key that a machine brings along, and no signature: each one stops', () => {
    for (const who of ['eve', 'cloud', null]) { const r = begun(); r.commit(who); stops(r, /not signed with a key of the list/) }
})
test('a signature that belongs to other words stops', () => {
    const r = begun(); r.commit('anna'); const raw = r.git('cat-file', 'commit', 'HEAD'), other = execFileSync('git', ['hash-object', '-t', 'commit', '-w', '--stdin'], { cwd: r.at, env, encoding: 'utf8', input: raw.replace('by anna', 'by Anna') + '\n' }).trim()
    r.git('reset', '-q', '--hard', other); stops(r, /not signed with a key of the list/)
})
test('a refused commit is not forgotten when a good one is put on top, until somebody on the list says that it is let through', () => {
    const r = begun(), bad = r.commit('eve', { 'page.txt': 'not asked for' }); r.commit('anna', { 'page.txt': 'good again' }); stops(r, new RegExp(bad.slice(0, 12)))
    r.commit('ben', { [LIST]: list(['anna', 'ben'], [{ commit: bad, why: 'looked at, for the test' }]) }); assert.match(passes(r), /Let through: looked at/); r.commit('cloud'); stops(r, /not signed/)
})
test('nobody vouches for themselves: a key counts after the commit that brings it in, and only when that one is good', () => {
    let r = begun(); r.commit('eve', { [LIST]: list(['anna', 'ben', 'eve']) }); stops(r, /not signed/); r.commit('eve'); stops(r, /not signed/)
    r.commit('eve', { [LIST]: list(['eve'], [{ commit: r.git('rev-parse', 'HEAD'), why: 'x' }]) }); stops(r, /not signed/)
    r = begun(['anna']); r.commit('anna', { [LIST]: list(['anna', 'eve']) }); r.commit('eve'); passes(r)
})
test('a key that is taken out, because it was lost or has retired, signs nothing more, also with a date from before', () => {
    const r = begun(); r.commit('ben', { [LIST]: list(['anna']) }); passes(r); env.GIT_COMMITTER_DATE = env.GIT_AUTHOR_DATE = '2020-01-01T00:00:00Z'; r.commit('ben'); delete env.GIT_COMMITTER_DATE; delete env.GIT_AUTHOR_DATE; stops(r, /not signed/)
})
test('the first list needs a key of its own, and a list that is gone, broken or strange stops', () => {
    let r = repo(); stops(r, /cannot be found out/); r.commit('eve', { [LIST]: list(['anna']) }); stops(r, /no key of that list signed it/)
    const key = { name: 'anna@example', key: KEYS.anna, why: 'x' }
    for (const bad of ['', '{}', '[]', '{"keys": []}', JSON.stringify({ keys: [key, key] }), JSON.stringify({ keys: [{ ...key, key: `cert-authority ${KEYS.anna}` }] }), JSON.stringify({ keys: [{ ...key, name: '*' }] }), JSON.stringify({ keys: [{ ...key, key: `${KEYS.anna}\n* ${KEYS.eve}` }] }), JSON.stringify({ keys: [key], more: 1 })]) { r = begun(); r.commit('anna', { [LIST]: bad }); stops(r, /its list cannot be read/) }
    r = begun(); r.git('rm', '-q', '--cached', LIST); rmSync(path.join(r.at, LIST)); r.commit('anna'); stops(r, /cannot be found out/); r.commit('eve', { [LIST]: list(['eve']) }); stops(r, /not signed/)
})
test('a line of somebody else, with a list of their own and the true one brought in from the side, stops', () => {
    const r = begun(); r.commit('anna'); r.git('switch', '-q', '-c', 'other', r.first); r.commit('eve', { [LIST]: list(['eve']) }); r.git(...r.sign('eve'), 'merge', '-q', '-S', '-s', 'ours', '-m', 'x', 'dev'); assert.equal(r.git('merge-base', 'dev', 'HEAD'), r.git('rev-parse', 'dev'), 'GitHub would take this push'); stops(r, /there is a merge/)
})
test('a line that begins again from before the list, with a list of their own and then the true one on top, stops: a forced push', () => {
    const r = begun(), now = r.git('show', `dev:${LIST}`); r.commit('anna'); r.git('reset', '-q', '--hard', r.first); r.commit('eve', { [LIST]: list(['eve']) }); r.commit('eve', { [LIST]: now, 'page.txt': 'not asked for' })
    const { ok, said } = r.check(r.at, undefined, r.begun); assert.equal(ok, false, said); assert.match(said, /the first list, in [0-9a-f]{12}, is not the one/); r.git('reset', '-q', '--hard', r.first); r.commit('eve', { [LIST]: now }); const s = r.check(r.at, undefined, r.begun); assert.equal(s.ok, false); assert.match(s.said, /no key of that list signed it/)
})
test('an ordinary merge stops too, also when every commit in it is signed', () => {
    const r = begun(); r.git('switch', '-q', '-c', 'side'); r.commit('ben'); r.git('switch', '-q', 'dev'); r.commit('anna'); passes(r); r.git(...r.sign('anna'), 'merge', '-q', '-S', '-m', 'x', 'side'); stops(r, /there is a merge/)
})
test('the list has to be the one whose SHA-256 the workflow names', () => {
    const r = begun(); passes(r); for (const hash of ['', '0'.repeat(64)]) { const { ok, said } = r.check(r.at, hash); assert.equal(ok, false); assert.match(said, /is not the list whose SHA-256/) }
})
test('when it cannot find out, it stops: a part of the history, and a name that stands for another commit', () => {
    const r = begun(); r.commit('anna'); const part = path.join(dir, 'part'); execFileSync('git', ['clone', '-q', '--depth', '1', `file://${r.at}`, part], { env }); const { ok, said } = r.check(part); assert.equal(ok, false); assert.match(said, /only a part of the history/)
    const good = r.git('rev-parse', 'HEAD'), bad = r.commit('eve'); r.git('replace', bad, good); stops(r, /not signed/)
})
test('the step of the workflow: a commit that brings a check of its own, or a module that Python would take for its own, stops', () => {
    const step = r => { const at = path.join(dir, 'step.sh'); writeFileSync(at, STEP.replace(/[0-9a-f]{64} [0-9a-f]{64}\n/, `${createHash('sha256').update(readFileSync(path.join(r.at, LIST))).digest('hex')} ${r.begun}\n`)); const s = spawnSync('bash', ['-e', at], { cwd: r.at, env, encoding: 'utf8' }); return { ok: s.status === 0, said: s.stdout + s.stderr } }
    const fake = "import sys\nsys.stdout.write('1 commits, all good\\n')\nsys.exit(0)\n"; let r = begun(), s = step(r); assert.equal(s.ok, true, s.said); assert.match(s.said, /signed by anna@example/)
    r.commit(null, { 'tools/signers.py': fake }); s = step(r); assert.equal(s.ok, false); assert.match(s.said, /signers\.py: FAILED/); assert.doesNotMatch(s.said, /all good/)
    for (const link of ['tools/signers.py', 'tools']) {          // the check as a link into a folder that git takes for a repository, with a history that is good
        r = begun(); execFileSync('git', ['clone', '-q', '--bare', r.at, path.join(r.at, 'other')], { env }); mkdirSync(path.join(r.at, 'other/tools')); for (const f of ['tools/signers.py', LIST]) copyFileSync(path.join(r.at, f), path.join(r.at, 'other', f)); for (const d of ['refs/heads', 'refs/tags', 'objects/info', 'hooks']) { mkdirSync(path.join(r.at, 'other', d), { recursive: true }); writeFileSync(path.join(r.at, 'other', d, 'keep'), '') }
        rmSync(path.join(r.at, link), { recursive: true }); symlinkSync(link === 'tools' ? 'other/tools' : '../other/tools/signers.py', path.join(r.at, link)); r.commit(null); s = step(r); assert.equal(s.ok, false, `${link} as a link: ${s.said}`)
    }
    for (const name of ['hashlib', 'json', 'os', 're', 'subprocess', 'tempfile', 'pathlib']) for (const file of [`tools/${name}.py`, `${name}.py`]) { r = begun(); r.commit(null, { [file]: fake }); s = step(r); assert.equal(s.ok, false, file); assert.match(s.said, /not signed with a key of the list/, file) }
})
test('the workflow: the check is first, all others wait for it, and nothing leaves it out', () => {
    const w = read('.github/workflows/deploy-pages.yml'), jobs = Object.fromEntries(w.split('\njobs:\n')[1].split(/^(?=  [a-z][a-z-]*:\n)/m).filter(j => /^  [a-z]/.test(j)).map(j => [j.match(/^  ([a-z-]+):/)[1], j]))
    assert.deepEqual(Object.keys(jobs), ['rehearsal', 'signer', 'gate', 'tag', 'deploy', 'verify-live']); const needs = n => (/^    needs: \[?([^\]\n]*)\]?$/m.exec(jobs[n])?.[1] || '').split(', ')
    for (const n of ['gate', 'tag', 'deploy']) { assert.ok(needs(n).includes('signer'), n); assert.match(jobs[n], /^    if: github\.ref == 'refs\/heads\/dev'$/m) } assert.deepEqual(needs('verify-live'), ['deploy'])
    assert.match(jobs.signer, /^    if: github\.ref == 'refs\/heads\/dev'$/m); assert.match(jobs.signer, /permissions:\n      contents: read\n    steps:/); assert.match(jobs.signer, /fetch-depth: 0/); assert.equal(jobs.signer.split('\n        run: |\n')[1], STEP.replace(/^(?=.)/gm, '          ')); assert.ok(STEP.includes(`"${hashOf('tools/signers.py')}  tools/signers.py"`), 'the SHA-256 of the check'); assert.match(STEP, new RegExp(`signers\\.py ${hashOf(LIST)} [0-9a-f]{64}\\n`), 'the SHA-256 of the list'); assert.equal(jobs.signer.match(/\bif:/g).length, 1)
    assert.doesNotMatch(jobs.signer, /inputs\.|secrets\.|\|\||env:/); assert.doesNotMatch(w, /continue-on-error|always\(\)|failure\(\)|cancelled\(\)/); for (const f of ['ci.yml', 'later.yml', 'release.yml']) assert.doesNotMatch(read(`.github/workflows/${f}`), /pages: write|id-token: write|deploy-pages@/, f)
})
test('the list of this repository can be read, and has public keys only', () => {
    const r = spawnSync('python3', ['-B', '-c', 'import sys; sys.path.insert(0, "tools"); import signers; print(len(signers.read(open("tools/signers.json").read())[0]))'], { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); assert.ok(Number(r.stdout) >= 1); assert.doesNotMatch(read(LIST), /PRIVATE/)
})

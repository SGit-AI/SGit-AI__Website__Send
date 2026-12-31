/* test_open_tabs.mjs: a page that is open keeps its code after a release (tools/open_tabs.py, Issues__Send #528): in a made-up repository with made-up versions, and a server on this machine as the live site.
 *   node --test tests/test_open_tabs.mjs */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.join(import.meta.dirname, '..'), dir = mkdtempSync(path.join(os.tmpdir(), 'open-tabs-')), NOW = 1800000000, HOUR = 3600, id = n => n.toString(16).padStart(10, '0'), at = (...p) => path.join(dir, ...p)
after(() => rmSync(dir, { recursive: true, force: true }))
const git = (when, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.example', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: `@${when} +0000`, GIT_COMMITTER_DATE: `@${when} +0000` } }).trim()
const put = (f, text) => { mkdirSync(path.dirname(at(f)), { recursive: true }); writeFileSync(at(f), text) }
/** A version, some hours ago: its page, and the folder of its own build alone, as when nobody keeps the one before. */
function release(n, hours, tag = true) { rmSync(at('www'), { recursive: true, force: true }); put('tools/version.json', JSON.stringify({ version: `v0.0.${n}` })); put('www/send/index.html', `<script src="/r/${id(n)}/assets/a.js">`); put(`www/r/${id(n)}/assets/a.js`, `a ${n}`); put(`www/r/${id(n)}/assets/lang/late.mjs`, `late ${n}`); const when = NOW - hours * HOUR; git(when, 'add', '-A'); git(when, 'commit', '-qm', `v0.0.${n}`); if (tag) git(when, 'tag', '-a', `v0.0.${n}`, '-m', 'x') }
const py = code => new Promise(ok => execFile('python3', ['-B', '-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'tools'))}); from pathlib import Path; import open_tabs as o; R = Path(${JSON.stringify(dir)}); N = ${NOW}\n${code}`], { encoding: 'utf8' }, (e, out, err) => ok({ out: out.trim(), err: err.trim(), ok: !e })))
const add = async (more = '') => { const r = await py(`print(json.dumps(o.add(R, N${more})))`); return r.ok ? JSON.parse(r.out.split('\n').at(-1)) : r.err }, clean = () => { git(NOW, 'checkout', '-q', '--', '.'); git(NOW, 'clean', '-fdq') }
git(NOW, 'init', '-q'); for (const [n, h] of [[1, 90], [2, 80], [3, 70], [4, 60], [5, 50], [6, 40], [7, 26], [8, 20], [9, 5]]) release(n, h); release(10, 0, false)

test('the builds of the last day go along by themselves, at least five, each as it was; twice is as once', async () => {
    const r = await add(); assert.deepEqual(r, [9, 8, 7, 6, 5].map(n => [`v0.0.${n}`, id(n), 'added'])); assert.deepEqual(readdirSync(at('www/r')).sort(), [5, 6, 7, 8, 9, 10].map(id).sort()); assert.equal(readFileSync(at('www/r', id(9), 'assets/lang/late.mjs'), 'utf8'), 'late 9'); assert.deepEqual(await add(), r); clean()
    const many = JSON.parse((await py('print(json.dumps([o.wanted([(f"v0.0.{i}", N - i * 3600) for i in range(1, 40)], N), o.wanted([(f"v0.0.{i}", N - i * 7 * 3600) for i in range(1, 40)], N), o.wanted([], N)]))')).out); assert.equal(many[0].length, 14, 'eleven releases in one day, and more'); assert.deepEqual(many[1], [1, 2, 3, 4, 5].map(i => `v0.0.${i}`)); assert.deepEqual(many[2], [])
})
test('what the repository keeps itself has to be what was live, and a build with a weakness can be dropped', async () => {
    put(`www/r/${id(9)}/assets/a.js`, 'a 9'); put(`www/r/${id(9)}/assets/lang/late.mjs`, 'late 9'); git(NOW, 'add', '-A'); git(NOW, 'commit', '-qm', 'kept'); assert.deepEqual((await add())[0], ['v0.0.9', id(9), 'there']); clean()
    put(`www/r/${id(9)}/assets/a.js`, 'other'); git(NOW, 'commit', '-qam', 'changed'); assert.match(await add(), /is not what was live as v0\.0\.9/); git(NOW, 'reset', '-q', '--hard', 'HEAD~1'); clean()
    put('tools/dropped.json', JSON.stringify([id(9), '../../x'])); assert.deepEqual((await add()).map(r => r[1]), [8, 7, 6, 5, 4].filter(n => n > 4).map(id)); assert.ok(!existsSync(at('www/r', id(9)))); put('tools/dropped.json', JSON.stringify([id(10)])); assert.match(await add(), /is the build of this release itself/); rmSync(at('tools/dropped.json')); git(NOW, 'reset', '-q', '--hard', 'HEAD~1'); clean()
})
test('a tag that is not in the history of what is published does not count, and to go back to an older version is possible', async () => {
    const was = git(NOW, 'rev-parse', 'HEAD'), n = async more => { const r = await py(`print(json.dumps(o.add(R, N${more ?? ''})))`); assert.ok(r.ok, r.err); return { builds: JSON.parse(r.out.split('\n').at(-1)).map(b => b[1]), out: r.out } }
    try {
        git(NOW, 'checkout', '-q', '-b', 'elsewhere', 'v0.0.8'); release(77, 1); git(NOW, 'checkout', '-q', '--detach', was); let r = await n(); assert.ok(!r.builds.includes(id(77))); assert.match(r.out, /::warning::the tag v0\.0\.77 is on a commit that is not in the history of HEAD/); assert.ok((await n(', history="elsewhere"')).builds.includes(id(77)), 'a rehearsal names the history'); clean()
        rmSync(at('www'), { recursive: true }); git(NOW, 'checkout', '-q', 'v0.0.8', '--', 'www'); put('tools/version.json', JSON.stringify({ version: 'v0.0.11' })); git(NOW, 'add', '-A'); git(NOW, 'commit', '-qm', 'v0.0.8 again, as v0.0.11')
        r = await n(); assert.ok(r.builds.includes(id(9)), 'whoever has the version open that was taken back keeps its code'); assert.ok(!r.builds.includes(id(8)), 'its own'); assert.ok(existsSync(at('www/r', id(8), 'assets/a.js')))
    } finally { git(NOW, 'reset', '-q', '--hard'); git(NOW, 'checkout', '-q', '-B', 'main', was); git(NOW, 'tag', '-d', 'v0.0.77'); clean() }
})
test('without the build that the live site shows nothing is published; after it, each file of each build is asked for at the live site', async () => {
    let shows = id(9), gone = '', down = false; const asked = []; const s = http.createServer((q, r) => { const f = q.url.split('?')[0]; asked.push(q.url); if (down) return r.destroy(); if (f === '/send/') return r.end(`<script src="/r/${shows}/assets/a.js">`); r.statusCode = f !== gone && existsSync(at('www', f)) ? 200 : 404; r.end() }).listen(0, '127.0.0.1'); await new Promise(ok => s.on('listening', ok)); const L = `http://127.0.0.1:${s.address().port}`, fast = 'o.time.sleep = lambda s: None\n'
    try {
        const live = () => py(`${fast}print(json.dumps(o.add(R, N, ${JSON.stringify(L)})))`); let r = await live(); assert.ok(r.ok, r.err); assert.match(r.out, new RegExp(`the live build r/${id(9)} is in`)); shows = id(3); clean(); r = await live(); assert.equal(r.ok, false); assert.match(r.err, new RegExp(`shows the build r/${id(3)}, and it is not in this release`)); assert.match(r.err, /without_live/)
        clean(); r = await py(`${fast}print(json.dumps(o.add(R, N, ${JSON.stringify(L)}, anyway=True)))`); assert.ok(r.ok, r.err); assert.match(r.out, /::warning::the live site shows .* published all the same, as asked/)
        shows = id(9); clean(); put('tools/dropped.json', JSON.stringify([id(9)])); r = await live(); assert.ok(r.ok, r.err); assert.match(r.out, new RegExp(`the live build r/${id(9)} is dropped on purpose`)); assert.ok(!existsSync(at('www/r', id(9)))); rmSync(at('tools/dropped.json'), { force: true })
        down = true; clean(); r = await live(); assert.ok(r.ok); assert.match(r.out, /::warning::.*did not say/); down = false
        const look = async () => JSON.parse((await py(`${fast}print(json.dumps(o.look(${JSON.stringify(L)}, R)))`)).out); asked.length = 0; assert.deepEqual(await look(), [[], 12]); assert.equal(asked.length, 12); assert.ok(asked.every(u => /\?via=synthetic-checks&open-tabs=\d+$/.test(u)))
        gone = `/r/${id(6)}/assets/lang/late.mjs`; asked.length = 0; assert.deepEqual(await look(), [[[gone.slice(1), 404]], 12]); assert.equal(asked.length, 15, 'what is not there is asked for again, and nothing else')
    } finally { s.closeAllConnections(); s.close(); clean() }
})
test('the deploy: it adds them before the upload and asks which build is live, and looks at the live site at the end; on another branch than dev it publishes nothing', () => {
    const w = readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8'), jobs = Object.fromEntries(w.split('\njobs:\n')[1].split(/^(?=  [a-z][a-z-]*:\n)/m).filter(j => /^  [a-z]/.test(j)).map(j => [j.match(/^  ([a-z-]+):/)[1], j])), { deploy, rehearsal } = jobs, end = jobs['verify-live'], here = t => { const i = deploy.indexOf(t); assert.ok(i > 0, t); return i }
    assert.ok(here('open_tabs.py --add --live https://send.sgit.ai $ANYWAY') < here('uses: actions/upload-pages-artifact')); assert.ok(here('fetch-tags: true') < here('open_tabs.py')); assert.match(deploy, /ANYWAY: \$\{\{ inputs\.without_live && '--anyway' \|\| '' \}\}/); assert.ok(end.indexOf('fetch-tags: true') > 0 && end.indexOf('open_tabs.py --add') < end.indexOf('open_tabs.py --look https://send.sgit.ai\n')); assert.doesNotMatch(w, /open_tabs[^\n]*\|\|/)
    assert.deepEqual(Object.keys(jobs), ['rehearsal', 'gate', 'tag', 'deploy', 'verify-live']); for (const [name, j] of Object.entries(jobs)) assert.match(j, name === 'rehearsal' ? /^    if: github\.ref != 'refs\/heads\/dev'$/m : /^    if: github\.ref == 'refs\/heads\/dev'$/m, name)
    assert.match(rehearsal, /permissions:\n      contents: read\n    steps:/); assert.doesNotMatch(rehearsal, /deploy-pages@|git push|git tag|secrets\.|: write|environment:/); assert.match(rehearsal, /name: rehearsal-/); assert.match(rehearsal, /--history origin\/dev/); assert.doesNotMatch(deploy + end, /--history/); assert.match(w, /group: \$\{\{ github\.ref == 'refs\/heads\/dev' && 'pages' \|\|/)
})

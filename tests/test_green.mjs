/* test_green.mjs: when a release may leave out the tests in the browser because exactly its files were tested already (tools/green.py, Issues__Send #534). Every answer of GitHub here is made up. One good run is
 * taken, and then one thing at a time is wrong with it: each time all tests have to run.
 *   node --test tests/test_green.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..'), read = f => readFileSync(path.join(root, f), 'utf8'), ci = read('.github/workflows/ci.yml'), deploy = read('.github/workflows/deploy-pages.yml')
const PY = String.raw`
import copy, json, sys
from datetime import datetime, timezone
sys.path.insert(0, sys.argv[1] + '/tools'); import green
given = json.load(sys.stdin); REPO, TREE, SHA = 'a/b', 'c' * 40, 'd' * 40; names = green.wanted(given['ci']); now = datetime(2026, 12, 30, 18, 0, tzinfo=timezone.utc)
RUN = {'id': 7, 'path': green.FILE, 'event': 'push', 'repository': {'full_name': 'A/b', 'id': 1}, 'head_repository': {'id': 1}, 'status': 'completed', 'conclusion': 'success', 'run_attempt': 1, 'created_at': '2026-12-30T17:00:00Z', 'head_sha': SHA, 'head_commit': {'tree_id': TREE}}
ok = lambda n: {'name': n, 'conclusion': 'success'}
JOBS = [{'name': n, 'conclusion': 'success', 'run_attempt': 1, 'steps': [ok('one'), ok('two')] + ([{'name': next(iter(green.LEFT_OUT)), 'conclusion': 'skipped'}] if n == 'gate' else [])} for n in sorted(names)]
asked = []
def find(run=None, jobs=None, total=None, tree=TREE, more=()):
    jobs = JOBS if jobs is None else jobs
    def ask(p): asked.append(p); return {'workflow_runs': [*more, {**RUN, **(run or {})}]} if '/workflows/' in p else {'total_count': len(jobs) if total is None else total, 'jobs': jobs}
    return green.find(REPO, TREE, names, ask, lambda c: tree, now)
def job(i, **more): j = copy.deepcopy(JOBS); j[i].update(more); return j
bad = {
    'another file': find({'path': '.github/workflows/other.yml'}), 'a pull request': find({'event': 'pull_request'}), 'a schedule': find({'event': 'schedule'}), 'a fork': find({'head_repository': {'id': 2}}), 'another repository': find({'repository': {'full_name': 'x/b', 'id': 1}}),
    'red': find({'conclusion': 'failure'}), 'cancelled': find({'conclusion': 'cancelled'}), 'not finished': find({'status': 'in_progress', 'conclusion': None}), 'a second try': find({'run_attempt': 2}), 'too old': find({'created_at': '2026-12-29T17:59:59Z'}), 'from tomorrow': find({'created_at': '2026-12-31T00:00:00Z'}),
    'another tree, by the API': find({'head_commit': {'tree_id': 'e' * 40}}), 'no commit in the answer': find({'head_commit': None}), 'another tree, by git': find(tree='e' * 40), 'a commit that git cannot get': find(tree=None), 'a commit with a strange name': find({'head_sha': '--upload-pack=x'}),
    'a machine is missing': find(jobs=JOBS[:-1]), 'a job more': find(jobs=JOBS + [{**JOBS[0], 'name': 'other'}]), 'a job twice': find(jobs=JOBS[:-1] + [JOBS[0]]), 'more jobs than were shown': find(total=len(JOBS) + 1), 'no jobs': find(jobs=[]),
    'a job left out': find(jobs=job(3, conclusion='skipped')), 'a job red': find(jobs=job(3, conclusion='failure')), 'a job at its second try': find(jobs=job(3, run_attempt=2)), 'a job with no steps': find(jobs=job(3, steps=[])),
    'a step left out': find(jobs=job(3, steps=[ok('one'), {'name': 'The tests, in Chromium', 'conclusion': 'skipped'}])), 'a step red': find(jobs=job(3, steps=[{'name': 'x', 'conclusion': 'failure'}]))}
def names_of(text):
    try: return sorted(green.wanted(text))
    except Exception as e: return type(e).__name__
print(json.dumps({'good': find(), 'by hand': find({'event': 'workflow_dispatch'}), 'after a bad one': find(more=[{**RUN, 'id': 6, 'conclusion': 'failure'}]), 'bad': {k: v[0] for k, v in bad.items()}, 'why': [v[1][-1] for v in bad.values()], 'names': sorted(names), 'others': [names_of(t) for t in given['others']], 'asked': asked[0]}))
`
const run = () => { const r = spawnSync('python3', ['-B', '-c', PY, root], { encoding: 'utf8', input: JSON.stringify({ ci, others: [ci.replace('  app:\n', '  app2:\n'), ci.replace(/machine: \[.*\]/, 'machine: ${{ x }}'), ci + '  more:\n    runs-on: x\n', ''] }) }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout) }

test('a whole green run of exactly these files counts, and with any one thing wrong it does not', () => {
    const r = run(); assert.equal(r.good[0], 7); assert.match(r.good[1].at(-1), /^run 7 tested exactly these files/); assert.equal(r['by hand'][0], 7); assert.equal(r['after a bad one'][0], 7)
    assert.deepEqual(Object.entries(r.bad).filter(([, n]) => n !== null), []); assert.ok(Object.keys(r.bad).length >= 27); assert.ok(r.why.every(w => w.length > 10))
    assert.equal(r.names.length, 13, 'known, gate, app and ten machines, read from ci.yml'); assert.deepEqual(r.others, ['ValueError', 'ValueError', 'ValueError', 'IndexError'], 'a ci.yml that it does not know is no answer'); assert.match(r.asked, /status=success&per_page=100&created=%3E%3D2026-12-29T18:00:00Z$/)
})
test('when it cannot find out, it says nothing, ends well, and gives the reason', () => {
    const r = spawnSync('python3', ['-B', path.join(root, 'tools/green.py'), 'no-such-owner-made-up/none'], { encoding: 'utf8', env: { ...process.env, GH_TOKEN: '', HTTPS_PROXY: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9' }, timeout: 60000 }); assert.deepEqual([r.status, r.stdout], [0, '\n'], r.stderr); assert.match(r.stderr, /all tests run\n$/)
})
test('the workflows: only the deploy asks, only the tests in the browser can be left out, and no token gets more rights', () => {
    const job = n => new RegExp(`\\n  ${n}:\\n([^]*?)(?=\\n  [a-z-]+:\\n|$)`).exec(ci.split('\njobs:\n')[1].replace(/^/, '\n'))[1], step = t => new RegExp(`- name: ${t}[^\\n]*\\n( +)([^\\n]*)`).exec(ci)[2]
    assert.equal(ci.split("needs.known.outputs.run == ''").length - 1, 3); assert.match(job('parts'), /if: needs\.known\.outputs\.run == ''/); for (const t of ['The app, end to end', 'The storyboards, validated']) assert.match(step(t), /^if: needs\.known/)
    for (const t of ['No private key in what', 'The copy of the API, byte for byte']) assert.doesNotMatch(step(t), /if:/, t); assert.doesNotMatch(job('gate'), /known/); assert.doesNotMatch(job('app').split('steps:')[0], /if:/)
    assert.match(job('known'), /ASK: \$\{\{ inputs\.known && /); assert.match(ci, /known:\n +description: [^\n]+\n +type: boolean\n +default: false/); assert.equal(ci.split('workflow_dispatch:')[1].split('workflow_call:')[0].includes('known'), false, 'not by hand on ci.yml')
    assert.match(deploy, /known: \$\{\{ !inputs\.full \}\}/); for (const w of [ci, deploy]) assert.doesNotMatch(w, /actions: (read|write)/); assert.match(deploy, /if \[ -n "\$TESTED" \]; then tests="The tests in the browser: [^"]*an earlier run/, 'the tag says that they ran earlier')
    assert.doesNotMatch(read('tools/green.py'), /headers=\{[^}]*Authorization/, 'the token does not go along to another host')
})
test('in a deploy the other machines finish when a part is red, and it still does not go live; a branch stops at the first one; and nothing is tried again by itself (Dinis, 31 Dec 2026)', () => {
    const gate = deploy.split('\n  gate:\n')[1].split(/\n  [a-z-]+:\n/)[0]; assert.match(gate, /\n    uses: \.\/\.github\/workflows\/ci\.yml\n    with:\n[^]*\n      go_on: true( |$)/m); assert.match(ci, /fail-fast: \$\{\{ !inputs\.go_on \}\}/); assert.match(ci, /GO_ON: \$\{\{ inputs\.go_on && '--go-on' \|\| '' \}\}/)
    assert.equal(ci.match(/\n      go_on:\n[^]*?default: false/g).length, 2, 'off, unless somebody says it'); for (const w of [ci, deploy]) assert.doesNotMatch(w, /continue-on-error|always\(\)|failure\(\)|!cancelled\(\)|rerun|retry/i)
    assert.match(deploy, /\n  tag:\n    if: github\.ref == 'refs\/heads\/dev'\n    needs: \[signer, gate\]\n/); assert.match(deploy, /\n  deploy:\n    if: github\.ref == 'refs\/heads\/dev'\n    needs: \[signer, gate, tag\]\n/)
})
test('a second try of the deploy publishes what it uploaded itself: both steps name it by the number of the try (run 52828697466)', () => {
    const name = 'github-pages-${{ github.run_attempt }}', publishes = deploy.split('\n  deploy:\n')[1], after = uses => publishes.split(`uses: actions/${uses}@`)[1]?.split(/\n      - |\n  [a-z-]+:\n/)[0] ?? ''
    assert.ok(after('upload-pages-artifact').includes(`\n          name: ${name}`)); assert.ok(after('deploy-pages').includes(`\n          artifact_name: ${name}`))
})

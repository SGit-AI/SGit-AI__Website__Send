/* test_files.mjs: the list of the files of each build (Issues__Send #528, point 4). The build writes /r/<id>/files.json, with the path, size and SHA-256 of every
 * file of that build, and /files.json names it with its SHA-256. Here every file is hashed again, apart from the build, and one byte changed in a copy must fail the check
 * of the gate (tools/files.py --check, and Gate.listed() of tools/check.py).
 *
 *   node --test tests/test_files.mjs          needs www/ built: python3 tools/build.py */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { stop } from './stop.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), WWW = path.join(ROOT, 'www')
if (!existsSync(path.join(WWW, 'files.json'))) stop('www/files.json is not there: run python3 tools/build.py')
const sha = b => createHash('sha256').update(b).digest('hex'), read = async f => JSON.parse(await readFile(f, 'utf8'))
const current = await read(path.join(WWW, 'files.json')), version = await read(path.join(ROOT, 'tools/version.json'))
const files = async dir => (await readdir(dir, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name))
const python = (...args) => spawnSync('python3', args, { cwd: ROOT, encoding: 'utf8' })

/** www/files.json and the folder of the build, alone, in a folder of its own. */
async function copy() {
    const at = await mkdtemp(path.join(os.tmpdir(), 'files-')), www = path.join(at, 'www')
    await cp(path.join(WWW, 'files.json'), path.join(www, 'files.json')); await cp(path.join(WWW, 'r', current.build), path.join(www, 'r', current.build), { recursive: true })
    return { at, www }
}
const checked = www => python('tools/files.py', '--check', www)
/** What the gate's own step says of a copy: its failures. */
const gate = www => JSON.parse(python('-c', `import sys, json; sys.path.insert(0, 'tools'); import check; from pathlib import Path; check.WWW = Path(${JSON.stringify(www)}); g = check.Gate(); g.listed(); print(json.dumps(g.failures))`).stdout.trim().split('\n').pop())

test('/files.json names the build that the pages load, and the SHA-256 of its list', async () => {
    const page = await readFile(path.join(WWW, 'send/index.html'), 'utf8'), [, rid] = /\/r\/([0-9a-f]{10})\/assets\//.exec(page)
    assert.deepEqual(Object.keys(current), ['version', 'build', 'list', 'sha256'])
    assert.equal(current.build, rid); assert.equal(current.version, version.version); assert.equal(current.list, `/r/${rid}/files.json`)
    assert.equal(sha(await readFile(path.join(WWW, current.list))), current.sha256)
})
test('the list has every file of the build, sorted, with its size and SHA-256, and the version and the date', async () => {
    const list = await read(path.join(WWW, current.list)), dir = path.join(WWW, 'r', current.build)
    assert.equal(list.version, version.version); assert.equal(list.date, version.date); assert.equal(list.build, current.build)
    const paths = list.files.map(f => f.path); assert.deepEqual(paths, [...paths].sort()); assert.ok(paths.length > 100, `${paths.length} files`)
    const have = (await files(dir)).filter(f => f !== path.join(dir, 'files.json'))
    assert.deepEqual(have.map(f => '/' + path.relative(WWW, f).split(path.sep).join('/')).sort(), paths, 'the same files, none more and none fewer')
    for (const f of list.files) { const b = await readFile(path.join(WWW, f.path)); assert.deepEqual({ size: b.length, sha256: sha(b) }, { size: f.size, sha256: f.sha256 }, f.path) }
})
test('the check of the gate holds a copy that is right, and fails when one byte of one file changes, its size the same', async () => {
    const { at, www } = await copy()
    try {
        const right = checked(www); assert.equal(right.status, 0, right.stdout + right.stderr); assert.deepEqual(gate(www), [])
        const list = await read(path.join(www, current.list)), one = list.files.find(f => f.path.endsWith('.js') && f.size > 10), file = path.join(www, one.path), b = await readFile(file)
        b[Math.floor(b.length / 2)] ^= 1; await writeFile(file, b); assert.equal(b.length, one.size)
        const wrong = checked(www); assert.notEqual(wrong.status, 0); assert.match(wrong.stdout, new RegExp(`^${one.path.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}: not the file of the list`, 'm'))
        const failures = gate(www); assert.equal(failures.length, 1); assert.match(failures[0], new RegExp(one.path.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')))
    } finally { await rm(at, { recursive: true, force: true }) }
})
test('a file that the list does not have, one that it has and is gone, and a list that is not the one /files.json names: each fails', async () => {
    for (const harm of [
        async www => writeFile(path.join(www, 'r', current.build, 'assets', 'more.js'), 'export const more = 1\n'),
        async www => rm(path.join(www, (await read(path.join(www, current.list))).files[0].path)),
        async www => { const f = path.join(www, current.list); await writeFile(f, (await readFile(f, 'utf8')).replace('"files": [', '"files" : [')) },
        async www => writeFile(path.join(www, 'files.json'), JSON.stringify({ ...current, build: 'ffffffffff', list: '/r/ffffffffff/files.json' }))]) {
        const { at, www } = await copy()
        try { await harm(www); const r = checked(www); assert.notEqual(r.status, 0, harm.toString()); assert.notDeepEqual(gate(www), [], harm.toString()) } finally { await rm(at, { recursive: true, force: true }) }
    }
})
test('the gate runs this check, and the build writes the list from what it hashed as it wrote', async () => {
    const gateCode = await readFile(path.join(ROOT, 'tools/check.py'), 'utf8')
    assert.match(gateCode, /def run\(self\):[\s\S]*self\.listed\(\)/)
    assert.match(await readFile(path.join(ROOT, 'tools/sitekit.py'), 'utf8'), /files\.write\(out, self\.version, rid, listed\)/)
})

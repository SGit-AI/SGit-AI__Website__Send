/* test_progress.mjs: what run.mjs says of a part that it stopped (progress.mjs), with made-up tests in a process that is really stopped.   node --test tests/test_progress.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { nearLimit, progress, tooLong } from './progress.mjs'

test('a process that is stopped in the middle: the tests that ended are counted, and the one that ran is named, not the suite around it', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'progress-')), notes = path.join(dir, 'notes'), env = { ...process.env }; delete env.NODE_TEST_CONTEXT          // or node takes it for a part of this test
    writeFileSync(path.join(dir, 'made-up.mjs'), `import { describe, test } from 'node:test'\ntest('the first', () => {})\ndescribe('a suite', () => { test('the second', () => {}); test('the third', () => new Promise(ok => setTimeout(ok, 60000))) })`)
    const child = spawn(process.execPath, ['--test', '--test-reporter=tap', '--test-reporter-destination=stdout', `--test-reporter=${new URL('progress.mjs', import.meta.url).href}`, `--test-reporter-destination=${notes}`, path.join(dir, 'made-up.mjs')], { detached: true, stdio: 'ignore', env })
    try {
        for (let i = 0; i < 150 && !(existsSync(notes) && readFileSync(notes, 'utf8').includes('the third')); i++) await new Promise(ok => setTimeout(ok, 100))
        process.kill(-child.pid, 'SIGKILL'); const p = progress(readFileSync(notes, 'utf8')); assert.equal(p.ended, 2); assert.deepEqual(p.running.map(r => r[0]), ['the third'])
    } finally { try { process.kill(-child.pid, 'SIGKILL') } catch { /* stopped */ } rmSync(dir, { recursive: true, force: true }) }
})
test('slow and hanging are told apart; nothing at all, and a line that is cut off, are no fault; a part above half of its limit is named', () => {
    const line = (at, ends, name) => JSON.stringify({ at: at * 1000, ends, suite: false, id: `0 1:1 ${name}`, name }), many = Array.from({ length: 19 }, (_, i) => [line(i * 9, false, `t${i}`), line(i * 9 + 8, true, `t${i}`)]).flat()
    assert.equal(tooLong(progress([...many, line(170, false, 'the last')].join('\n'), 180000), 180, 7), 'it was stopped after 180 seconds, and 7 are usual. 19 tests had ended, and this one was running: "the last" (for 10 s). It was still going on, so it may only be slow: look at its seconds in tests/parts.json')
    assert.match(tooLong(progress([line(0, false, 'a'), line(5, true, 'a'), line(5, false, 'b'), '{"at": 17'].join('\n'), 180000), 180, 7), /^it was stopped after 180 .* 1 tests had ended, .*"b" \(for 175 s\)\. Nothing had ended for 175 seconds: something may hang$/)
    assert.deepEqual(progress(''), { ended: 0, quiet: 0, running: [] }); assert.match(tooLong(progress(''), 180, 7), /something may hang$/)
    assert.equal(nearLimit(90, 180, 7), ''); assert.match(nearLimit(113, 180, 7), /^it took 113 of the 180 seconds .* says 7/)
})
test('run.mjs uses both', () => { const run = readFileSync(path.join(import.meta.dirname, 'run.mjs'), 'utf8'); assert.match(run, /over \? tooLong\(did, limit, p\.seconds\)/); assert.match(run, /r\.near && process\.env\.GITHUB_ACTIONS/) })

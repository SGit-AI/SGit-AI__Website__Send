/* test_memory.mjs: a test that takes too much memory is stopped before it takes the machine (memory.mjs).   node --test tests/test_memory.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { MOST, watch } from './memory.mjs'

const child = code => spawn(process.execPath, ['-e', code], { detached: true, stdio: 'ignore' }), kill = c => { try { process.kill(-c.pid, 'SIGKILL') } catch { /* it has ended */ } }
test('a process that takes more and more is found, one that takes little is left alone, and the rest of the machine does not count', async () => {
    const grows = child('const kept = []; setInterval(() => kept.push(Buffer.alloc(5e7, 1)), 100)'), small = child('setInterval(() => {}, 1000)'); let off
    try {
        let quiet = true; off = watch(small.pid, () => { quiet = false }, 300 * 1024 ** 2)
        assert.match(await Promise.race([new Promise(ok => watch(grows.pid, ok, 300 * 1024 ** 2)), new Promise(ok => setTimeout(ok, 30000, 'not found').unref())]), /^\d+\.\d GB$/); assert.ok(quiet)
    } finally { off?.(); kill(grows); kill(small) }
})
test('run.mjs watches each part, and says which one it stopped', () => { assert.equal(MOST, 3 * 1024 ** 3); const run = readFileSync(path.join(import.meta.dirname, 'run.mjs'), 'utf8'); assert.match(run, /watch\(child\.pid, held => \{ heavy = held; stop\(\) \}\)/); assert.match(run, /const why = heavy \? `it was stopped, because it held \$\{heavy\} of memory/) })

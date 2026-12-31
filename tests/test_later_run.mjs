/* test_later_run.mjs: the weekly run of the tests with a later date (.github/workflows/later.yml, Issues__Send #535, #1030). It sets its machines up exactly as ci.yml does, it runs every part, it may write nothing,
 * and it never stands for the green run of a release.
 *   node --test tests/test_later_run.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const read = f => readFileSync(path.join(import.meta.dirname, '..', f), 'utf8'), later = read('.github/workflows/later.yml'), ci = read('.github/workflows/ci.yml')
test('the machines are those of ci.yml, step for step and version for version', () => {
    const theirs = ci.split('\n  parts:\n')[1].split('    steps:\n')[1].split('      - name: The tests, in Chromium, with the accessibility check')[0], ours = later.split('says when they differ\n')[1].split('      # The end of the same steps')[0]
    assert.ok(theirs.length > 1500); assert.equal(ours, theirs); assert.equal(/machine: \[[\d, ]+\]/.exec(later)[0], /machine: \[[\d, ]+\]/.exec(ci)[0], 'as many machines, so that every part runs')
})
test('every week by itself, all parts to the end, with a date ahead; it reads and writes nothing, and no other workflow waits for it', () => {
    assert.match(later, /schedule:\n +- cron: '\d+ \d+ \* \* \d'/); assert.match(later, /run\.mjs --group "\$GROUP" --at-once 2 --go-on --later "\$DAYS"/); assert.match(later, /DAYS: \$\{\{ inputs\.days \|\| 45 \}\}/); assert.match(later, /fail-fast: false/)
    assert.deepEqual([...later.matchAll(/^ *([a-z-]+): (?:read|write)\b/gm)].map(m => m[0].trim()), ['contents: read']); assert.doesNotMatch(later, /secrets\.|\n +\$\{\{|run: .*\$\{\{/); for (const u of later.matchAll(/uses: (\S+)/g)) assert.match(u[1], /@[0-9a-f]{40}$/)
    for (const f of ['ci.yml', 'deploy-pages.yml', 'release.yml']) assert.doesNotMatch(read('.github/workflows/' + f), /later\.yml/); assert.match(read('tools/green.py'), /^FILE, .* = '\.github\/workflows\/ci\.yml'/m)
})

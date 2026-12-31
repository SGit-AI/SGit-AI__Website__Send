/* test_counted.mjs: every new feature says what is counted of it (Issues__Send #855): tools/counted.py, with made-up features, and that the gate asks it.
 *   node --test tests/test_counted.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), read = f => readFileSync(path.join(ROOT, f), 'utf8'), CODE = read('website/assets/obs/count.js'), PAGE = read('website/pages/about/privacy/index.html'), FILES = read('website/assets/app/files-count.js')
const python = (code, input) => { const r = spawnSync('python3', ['-B', '-c', `import json, sys; sys.path.insert(0, sys.argv[1]); ${code}`, path.join(ROOT, 'tools')], { input, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout.trim().split('\n').at(-1)) }
const wrong = (rows, code = CODE, page = PAGE, files = FILES) => python('import counted; f, c, p, x = json.load(sys.stdin); print(json.dumps(list(counted.wrong(f, c, p, x))))', JSON.stringify([{ sections: [{ features: rows }] }, code, page, files])), row = more => ({ feature: 'A made-up feature', status: 'trial', since: 'v0.2.50', evidence: '', ...more })

test('a new feature without the field is named, and one with a step or a reason is not', () => {
    const [no] = wrong([row()]); assert.match(no, /"A made-up feature" is new and does not say what is counted/); assert.equal(wrong([row({ since: 'v0.3.0' }), row({ since: 'v1.0.0' })]).length, 2)
    for (const counted of ['file.sent', 'secret.made, secret.opened', 'no: the page is closed, so it can send nothing']) assert.deepEqual(wrong([row({ counted })]), [], counted)
    assert.deepEqual(wrong([row({ since: 'v0.2.49' }), row({ since: 'v0.1.7' }), row({ since: '', status: 'absent' })]), [], 'the rows from before, and what is not there yet')
    assert.equal(wrong([row({ since: 'v0.2.41', evidence: 'Since v0.2.50 it takes two files' })]).length, 1, 'an old row that brings the feature of a new version')
})
test('a step that is not counted, a no without a reason, and what is no text are named', () => {
    for (const [counted, says] of [['file.sentt', /is counted by "file\.sentt", and that is no step/], ['file.sent, menu.opened', /"menu\.opened"/], ['', /is counted by ""/], ['no', /does not say why/], ['no: ', /does not say why/], ['no: later', /does not say why/], [true, /is a text/], [['file.sent'], /is a text/]]) { const all = wrong([row({ counted })]); assert.equal(all.length, 1, JSON.stringify(counted)); assert.match(all[0], says) }
    assert.equal(wrong([row({ since: 'v0.1.7', counted: 'nothing' })]).length, 1, 'also on an old row, when it says something')
})
test('the page about the counting says each step that counts, and no other', () => {
    assert.match(wrong([], CODE.replace("'file.sent'", "'file.sent', 'menu.opened'"))[0], /has to say the step menu\.opened once/); assert.match(wrong([], CODE, PAGE.replace('data-step="file.sent file.size', 'data-step="file.size'))[0], /step file\.sent once/); assert.ok(wrong([], CODE.replace("'file.sent', ", ''), PAGE, '').some(x => /says the step file\.sent, and .* does not count it/.test(x))); assert.match(wrong([], 'nothing').join('\n'), /no list of STEPS/)
})
test('the gate asks it, about the site as it is', () => {
    assert.deepEqual(python('import counted; print(json.dumps(counted.main([])))'), []); assert.deepEqual(python("import check; g = check.Gate(); check.counted.main = lambda a: ['a made-up fault']; g.counted(); print(json.dumps(g.failures))"), ['a made-up fault']); assert.match(read('tools/check.py'), /self\.reality\(\); self\.counted\(\);/)
})

test('the five file counts of #853 and #1108 are steps too: the page says each once, and a name that app/files-count.js does not send is refused', () => {
    assert.deepEqual(wrong([row({ counted: 'file.size, file.type, file.way' })]), [])
    assert.match(wrong([], CODE, PAGE.replace('data-step="file.sent file.size file.type file.way"', 'data-step="file.sent file.type file.way"'))[0], /has to say the step file\.size once/)
    assert.match(wrong([], CODE, PAGE, FILES.replace("'file.way': WAYS", "'file.way': WAYS, 'file.name': WAYS"))[0], /has to say the step file\.name once/); assert.match(wrong([], CODE, PAGE.replace('data-step="file.chosen"', ''))[0], /has to say the step file\.chosen once/)
})

test('the page names each size step, type and way that app/files-count.js can send, as written, and no other (#853; the drain keeps the same lists)', () => {
    const list = name => [...FILES.match(new RegExp(`export const ${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'([\w.-]+)'/g)].map(m => m[1])
    const line = PAGE.match(/<li data-step="file\.sent file\.size file\.type file\.way">([\s\S]*?)<\/li>/)[1], said = [...line.matchAll(/<code>([\w.-]+)<\/code>/g)].map(m => m[1])
    assert.deepEqual(said, [...list('SIZES'), ...list('TYPES'), ...list('WAYS')])
    assert.equal(list('SIZES').length, 12); assert.equal(list('TYPES').length, 11); assert.equal(list('WAYS').length, 5)
})

test('the list of jobs and steps says of each one how it is counted, and that is true (#1108; Dinis, 31 December 2026: the count goes with the billing)', () => {
    const known = ['file.chosen', 'file.sent'], faults = list => python('import counted; c, k = json.load(sys.stdin); print(json.dumps(list(counted.units(c, k))))', JSON.stringify([list, known]))
    const job = more => ({ id: 'send', count: { begun: 'file.chosen', finished: 'file.sent' }, steps: [{ id: 'send.open', count: 'page view' }, { id: 'send.inside', steps: [{ id: 'send.choose', count: 'file.chosen' }] }], ...more }), around = [{ id: 'press', count: 'no: a step says more than a press' }]
    assert.deepEqual(faults({ jobs: [job()], around }), [])
    const one = (list, says) => { const all = faults(list); assert.equal(all.length, 1, JSON.stringify(all)); assert.match(all[0], says) }
    one({ jobs: [job({ steps: [{ id: 'send.open' }] })], around }, /"send\.open" does not say what is counted/)
    one({ jobs: [job({ steps: [{ id: 'send.inside', steps: [{ id: 'send.choose', count: 'file.chosenn' }] }] })], around }, /"send\.choose" is counted by "file\.chosenn", and nothing counts that/)
    one({ jobs: [job({ steps: [{ id: 'send.open', count: 'no: ' }] })], around }, /does not say why/)
    one({ jobs: [job({ count: { begun: 'send' } })], around }, /the job "send", "begun", is counted by "send", and nothing counts that/); one({ jobs: [job({ count: undefined })], around }, /how its beginning and its end/)
    one({ jobs: [job({ steps: [] })], around }, /has no steps/); one({ jobs: [job()], around: [{ id: 'press' }] }, /"press" does not say/); one({ jobs: [], around }, /no jobs/); one({ jobs: [job()] }, /nothing around them/)
})

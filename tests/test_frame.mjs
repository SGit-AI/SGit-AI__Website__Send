/* test_frame.mjs (Issues__Send #941): the frame that tools/frame.py writes into www/frame/, and frame-put.mjs putting it into made-up sites.
 *
 *   node --test tests/test_frame.mjs        (after python3 tools/build.py)
 *
 * The sites here are made up; nothing is fetched: --from is the www/frame/ of this checkout. */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..'), FRAME = path.join(ROOT, 'www', 'frame') + path.sep
const latest = JSON.parse(readFileSync(path.join(FRAME, 'latest.json'), 'utf8')), at = path.join(FRAME, latest.version)
const put = (site, ...more) => spawnSync('node', [path.join(at, 'frame-put.mjs'), '--from', FRAME, ...more, site], { encoding: 'utf8' })
const page = (lang, title) => `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><title>${title}</title><!--send:head--><!--/send:head--></head><body><!--send:bar--><!--/send:bar--><main><h1>${title}</h1></main><!--send:foot--><!--/send:foot--></body></html>`
function site(cfg, pages) {
    const dir = mkdtempSync(path.join(tmpdir(), 'frame-')); writeFileSync(path.join(dir, 'send-frame.json'), JSON.stringify({ version: latest.version, hash: latest.hash, ...cfg }))
    for (const [file, html] of Object.entries(pages)) { mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); writeFileSync(path.join(dir, file), html) }
    return dir
}

describe('one bar for all sites of Send (#941)', () => {
    test('the folder: each file has the sha256 of its manifest, and the manifest the hash of latest.json', () => {
        const m = JSON.parse(readFileSync(path.join(at, 'manifest.json'), 'utf8')), sha = b => createHash('sha256').update(b).digest('hex')
        for (const [n, s] of Object.entries(m.files)) assert.equal(sha(readFileSync(path.join(at, n))), s, n)
        assert.equal(sha(Object.keys(m.files).sort().map(n => `${n} ${m.files[n]}\n`).join('')), m.hash); assert.equal(m.hash, latest.hash)
    })
    test('the bar: links to send.sgit.ai only, no user area, no number, no version of Send, Open Send, and the three marks', () => {
        for (const lang of ['en', 'pt']) {
            const bar = readFileSync(path.join(at, `bar.${lang}.inc`), 'utf8')
            assert.deepEqual([...new Set([...bar.matchAll(/href="([^"]+)"/g)].map(m => new URL(m[1]).origin))].sort(), ['https://github.com', 'https://send.sgit.ai'], lang)
            for (const gone of ['ni-you', 'class="cr"', 'sg-badge', ' here"', 'data-theme-pick']) assert.ok(!bar.includes(gone), `${lang}: ${gone}`)
            for (const mark of ['<!--send:made-->', '<!--send:lang-->', '<!--send:site-->']) assert.ok(bar.includes(mark), `${lang}: ${mark}`)
            assert.match(bar, lang === 'en' ? />Open Send</ : />Abrir o Send</)
        }
        const css = readFileSync(path.join(at, 'frame.css'), 'utf8')
        assert.ok(!/(^|\n)\s*(\*|body|a|\.row|\.card|\.btn)\s*\{/.test(css), 'no rule for every element, nor the classes of a site'); assert.match(css, /prefers-color-scheme: dark/)
    })
    test('a skill in both languages: the place marked, the line under the bar, the switch to the same page; again changes nothing; --check is up to date', () => {
        const dir = site({ kind: 'skill', name: { en: 'Meeting notes, made up', pt: 'Notas inventadas' }, address: 'made-up.skill.send.sgit.ai', here: 'https://send.sgit.ai/skills/', langs: ['en', 'pt'] },
            { 'index.html': page('en', 'Made up'), 'pt/index.html': page('pt', 'Inventado'), 'plain.html': '<!DOCTYPE html><html><body>no marks</body></html>' })
        let r = put(dir); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /in 2 page\(s\)/)
        const en = readFileSync(path.join(dir, 'index.html'), 'utf8'), pt = readFileSync(path.join(dir, 'pt/index.html'), 'utf8')
        assert.match(en, /<a class="nl here" href="https:\/\/send.sgit.ai\/skills\/">Skills/); assert.match(en, /<span class="at-kind">Skill<\/span> <b>Meeting notes, made up<\/b>/)
        assert.match(en, new RegExp(`<link rel="stylesheet" href="/_send-frame/${latest.version}/frame.css">`)); assert.ok(existsSync(path.join(dir, '_send-frame', latest.version, 'menu.js')))
        assert.match(en, /<a href="\/pt\/" lang="pt"/); assert.match(pt, /<a href="\/" lang="en"/); assert.match(pt, /Todas as skills/); assert.match(pt, /Abrir o Send/)
        assert.ok(!en.includes('at-made'), 'only a demo says that all in it is made up'); assert.equal(readFileSync(path.join(dir, 'plain.html'), 'utf8'), '<!DOCTYPE html><html><body>no marks</body></html>')
        r = put(dir); assert.match(r.stdout, /in 0 page\(s\)/, 'a second run writes the same'); assert.equal(put(dir, '--check').status, 0)
    })
    test('a demo in one language: the notice above the bar, no switch; a frame that does not match the pinned hash is refused, and nothing is written', () => {
        const dir = site({ kind: 'demo', name: 'Two rooms, made up', address: 'made-up.demo.send.sgit.ai' }, { 'index.html': page('en', 'Two rooms') })
        assert.equal(put(dir).status, 0); const html = readFileSync(path.join(dir, 'index.html'), 'utf8')
        assert.match(html, /<p class="at-made"><b>A demo.<\/b> Everything in it is made up.<\/p>/); assert.ok(!html.includes('sg-lang'))
        const bad = site({ kind: 'skill', name: 'x', address: 'x.skill.send.sgit.ai', hash: 'a'.repeat(64) }, { 'index.html': page('en', 'X') }), r = put(bad)
        assert.equal(r.status, 2); assert.match(r.stderr, /not the one that send-frame.json pins/); assert.ok(readFileSync(path.join(bad, 'index.html'), 'utf8').includes('<!--send:bar--><!--/send:bar-->'))
        const old = site({ kind: 'tool', name: 'x', address: 'x.tool.send.sgit.ai', version: 'v0.0.1', hash: 'b'.repeat(64) }, {}), c = put(old, '--check')
        assert.equal(c.status, 1); assert.match(c.stdout, new RegExp(`behind\\. send.sgit.ai has the frame ${latest.version.replace(/\./g, '\\.')}`))
    })
    test('a frozen version never changes: a build whose frame differs from the released one of the same version stops', () => {
        const py = `import sys, json, shutil, tempfile, pathlib; sys.path.insert(0, 'tools'); import frame
t = pathlib.Path(tempfile.mkdtemp()); www = t / 'www'
for p in ('tools/index.html', 'pt/tools/index.html'): (www / p).parent.mkdir(parents=True, exist_ok=True); shutil.copyfile('www/' + p, www / p)
frame.FROZEN = t / 'frames'; shutil.copytree('www/frame/${latest.version}', frame.FROZEN / '${latest.version}')
same = frame.write(www)
m = json.loads((frame.FROZEN / '${latest.version}' / 'manifest.json').read_text()); m['files']['menu.js'] = '0' * 64; (frame.FROZEN / '${latest.version}' / 'manifest.json').write_text(json.dumps(m))
shutil.rmtree(www / 'frame')
try: frame.write(www); print(same, 'built')
except SystemExit as e: print(same, 'stopped:', e)`
        const out = execFileSync('python3', ['-c', py], { cwd: ROOT, encoding: 'utf8' }).trim()
        assert.match(out, new RegExp(`^${latest.version.replace(/\./g, '\\.')} stopped: frame.py: the frame of ${latest.version.replace(/\./g, '\\.')} was released and is different now`))
    })
})

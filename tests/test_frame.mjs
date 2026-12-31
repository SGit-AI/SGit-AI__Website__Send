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
import { createServer } from 'node:http'
import { launch } from './chromium.mjs'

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
            assert.deepEqual([...new Set([...bar.matchAll(/href="([^"]+)"/g)].map(m => new URL(m[1]).origin))].sort(), ['https://github.com', 'https://send.sgit.ai', 'https://video-recorder.tool.sovereignweb.site'], lang)
            for (const gone of ['ni-you', 'sf-cr', 'sg-badge', 'here"', 'data-theme-pick']) assert.ok(!bar.includes(gone), `${lang}: ${gone}`)
            const plain = [...bar.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].split(' ')).filter(c => !c.startsWith('sf-')); assert.deepEqual(plain, [], `${lang}: every class has the prefix sf-`)
            for (const mark of ['<!--send:made-->', '<!--send:lang-->', '<!--send:site-->']) assert.ok(bar.includes(mark), `${lang}: ${mark}`)
            assert.match(bar, lang === 'en' ? />Open Send</ : />Abrir o Send</)
        }
        const css = readFileSync(path.join(at, 'frame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
        assert.ok(!/(^|\n|\})\s*(\*|body|html|a|h2|:root)\s*[{,]/.test(css), 'no rule for every element, nor on :root'); assert.match(css, /prefers-color-scheme: dark\) \{\n:is\(\.sf-sg-header, \.sf-sg-footer\)\.sf-dark/)
        const plain = [...css.matchAll(/([^{}]+)\{/g)].flatMap(m => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map(c => c[1])).filter(c => !c.startsWith('sf-')); assert.deepEqual([...new Set(plain)], [], 'every class in frame.css has the prefix')
        const js = readFileSync(path.join(at, 'menu.js'), 'utf8'); assert.match(js, /'nav\.sf-site'/); assert.match(js, /classList\.toggle\('sf-open'/)
    })
    test('a skill in both languages: the place marked, the line under the bar, the switch to the same page; again changes nothing; --check is up to date', () => {
        const dir = site({ kind: 'skill', name: { en: 'Meeting notes, made up', pt: 'Notas inventadas' }, address: 'made-up.skill.send.sgit.ai', here: 'https://send.sgit.ai/skills/', langs: ['en', 'pt'] },
            { 'index.html': page('en', 'Made up'), 'pt/index.html': page('pt', 'Inventado').replace('lang="pt"', 'lang=pt'), 'plain.html': '<!DOCTYPE html><html><body>no marks</body></html>' })
        let r = put(dir); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /in 2 page\(s\) of .*, 2 changed/)
        const en = readFileSync(path.join(dir, 'index.html'), 'utf8'), pt = readFileSync(path.join(dir, 'pt/index.html'), 'utf8')
        assert.match(en, /<a class="sf-nl sf-here" href="https:\/\/send.sgit.ai\/skills\/">Skills/); assert.equal((en.match(/sf-here/g) ?? []).length, 2, 'the group and its entry'); assert.match(en, /<span class="sf-at-kind">Skill<\/span> <b>Meeting notes, made up<\/b>/)
        assert.match(en, new RegExp(`<link rel="stylesheet" href="/_send-frame/${latest.version}/frame.css">`)); assert.ok(existsSync(path.join(dir, '_send-frame', latest.version, 'menu.js')))
        assert.match(en, /<a href="\/pt\/" lang="pt"/); assert.match(pt, /<a href="\/" lang="en"/); assert.match(pt, /aria-label="Todas as skills"><span class="sf-at-all-s">Todas<\/span><span class="sf-at-all-l">Todas as skills<\/span>/, 'lang=pt with no quotes is Portuguese too; on a phone the first word'); assert.match(pt, /Abrir o Send/)
        assert.ok(!en.includes('at-made'), 'only a demo says that all in it is made up'); assert.ok(!en.includes('sf-dark'), 'light, unless the site says it has a dark look'); assert.equal(readFileSync(path.join(dir, 'plain.html'), 'utf8'), '<!DOCTYPE html><html><body>no marks</body></html>')
        r = put(dir); assert.match(r.stdout, /in 2 page\(s\) of .*, 0 changed/, 'a second run writes the same'); assert.equal(put(dir, '--check').status, 0)
    })
    test('a demo in one language: the notice above the bar, no switch; a frame that does not match the pinned hash is refused, and nothing is written', () => {
        const dir = site({ kind: 'demo', name: 'Two rooms, made up', address: 'made-up.demo.send.sgit.ai' }, { 'index.html': page('en', 'Two rooms') })
        assert.equal(put(dir).status, 0); const html = readFileSync(path.join(dir, 'index.html'), 'utf8')
        assert.match(html, /<p class="sf-at-made"><b>A demo.<\/b> Everything in it is made up.<\/p>/); assert.ok(!html.includes('sg-lang'))
        const tool = site({ kind: 'tool', name: 'Cards, made up', address: 'made-up.tool.send.sgit.ai' }, { 'index.html': page('en', 'Cards') }); assert.equal(put(tool).status, 0)
        const marked = [...readFileSync(path.join(tool, 'index.html'), 'utf8').matchAll(/<a class="sf-(nl|sl) sf-here"[^>]*>([^<]+)/g)].map(m => m[2]); assert.deepEqual(marked, ['Tools', 'All tools'], 'a tool marks Tools and its entry, not Open (cl-1.send.design)')
        for (const [cfg, why] of [[{ kind: 'toString' }, 'kind'], [{ kind: 'skill', langs: ['fr'] }, 'langs'], [{ kind: 'skill', dark: 'yes' }, 'dark']]) {
            const odd = site({ name: 'x', address: 'x.skill.send.sgit.ai', ...cfg }, { 'index.html': page('en', 'X') }), r = put(odd); assert.equal(r.status, 2, why); assert.ok(readFileSync(path.join(odd, 'index.html'), 'utf8').includes('<!--send:bar--><!--/send:bar-->'), why)
        }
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
    test('the frame of the version that is being made is not kept yet: the gate says so, and names the folder', () => {
        const out = execFileSync('python3', ['-c', `import sys, tempfile, pathlib; sys.path.insert(0, 'tools'); import frame
t = pathlib.Path(tempfile.mkdtemp()); (t / 'v0.0.1').mkdir(); print(frame.early('v0.0.2', t)); print(frame.early('v0.0.1', t))`], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
        assert.equal(out[0], 'None'); assert.match(out[1], /^website\/frames\/v0\.0\.1\/ is there, .* A frame is frozen in the next version/); assert.match(readFileSync(path.join(ROOT, 'tools/check.py'), 'utf8'), /if wrong := frame\.early\(v\['version'\]\): self\.fail\(wrong\)/)
    })
    test('in Chromium, beside the styles of a site (.row, .site, .open, h2, button): the bar and the foot keep their own; a light site stays light on a dark device; "dark": true follows it', { timeout: 120000 }, async () => {
        const hostile = '<style>.row { background: #fdd; padding: 9px } .site, .open, .ni, .nl, .sub { background: #fdd; color: #f0f } h2 { color: purple; font-size: 3rem } button { border: 4px solid red } ul { list-style: square; padding-left: 3em } b { color: red } svg { width: 60px }</style>'
        const make = dark => site({ kind: 'skill', name: 'Made up', address: 'made-up.skill.send.sgit.ai', langs: ['en'], ...(dark ? { dark: true } : {}) }, { 'index.html': page('en', 'Made up').replace('</head>', hostile + '</head>') })
        const serve = dir => new Promise(ok => { const s = createServer((q, r) => { const f = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); try { const b = readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(b) } catch { r.writeHead(404); r.end() } }).listen(0, '127.0.0.1', () => ok(s)) })
        const light = make(false), dark = make(true); assert.equal(put(light).status, 0); assert.equal(put(dark).status, 0)
        const browser = await launch(), axe = process.env.AXE && readFileSync(path.join(process.env.AXE, 'axe.min.js'), 'utf8')
        try {
            for (const [dir, isDark] of [[light, false], [dark, true]]) for (const scheme of ['light', 'dark']) {
                const s = await serve(dir), p = await browser.newPage({ colorScheme: scheme, viewport: { width: 1280, height: 800 } })
                try {
                    await p.goto(`http://127.0.0.1:${s.address().port}/`)
                    const r = await p.evaluate(() => { const g = (q, k) => getComputedStyle(document.querySelector(q))[k]; return { row: g('.sf-sg-header .sf-row', 'backgroundColor'), nl: g('.sf-nl', 'color'), h2: g('.sf-sg-footer h2', 'color'), size: g('.sf-sg-footer h2', 'fontSize'), ul: g('.sf-sg-footer ul', 'listStyleType'), root: g('html', 'colorScheme'), head: g('.sf-sg-header', 'backgroundColor'), toggle: g('.sf-nav-toggle', 'borderTopColor'), b: g('.sf-at-in b', 'color'), logo: g('.sf-sg-logo svg', 'width') } })
                    assert.notEqual(r.row, 'rgb(255, 221, 221)', 'the .row of the site does not reach the bar'); assert.notEqual(r.nl, 'rgb(255, 0, 255)'); assert.notEqual(r.h2, 'rgb(128, 0, 128)', 'the foot has its own h2'); assert.equal(r.size, '16px'); assert.equal(r.ul, 'none'); assert.notEqual(r.b, 'rgb(255, 0, 0)', 'the name in the line under the bar'); assert.equal(r.logo, '132px', 'the logo keeps its size')
                    assert.equal(r.root, 'normal', 'color-scheme only on the bar and the foot')
                    const darkNow = isDark && scheme === 'dark'; assert.equal(r.head === 'rgba(26, 26, 46, 0.92)', darkNow, `${isDark ? 'dark site' : 'light site'} on a ${scheme} device: ${r.head}`)
                    if (axe) { await p.addScriptTag({ content: axe }); const v = await p.evaluate(() => axe.run({ include: [['.sf-sg-header'], ['.sf-sg-footer']] }).then(x => x.violations.map(v => `${v.id}: ${v.nodes.length} ${v.nodes.slice(0, 3).map(n => n.target + ' ' + (n.any[0]?.message ?? '')).join(' / ')}`))); assert.deepEqual(v, [], `axe, ${isDark}, ${scheme}`) }
                } finally { await p.close(); s.close() }
            }
        } finally { await browser.close() }
    })
})

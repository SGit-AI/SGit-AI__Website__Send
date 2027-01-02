/* test_versions.mjs: one version of the code for each page, never a mix of two (tools/versions.py). A page of this build loads its code only
 * from its own folder, /r/<id>/; a page that a browser kept from v0.2.13 still finds its own files at /assets/, after the release; and the
 * folders of the releases that tools/release.json keeps are there.
 *
 *   SEND_API=<checkout> node --test tests/test_versions.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import * as M from './browser.mjs'
const { visitor, go, WAIT } = M
before(M.start); after(M.end)

const CODE = /\.(m?js|css)$/, built = async () => (await readdir(path.join(M.WWW, 'r'))).filter(d => /^[0-9a-f]{10}$/.test(d))
const ridOf = async () => { const t = await readFile(path.join(M.WWW, 'send/index.html'), 'utf8'); return /\/r\/([0-9a-f]{10})\/assets\//.exec(t)[1] }
/** Every request for code that a page makes, as paths. */
const watch = v => { const got = []; v.context.on('request', q => { const u = new URL(q.url()); if (u.origin === M.origin && CODE.test(u.pathname)) got.push(u.pathname) }); return got }

describe('one version of the code for each page', () => {
    test('the build: every page names its code in its own folder, with the import map to it; the folders to keep are there', async () => {
        const rid = await ridOf(), keep = JSON.parse(await readFile(path.join(M.ROOT, 'tools/release.json'), 'utf8')).keep
        for (const id of keep) assert.ok(existsSync(path.join(M.WWW, 'r', id, 'assets')), 'kept: ' + id)
        assert.deepEqual((await built()).filter(d => d !== rid && !keep.includes(d)), [], 'no other folder')
        for (const p of ['index.html', 'send/index.html', 'open/index.html', 'secret/index.html', 'secret/share/index.html', 'keys/index.html', 'login/index.html', 'about/index.html']) {
            const t = await readFile(path.join(M.WWW, p), 'utf8')
            assert.doesNotMatch(t.replace(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/g, ''), /(src|href)="\/assets\/[^"]+\.(m?js|css)"/, p + ': code outside its folder')
            assert.match(t, new RegExp(`<script type="importmap">\\{"imports":\\{"/assets/":"/r/${rid}/assets/"\\}`), p + ': the import map')
        }
    })
    test('/assets/ holds only the code frozen at v0.2.13: what came later is only in its folder, so no old copy of it is served (security round 172)', async () => {
        for (const later of ['boot.js', 'feedback/setup.mjs', 'feedback/envelope.mjs', 'feedback/page.mjs', 'feedback/button.mjs']) {
            assert.ok(!existsSync(path.join(M.WWW, 'assets', later)), '/assets/' + later); assert.ok(existsSync(path.join(M.WWW, 'r', await ridOf(), 'assets', later)), 'r/<id>/assets/' + later)
        }
    })
    test('the copies have no comments, and each still parses and exports the same names as its readable file', async () => {
        const rid = await ridOf(), base = path.join(M.WWW, 'r', rid, 'assets'), src = path.join(M.ROOT, 'website/assets')
        const walk = async d => (await Promise.all((await readdir(d, { withFileTypes: true })).map(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))).flat()
        const names = t => [...t.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s+(\w+)/gm)].map(m => m[1]).concat([...t.matchAll(/^export\s*\{([^}]*)\}/gm)].flatMap(m => m[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()))).sort().join(',')
        let n = 0, smaller = 0
        for (const f of (await walk(base)).filter(f => /\.m?js$/.test(f))) {
            const rel = path.relative(base, f); if (!existsSync(path.join(src, rel))) continue
            const o = await readFile(path.join(src, rel), 'utf8'), c = await readFile(f, 'utf8'); n++
            if (c === o) continue          // a copy of somebody's file, checked by its hash, stays byte for byte
            assert.match(c.split('\n')[0], new RegExp(`website/assets/${rel.replace(/[.]/g, '\\.')} of github\\.com/SGit-AI/SGit-AI__Website__Send`), rel + ': says where the readable file is')
            const parses = (t, args) => { try { execFileSync(process.execPath, args, { input: t, stdio: ['pipe', 'pipe', 'pipe'] }); return true } catch { return false } }
            for (const args of [['--input-type=module', '--check'], ['--check']]) if (parses(o, args)) { assert.ok(parses(c, args), rel + ': parses as its readable file does'); break }
            assert.equal(names(c), names(o), rel + ': the same exports'); if (c.length < o.length) smaller++
        }
        assert.ok(n > 100 && smaller > n / 2, `${n} copies, ${smaller} smaller`)
    })
    test('every style sheet without comments has exactly the rules of its readable file, in a real browser, and travels with no comment but the first line', async () => {
        const rid = await ridOf(), at = path.join(M.WWW, 'r', rid, 'assets'), from = path.join(M.WWW, '../website/assets'), { page } = await visitor(); await go(page, '/about/'); let n = 0, rules = 0
        for (const f of (await readdir(at, { recursive: true })).filter(f => f.endsWith('.css') && !f.split(path.sep).includes('vendor'))) {
            const [copy, source] = await Promise.all([at, from].map(d => readFile(path.join(d, f), 'utf8'))); if (copy === source) continue
            const both = await page.evaluate(all => all.map(t => { const s = new CSSStyleSheet(); s.replaceSync(t); return [...s.cssRules].map(r => r.cssText) }), [copy.replaceAll(`/r/${rid}/assets/`, '/assets/'), source]); assert.deepEqual(both[0], both[1], f); n++; rules += both[0].length
            const ends = copy.split('\n').slice(1).filter(l => /^[^"]*\/\*(?:(?!\*\/).)*\*\/\s*$/.test(l) && !/[0-9a-f]{64}/.test(l)); assert.deepEqual(ends, [], f)
        }
        const lean = text => execFileSync('python3', ['-c', 'import sys; sys.path.insert(0, "tools"); import versions; sys.stdout.write(versions.lean(sys.argv[1], "x.css", True).split("\\n", 1)[1])', text], { cwd: path.join(M.WWW, '..'), encoding: 'utf8' })
        for (const q of ['"', "'"]) for (const kept of [`a::before { content: ${q}/* x */`, `a { background: url(${q}/* x */`]) assert.equal(lean(kept), kept, 'inside a string nothing is a comment'); assert.equal(lean("a { content: 'x'; }   /* gone */"), "a { content: 'x'; }")
        assert.ok(n > 10 && rules > 1000, `${n} sheets, ${rules} rules`)
    })
    test('every copy without comments has the syntax tree of its readable file: no line of code was taken for a comment (security round 168)', async () => {
        const { parse } = await import('./vendor/acorn/8.19.2/acorn.mjs'), rid = await ridOf(), base = path.join(M.WWW, 'r', rid, 'assets'), src = path.join(M.ROOT, 'website/assets')
        const walk = async d => (await Promise.all((await readdir(d, { withFileTypes: true })).map(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))).flat()
        const tree = t => { for (const sourceType of ['module', 'script']) { try { return JSON.stringify(parse(t, { ecmaVersion: 'latest', sourceType }), (k, v) => ['start', 'end', 'raw', 'loc', 'range'].includes(k) ? undefined : typeof v === 'bigint' ? `${v}n` : v) } catch { /* the other kind */ } } return null }
        let n = 0
        for (const f of (await walk(base)).filter(f => /\.m?js$/.test(f))) {
            const rel = path.relative(base, f); if (!existsSync(path.join(src, rel))) continue
            const o = await readFile(path.join(src, rel), 'utf8'), c = (await readFile(f, 'utf8')).replaceAll(`/r/${rid}/assets/`, '/assets/'); if (c === o) continue
            const a = tree(o); assert.ok(a, rel + ': the readable file parses'); assert.equal(tree(c), a, rel + ': the same syntax tree'); n++
        }
        assert.ok(n > 100, `${n} copies compared`)
    })
    for (const p of ['/', '/send/', '/open/', '/secret/share/', '/keys/']) test(`${p}: all its code comes from its own folder, the modules it loads later too`, async () => {
        const v = await visitor(), got = watch(v), rid = await ridOf(); await go(v.page, p); await v.page.waitForLoadState('networkidle')
        await v.page.evaluate(() => import('/assets/app/ui.js'))          // an import() of /assets/, as a page's code or a test makes it
        assert.ok(got.length > 3, p + ': loads code'); assert.deepEqual(got.filter(u => !u.startsWith(`/r/${rid}/`) && !/^\/api\/v\d+\.\d+\.\d+\//.test(u)), [], p + ': nothing from another version (the API is its pinned copy)'); assert.deepEqual(v.faults, [])
    })
    for (const name of ['index', 'send', 'open', 'secret-share']) test(`a page kept from v0.2.13 (${name}) still finds its own files after the release, and works`, async () => {
        const v = await visitor(), got = watch(v), to = name === 'index' ? '/' : '/' + name.replace('-', '/') + '/', old = await readFile(path.join(M.ROOT, 'tests/old-html', `v0.2.13-${name}.html`), 'utf8')
        await v.context.route(M.origin + to, r => r.fulfill({ contentType: 'text/html', body: old })); await go(v.page, to); await v.page.waitForLoadState('networkidle')
        assert.ok(got.length > 3); assert.deepEqual(got.filter(u => !u.startsWith('/assets/')), [], 'only the files of its own time')
        for (const u of got) assert.ok(existsSync(path.join(M.WWW, u)), 'there: ' + u)
        assert.deepEqual(v.faults, [], 'no error')
        if (name === 'send') await v.page.waitForSelector('#file', { state: 'attached', timeout: WAIT })
    })
})

test('the version history: one page for each line, every version once, and each with its code, or with the version in which it went live (issue 528)', async () => {
    const { versions: all } = JSON.parse(await readFile(path.join(M.ROOT, 'website/data/versions.json'), 'utf8')), seen = []
    for (const [page, line] of [['versions', 'v0.2.'], ['versions/0.1', 'v0.1.']]) {
        const html = await readFile(path.join(M.ROOT, 'www', page, 'index.html'), 'utf8'), rows = [...html.matchAll(/<tr><td><strong>(v[\d.]+)<\/strong>(.*?)<\/tr>/gs)]
        for (const [, v, row] of rows) { assert.ok(v.startsWith(line), `${v} on /${page}/`); seen.push(v); assert.match(row, /https:\/\/github\.com\/SGit-AI\/SGit-AI__Website__Send\/tree\/v0\.\d+\.\d+"/, v); if (all.find(x => x.version === v).released) assert.ok(row.includes(`/tree/${v}"`), v) }
    }
    assert.deepEqual(seen, all.map(v => v.version))
})
test('the version history says when each version went live, in UTC, newest first; the newest one takes its time from the server', async () => {
    const { versions: all } = JSON.parse(await readFile(path.join(M.ROOT, 'website/data/versions.json'), 'utf8')), gone = all.filter(v => v.released), live = gone.filter(v => v.released !== true)
    assert.deepEqual(gone.map(v => v.released === true).sort().reverse(), gone.map(v => v.released === true), 'true, for a minute that is not known yet, stands only above every version that has its minute')
    for (const v of live) assert.match(v.released, /^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/, v.version)
    assert.deepEqual(live.map(v => v.released), live.map(v => v.released).sort().reverse())
    const html = await readFile(path.join(M.WWW, 'versions/index.html'), 'utf8'); for (const v of live.filter(v => v.version.startsWith('v0.2.'))) assert.ok(html.includes(`<strong>${v.version}</strong></td><td>${v.released.slice(0, 10)}, ${v.released.slice(11, 16)}</td>`), v.version)
    for (const [header, shows] of [['Tue, 29 Dec 2026 19:02:46 GMT', /^2026-12-29, 19:02$/], [new Date().toUTCString(), /^\d{4}-\d\d-\d\d$/]]) {
        const v = await visitor();          // Chromium gives lastModified in the time zone of the machine, not of the test: GitHub's is UTC, as London in winter
        await v.context.route('**/versions/', async r => { const got = await r.fetch(); await r.fulfill({ response: got, headers: { ...got.headers(), 'last-modified': header } }) })
        await v.page.goto(M.origin + '/versions/', { waitUntil: 'load' }); assert.match(await v.page.locator('main tbody td:nth-child(2)').first().innerText(), shows); assert.deepEqual(v.faults, []); await v.context.close()
    }
})
test('a version whose minute is not known yet, and is not the newest: its day, its own code, what changed since the one before, and never as part of another version (issue 1276)', async () => {
    const at = await mkdtemp(path.join(tmpdir(), 'versions-')), v = (n, more) => ({ version: `v0.2.${n}`, date: '2027-01-01', title: 'Made up', notes: 'Nothing.', ...more })
    try {
        await mkdir(path.join(at, 'website/data'), { recursive: true }); await writeFile(path.join(at, 'website/data/versions.json'), JSON.stringify({ links: {}, versions: [v(5), v(4, { released: true }), v(3, { released: true }), v(2), v(1, { released: '2027-01-01T09:05Z' })] }))
        const out = execFileSync('python3', ['-B', '-c', `import sys, types; from pathlib import Path; sys.path.insert(0, sys.argv[1]); import sitekit; print(sitekit.Site.versions_md(types.SimpleNamespace(root=Path(sys.argv[2]), cfg={'source': 'https://x.example'}, pages=[]), '0.2'))`, path.join(M.ROOT, 'tools'), at], { encoding: 'utf8' })
        const own = (n, before) => `[v0.2.${n}](https://x.example/tree/v0.2.${n})` + (before ? `, [what changed](https://x.example/compare/v0.2.${before}...v0.2.${n})` : ''), rows = out.trim().split('\n').slice(2).map(r => { const c = r.split(' | '); return [c[1], c[3].replace(/ \|$/, '')] })
        assert.deepEqual(rows, [['2027-01-01', own(5, 4)], ['2027-01-01', own(4, 3)], ['2027-01-01', own(3, 1)], ['2027-01-01', 'with [v0.2.3](https://x.example/tree/v0.2.3)'], ['2027-01-01, 09:05', own(1)]])
    } finally { await rm(at, { recursive: true, force: true }) }
})
const dropOn = async (page, at = 'body') => {
    const dt = await page.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(new File(['made-up words'], 'made-up-tulips.txt', { type: 'text/plain' })); return d })
    await page.dispatchEvent(at, 'dragover', { dataTransfer: dt }); const lit = await page.evaluate(() => document.documentElement.classList.contains('dragging'))
    await page.dispatchEvent(at, 'drop', { dataTransfer: dt }); return lit
}
describe('never silence: the first script of a page (boot.js)', () => {
    test('/send/: a file dropped anywhere before the code is there: the page lights up, says "Got it" at once, and the box takes the file when its code comes', async () => {
        const v = await visitor(), { page } = v; let release; const waits = new Promise(ok => { release = ok })
        await v.context.route('**/assets/app/send.js', async r => { await waits; await r.continue() })
        await page.goto(M.origin + '/send/', { waitUntil: 'commit' }); await page.waitForSelector('#send-form', { state: 'attached', timeout: WAIT })
        assert.ok(await dropOn(page, 'h1'), 'the whole page lights up'); assert.match(await page.innerText('#boot-say'), /Got it/)
        release(); await page.waitForSelector('#send-form[data-stage="file"]', { timeout: WAIT }); assert.equal(await page.locator('#boot-say').count(), 0, 'its words go when the page has it'); assert.deepEqual(v.faults, [])
    })
    test('/send/ with a module of another version, which lacks a name the others import: it says the page did not load well, with a button that loads it again', async () => {
        const v = await visitor(), { page } = v
        await v.context.route('**/r/*/assets/app/ui.js', r => r.fulfill({ contentType: 'text/javascript', body: 'export const made_up_other_version = 1\n' }))          // what the bug of v0.2.13 did: an import that does not fit
        await go(page, '/send/'); await page.waitForSelector('#boot-say.bad', { timeout: WAIT }); assert.match(await page.innerText('#boot-say'), /did not load well/)
        assert.equal(await page.getByRole('button', { name: 'Load it again' }).count(), 1); await dropOn(page, 'h1'); assert.equal(page.url(), M.origin + '/send/', 'a drop does not take the browser away')
    })
    test('/open/: a module that never comes: after 10 seconds it says so, and a drop meanwhile is answered', async () => {
        const v = await visitor(), { page } = v; await page.clock.install()
        await v.context.route('**/assets/app/open.js', () => {})          // never answered
        await page.goto(M.origin + '/open/', { waitUntil: 'commit' }); await page.waitForSelector('#early, h1', { state: 'attached', timeout: WAIT })
        await dropOn(page, 'h1'); assert.match(await page.innerText('#boot-say'), /Got it/); await page.clock.fastForward(10_500)
        await page.waitForSelector('#boot-say.bad', { timeout: WAIT }); assert.match(await page.innerText('#boot-say'), /slow to load/); assert.equal(await page.getByRole('button', { name: 'Load it again' }).count(), 1)
    })
    test('the home page: a press on "Swap keys with somebody" before its code is there is kept, and the swap starts when the code comes (#573)', async () => {
        const v = await visitor(), { page } = v; let release; const waits = new Promise(ok => { release = ok })
        await v.context.route('**/assets/app/send.js', async r => { await waits; await r.continue() })
        await page.goto(M.origin + '/', { waitUntil: 'commit' }); await page.waitForSelector('#swap-keys', { state: 'visible', timeout: WAIT })
        await page.click('#swap-keys'); await page.waitForSelector('#boot-say', { timeout: WAIT }); assert.match(await page.innerText('#boot-say'), /Got it/)
        release(); await page.waitForSelector('#swap-first-name, #swap-picture img', { timeout: WAIT }); assert.equal(await page.locator('#boot-say').count(), 0, 'the words go when the code comes'); assert.deepEqual(v.faults, [])
    })
    test('/send/: slow is not broken: after 10 seconds it says the page is slow, a file dropped then is kept, and when the code comes the words go and the file is there', async () => {
        const v = await visitor(), { page } = v; let release; const waits = new Promise(ok => { release = ok }); await page.clock.install()
        await v.context.route('**/assets/app/send.js', async r => { await waits; await r.continue() })
        await page.goto(M.origin + '/send/', { waitUntil: 'commit' }); await page.waitForSelector('#send-form', { state: 'attached', timeout: WAIT }); await page.clock.fastForward(10_500)
        await page.waitForSelector('#boot-say.bad', { timeout: WAIT }); assert.match(await page.innerText('#boot-say'), /slow to load/)
        await dropOn(page, 'h1'); assert.match(await page.innerText('#boot-say'), /slow to load/, 'still said, and the file is kept')
        release(); await page.waitForSelector('#send-form[data-stage="file"]', { timeout: WAIT }); assert.equal(await page.locator('#boot-say').count(), 0, 'the words go when the code comes'); assert.deepEqual(v.faults, [])
    })
})

describe('the Send API from this site (security: the same-origin copy)', () => {
    test('the published copy is the release, byte for byte, against its own manifest', async () => {
        const pin = JSON.parse(await readFile(path.join(M.ROOT, 'tools/api.json'), 'utf8')), manifest = JSON.parse(await readFile(path.join(M.ROOT, 'tools/api-manifest.json'), 'utf8')), { createHash } = await import('node:crypto')
        let n = 0
        for (const [name, e] of Object.entries(manifest.entries).filter(([name]) => /^(send|vendor)\//.test(name))) {
            const f = path.join(M.WWW, 'api', pin.release, name); assert.ok(existsSync(f), 'published: ' + name)
            assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'), e.sha256, name); n++
        }
        assert.ok(n > 20); assert.equal(await readFile(path.join(M.WWW, 'api', pin.release, 'manifest.json'), 'utf8'), await readFile(path.join(M.ROOT, 'tools/api-manifest.json'), 'utf8'))
    })
    test('with api.send.sgit.ai blocked, a page under its real policy loads the API and the vault library from here, every file checked', async () => {
        const v = await visitor(), { page } = v, other = []; await v.context.route('https://api.send.sgit.ai/**', r => { other.push(r.request().url()); return r.abort() })
        const got = []; v.context.on('request', q => { if (q.url().includes('/api/')) got.push(new URL(q.url()).pathname) })
        await go(page, '/open/'); await page.waitForLoadState('networkidle')
        assert.equal(await page.evaluate(async () => { const vault = await import('/api/v0.1.3/send/send-vault.js'); const g = await vault.ready(); return typeof g.SGVault }), 'function')
        assert.deepEqual(other, [], 'nothing asked of the other host'); assert.ok(got.some(u => u.includes('/vendor/sg-vault/')), 'the vault library came from here'); assert.deepEqual(v.faults, [])
    })
})

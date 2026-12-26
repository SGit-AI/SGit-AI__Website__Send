/* test_versions.mjs: one version of the code for each page, never a mix of two (tools/versions.py). A page of this build loads its code only
 * from its own folder, /r/<id>/; a page that a browser kept from v0.2.13 still finds its own files at /assets/, after the release; and the
 * folders of the releases that tools/release.json keeps are there.
 *
 *   SEND_API=<checkout> node --test tests/test_versions.mjs */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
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
    for (const p of ['/', '/send/', '/open/', '/secret/share/', '/keys/']) test(`${p}: all its code comes from its own folder, the modules it loads later too`, async () => {
        const v = await visitor(), got = watch(v), rid = await ridOf(); await go(v.page, p); await v.page.waitForLoadState('networkidle')
        await v.page.evaluate(() => import('/assets/app/ui.js'))          // an import() of /assets/, as a page's code or a test makes it
        assert.ok(got.length > 3, p + ': loads code'); assert.deepEqual(got.filter(u => !u.startsWith(`/r/${rid}/`)), [], p + ': nothing from another version'); assert.deepEqual(v.faults, [])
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

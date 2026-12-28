/* test_answers.mjs: /answers/, short answers to what people search for, and what a search engine reads of every page (Issues__Send #224).
 *
 *   node --test tests/test_answers.mjs
 *
 * The settings are those of browser.mjs: SEND_API, AXE, SHOTS. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WWW, WAIT, start, end, visitor, look, go } from './browser.mjs'

const AT = path.join(ROOT, 'website/pages/answers'), pages = (await readdir(AT, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name), raw = p => readFile(path.join(AT, p, 'index.md'), 'utf8')

describe('short answers', { concurrency: 3 }, () => {
    before(start, { timeout: WAIT }); after(end)

    test('each page answers in its first sentence, in bold, before any heading and before Send is named; its facts have a source and a day; nobody is asked to say or remember words', async () => {
        assert.ok(pages.length >= 5); const list = await raw('')
        for (const p of pages) {
            const text = (await raw(p)).split('---\n').slice(2).join('---\n').trim(), [h1, first] = text.split('\n\n'); assert.match(h1, /^# .+\?$/, p); assert.match(first, /^\*\*[^*]+[.:]\*\*/, p); assert.doesNotMatch(first.split('**')[1], /\bSend\b(?! them)/, p)
            const sources = text.split(/\n## Sources, read on \d{1,2} [A-Z][a-z]+ 20\d\d\n/)[1]; assert.ok(sources, p + ' has sources, with a day'); assert.match(sources, /\]\(https:\/\//, p); assert.doesNotMatch(text, /six words|passphrase|recovery/i, p); assert.ok(list.includes(`(/answers/${p}/)`), p + ' is on the list')
        }
    })
    test('every page of the site map has a title and a description of its own', async () => {
        const seen = {}; for (const [, u] of (await readFile(path.join(WWW, 'sitemap.xml'), 'utf8')).matchAll(/<loc>https:\/\/send\.sgit\.ai(\/[^<]*)<\/loc>/g)) {
            const html = await readFile(path.join(WWW, u.endsWith('/') ? u + 'index.html' : u), 'utf8'), title = /<title>([^<]*)<\/title>/.exec(html)?.[1], said = /<meta name="description" content="([^"]*)"/.exec(html)?.[1]; assert.ok(title && said, u); assert.match(html, /<meta property="og:image" content="https:\/\/send\.sgit\.ai\/assets\//, u)
            for (const [what, x] of [['title', title], ['description', said]]) { const k = `${html.match(/<html lang="([^"]*)"/)[1]} ${what} ${x}`; assert.ok(!seen[k], `${u} and ${seen[k]} have the same ${what}`); seen[k] = u }
        }
        for (const p of pages) assert.ok(Object.values(seen).includes(`/answers/${p}/`), p)
    })
    for (const width of [320, 1280]) test(`${width} px: they can be read, also with double text`, async () => {
        for (const p of ['', ...pages]) { const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; await go(page, `/answers/${p && p + '/'}`); await look(page, `answers-${p || 'list'}-${width}`); await page.evaluate(() => { document.documentElement.style.fontSize = '200%' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p); assert.deepEqual(v.faults, []); await v.context.close() }
    })
})

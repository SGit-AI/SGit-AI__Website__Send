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
    test('the gallery has its own limits beside its button, before the WhatsApp steps (#224)', async () => {
        for (const lang of ['', '/pt']) {
            const doc = await readFile(path.join(WWW, lang, 'answers/photos-without-losing-quality/index.html'), 'utf8')
            const step = doc.split('<h2 id="the-steps">')
            assert.equal(step.length, 2)
            const row = step[0].match(/<p [^>]*><a [^>]*data-next[^>]*>([^<]+)<\/a>([^]*?)<\/p>/)
            assert.ok(row, lang)
            assert.ok(row[0].includes('href="' + lang + '/use-cases/send-pictures/"'))
            assert.match(row[1], lang ? /galeria.*Send/ : /gallery.*Send/)
            assert.match(row[2], /20 MB.*100 MB.*Google Drive/)
            assert.ok(step[1].split('</h2>')[0].includes('WhatsApp'))
        }
    })
    test('every page of the site map has a title and a description of its own', async () => {
        const seen = {}; for (const [, u] of (await readFile(path.join(WWW, 'sitemap.xml'), 'utf8')).matchAll(/<loc>https:\/\/send\.sgit\.ai(\/[^<]*)<\/loc>/g)) {
            const html = await readFile(path.join(WWW, u.endsWith('/') ? u + 'index.html' : u), 'utf8'), title = /<title>([^<]*)<\/title>/.exec(html)?.[1], said = /<meta name="description" content="([^"]*)"/.exec(html)?.[1]; assert.ok(title && said, u); assert.match(html, /<meta property="og:image" content="https:\/\/send\.sgit\.ai\/assets\//, u)
            for (const [what, x] of [['title', title], ['description', said]]) { const k = `${html.match(/<html lang="([^"]*)"/)[1]} ${what} ${x}`; assert.ok(!seen[k], `${u} and ${seen[k]} have the same ${what}`); seen[k] = u }
        }
        for (const p of pages) assert.ok(Object.values(seen).includes(`/answers/${p}/`), p)
    })
    test('each short answer gives search engines the visible path, in order', async () => {
        for (const p of pages) {
            const html = await readFile(path.join(WWW, 'answers', p, 'index.html'), 'utf8')
            const nav = /<nav class="sg-crumbs"[^>]*>(.*?)<\/nav>/s.exec(html)
            assert.ok(nav, p)
            assert.match(nav[0], /itemscope itemtype="https:\/\/schema\.org\/BreadcrumbList"/, p)
            const items = nav[1].split(' / ')
            assert.equal(items.length, 3, p)
            for (const [i, item] of items.slice(0, 2).entries()) {
                assert.match(item, /itemprop="itemListElement" itemscope itemtype="https:\/\/schema\.org\/ListItem"/, p)
                assert.ok(item.includes(`itemprop="position" content="${i + 1}"`), p)
                assert.match(item, /itemprop="name">[^<]+<\/span>/, p)
            }
            assert.ok(items[0].includes('itemprop="item" href="/"'), p)
            assert.ok(items[1].includes('itemprop="item" href="/answers/"'), p)
            assert.doesNotMatch(items[2], /<|itemprop/, p)
        }
    })
    for (const width of [320, 1280]) test(`${width} px: they can be read, also with double text`, async () => {
        for (const p of ['', ...pages]) { const v = await visitor({ viewport: { width, height: 844 } }), { page } = v; await go(page, `/answers/${p && p + '/'}`); await look(page, `answers-${p || 'list'}-${width}`); await page.evaluate(() => { document.documentElement.style.fontSize = '200%' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p); assert.deepEqual(v.faults, []); await v.context.close() }
    })
})

/* test_twins_pt.mjs (Issues__Send #951): every page in Portuguese has its own text copy beside it, points to it, and stands in /pt/llms.txt.
 *
 *   node --test tests/test_twins_pt.mjs        (after python3 tools/build.py) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import path from 'node:path'

const WWW = path.resolve(import.meta.dirname, '..', 'www'), PT = path.join(WWW, 'pt')
const pages = readdirSync(PT, { recursive: true }).filter(f => f.endsWith('index.html')).map(f => '/pt/' + f.replace(/index\.html$/, '').split(path.sep).join('/'))

test('each page in Portuguese: its index.md, in Portuguese, from its own page; the page points to it; /pt/llms.txt lists it; the llms.txt of the site names /pt/llms.txt', () => {
    assert.ok(pages.length > 50, `${pages.length} pages`)
    const list = readFileSync(path.join(PT, 'llms.txt'), 'utf8')
    for (const url of pages) {
        const md = url + 'index.md', page = readFileSync(path.join(WWW, url, 'index.html'), 'utf8')
        assert.ok(existsSync(path.join(WWW, md)), md)
        const text = readFileSync(path.join(WWW, md), 'utf8'), title = page.match(/<title>(.*?)<\/title>/s)[1].replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')
        assert.ok(text.includes(`# ${title}\n`), `${md}: the title of the page`); assert.ok(!/^ {4}\S/m.test(text), `${md}: no line that markdown would read as code`)
        assert.match(page, new RegExp(`<link rel="alternate" type="text/markdown" href="${md}">`), `${url}: points to its own copy`); assert.ok(!page.includes('href="/index.md"') && !/type="text\/markdown" href="\/(?!pt\/)/.test(page), `${url}: not to the English one`)
        assert.ok(list.includes(`](${md}): `), `${md} in /pt/llms.txt`)
    }
    assert.match(readFileSync(path.join(PT, 'tools', 'index.md'), 'utf8'), /Ferramentas/)
    assert.match(readFileSync(path.join(WWW, 'llms.txt'), 'utf8'), /\[The pages in pt\]\(\/pt\/llms\.txt\)/)
})

test('the file with every page leaves the old designs of the home page out, for they say what was true when they were drawn; llms.txt says so, and still lists them (#82)', () => {
    const read = f => readFileSync(path.join(WWW, f), 'utf8'), full = read('llms-full.txt'), list = read('llms.txt'); assert.match(list, /every page in one request, but for the old designs of the home page/); assert.ok(full.includes(read('use/credit/index.md').trim()))
    for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 10]) { const one = read(`designs/${n}/index.md`).trim(); assert.ok(one.length > 200 && !full.includes(one), `design ${n}`); assert.ok(list.includes(`/designs/${n}/index.md`)) }
})

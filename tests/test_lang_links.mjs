/* test_lang_links.mjs: on a page in Portuguese, a link to a page of ours that has no Portuguese says so before the press: hreflang="en" and "(em inglês)"
 * after its words (Issues__Send #617, reported by cg-1.send.design). tools/lang.py writes it from website/lang/pages.json, so nobody keeps a list by
 * hand, and it goes away by itself when that page gets Portuguese. Reads the pages that the build wrote: build first.
 *   node --test tests/test_lang_links.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const www = path.join(import.meta.dirname, '../www'), page = p => readFileSync(path.join(www, p, 'index.html'), 'utf8'), main = t => t.slice(t.indexOf('<main'), t.indexOf('</main>'))
const pages = JSON.parse(readFileSync(path.join(import.meta.dirname, '../website/lang/pages.json'), 'utf8'))

test('the two links of the report say that their page is in English', () => {
    assert.match(page('pt/learn/security'), /href="\/storyboards\/the-envelope\/" hreflang="en">[^<]+<\/a> <span class="en-only">\(em inglês\)<\/span>/)
    assert.match(page('pt/learn/from-sgraph'), /href="\/pt\/use\/pricing\/">Preços<\/a>(?! <span class="en-only">)/, 'the price page has Portuguese now (#642): the link goes there, and the hint went by itself')
})
test('in the main part of every Portuguese page: each link to an English-only page of ours has the hint, and no other link has it', () => {
    for (const url of pages.whole) {
        const t = main(page('pt' + url))
        for (const m of t.matchAll(/<a\s[^>]*href="(\/[^"?#]*)[^"]*"[^>]*>[\s\S]*?<\/a>( <span class="en-only">\(em inglês\)<\/span>)?/g)) {
            const [, to, hint] = m, english = to.endsWith('/') && !pages.whole.includes(to) && !(to in pages.pages)
            if (to.startsWith('/pt/') || !to.endsWith('/')) continue
            assert.equal(!!hint, english, `${url}: ${m[0].slice(0, 120)}`)
            if (english) assert.match(m[0], /hreflang="en"/)
        }
    }
})
test('in the foot of every Portuguese page too: each link to an English-only page of ours has the hint, and no other link has it (Issues__Send #291, a first visitor)', () => {
    const foot = t => t.slice(t.indexOf('<footer'), t.indexOf('</footer>')); let marked = 0
    for (const url of pages.whole) {
        const t = foot(page('pt' + url)); assert.ok(t.length > 0, url)
        for (const m of t.matchAll(/<a\s[^>]*href="(\/[^"?#]*)[^"]*"[^>]*>[\s\S]*?<\/a>( <span class="en-only">\(em inglês\)<\/span>)?/g)) {
            const [, to, hint] = m, english = to.endsWith('/') && !pages.whole.includes(to) && !(to in pages.pages)
            if (to.startsWith('/pt/') || !to.endsWith('/')) continue
            assert.equal(!!hint, english, `${url}: ${m[0].slice(0, 120)}`); if (english) { assert.match(m[0], /hreflang="en"/); marked++ }
        }
    }
    assert.ok(marked > 0, 'the foot has links to pages in English: about, articles, versions, privacy, policy')
})
test('the menu of the site is left as it is', () => {
    const t = page('pt/learn/security'), head = t.slice(0, t.indexOf('<main'))
    assert.doesNotMatch(head, /<\/a> <span class="en-only">\(em inglês\)<\/span>/)
})
test('a link of ours in another language: only a page on the list, and never another host, whatever the language says it is called (Issues__Send #291, security)', async () => {
    const { ours } = await import('../website/assets/lang/say.mjs'), list = { whole: ['/', '/keys/'], pages: ['/open/'] }, pt = ours('pt', list)
    assert.deepEqual(['/', '/keys/', '/keys/?backup#x', '/open/', '/open/?a=1#k', '/open/?lang=en'].map(pt), ['/pt/', '/pt/keys/', '/pt/keys/?backup#x', '/open/?lang=pt', '/open/?a=1&lang=pt#k', '/open/?lang=en'])
    for (const as_is of ['//keys/', '/\\keys/', '/keys', '/admin/', 'https://example.com/keys/', 'javascript:x', '#key', '?x', '']) assert.equal(pt(as_is), as_is)
    for (const strange of ['/', '//', '/e', 'p', 'PT', 'pt/', '..', '%2', '\\\\', '', undefined, null]) for (const href of ['/', '/keys/', '/open/']) assert.equal(ours(strange, list)(href), href, `${strange} ${href}`)
})

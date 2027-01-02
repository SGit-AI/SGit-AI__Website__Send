/* test_price_line.mjs: the price page says what opening costs, and who pays (Issues__Send #1186). "Opening is free*" stood beside "A page that you open: 1p" on /use/credit/,
 * and both are true together: a page takes 1p off the number at the top, and nobody has to pay it. The line stands on /use/pricing/ in English and in Portuguese, and the 1p in
 * it is the price of a page in website/data/usage-units.json, so that a new price cannot leave old words behind.
 *   node --test tests/test_price_line.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LINE = 'A page takes 1p off the number at the top, and nobody has to pay it.'
const FREE = /(?<!\p{L})(free|gr\u00e1tis|gratuit[oa]s?|de gra\u00e7a)(?![\p{L}*])/iu          // and the same word in Portuguese
const read = f => readFile(path.join(ROOT, f), 'utf8')

test('the price page says that a page takes 1p off the number, and that nobody has to pay it, in English and in Portuguese, at the price of a page', async () => {
    const page = (JSON.parse(await read('website/data/usage-units.json')).around.find(u => u.id === 'page') ?? {}).price
    assert.equal(page, 10, 'a page is 10 tenths of a penny: if this changes, change the line on /use/pricing/ and this test with it')
    const html = await read('www/use/pricing/index.html'), at = html.indexOf(LINE), free = html.indexOf('id="free"')
    assert.ok(at > 0, 'the line is on /use/pricing/'); assert.ok(free > 0 && at > free && at - free < 400, 'the first line under "Free*". Above "Buy the Starter Pack" it pushed that link off the first screen of a phone of 320 pixels (test_home.mjs, issue 278)')
    const pt = JSON.parse(await read('website/lang/pt/use-pricing.json'))[LINE]
    assert.match(pt ?? '', /1p/, 'in Portuguese too, with the same 1p'); assert.match(pt, /ningu[ée]m/, 'and that nobody pays it')
})

test('what a search engine or a chat shows of a page says "free" with its star, and the price page promises nothing for ever (Dinis, 1 January 2027; #82)', async () => {
    const files = (await readdir(path.join(ROOT, 'www'), { recursive: true })).filter(f => f.endsWith('index.html') && !/^(r|admin|pt\/admin|designs|pt\/designs|versions|pt\/versions)\//.test(f)), bare = []
    for (const f of files) { const h = await read(path.join('www', f)); for (const x of [h.match(/<title>([^<]*)/)?.[1], ...[...h.matchAll(/<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)" content="([^"]*)"/g)].map(m => m[1])]) if (FREE.test(x ?? '')) bare.push(`${f}: ${x}`) }
    assert.ok(files.length > 100); assert.deepEqual(bare, [])
    const text = async f => (await read(f)).replace(/<[^>]+>/g, ''); assert.doesNotMatch(await text('www/use/pricing/index.html'), /\bever\b/i)
})

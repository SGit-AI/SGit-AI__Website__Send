/* test_persona.mjs: the menu that says who one is in a tab, and the look of each persona (Issues__Send #665), with made-up personas. The two
 * modules keep nothing, so the tests call them on a page of ours: persona-menu.mjs, persona-look.mjs, persona.css and the colours in themes.css.
 *
 *   node --test tests/test_persona.mjs
 *
 * See browser.mjs for what it needs. When that is missing it says SKIP and fails: stop.mjs. */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, visitor, go, look, WAIT } from './browser.mjs'
import { pt } from './lang.mjs'

before(() => start(), { timeout: WAIT }); after(end)
const THREE = [{ id: 'a', name: 'Quiet Heron', look: { colour: 'teal' }, kept: 'Only in this browser' }, { id: 'b', name: 'Work', look: { colour: 'violet' }, kept: 'In your Google Drive' }, { id: 'c', name: 'Amber Fox', look: { colour: 'amber' }, kept: 'Until this tab closes', alone: true }]
/** A page of ours with a button at the top right, as the bar will have. */
async function page({ on = '/tools/', ...options } = {}) {
    const v = await visitor({ viewport: { width: 1280, height: 844 }, ...options }); await go(v.page, on)
    await v.page.evaluate(async () => {
        const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: document.querySelector('link[href$="/assets/site.css"]').href.replace('site.css', 'persona.css') }); await new Promise((ok, no) => { css.onload = ok; css.onerror = () => no(new Error('no persona.css')); document.head.append(css) })
        const b = document.createElement('button'); b.id = 'who'; b.textContent = 'Who'; b.style.cssText = 'position:absolute;top:10px;right:20px;z-index:99'; document.querySelector('main').prepend(b)
        window.did = []; window.menu = async set => { const m = await import('/assets/app/persona-menu.mjs'), on = Object.fromEntries(['change', 'newTab', 'fresh', 'file', 'look', 'signOut'].map(k => [k, (...a) => did.push([k, ...a, !!document.querySelector('dialog')])])); m.openMenu({ anchor: b, on, ...set }); await new Promise(ok => setTimeout(ok, 220)) }
    })
    return v
}
const open = (page, set = {}) => page.evaluate(s => window.menu(s), { personas: THREE, current: 'a', ...set }), did = page => page.evaluate(() => did.splice(0))
const gone = async page => assert.equal(await page.locator('dialog').count(), 0, 'nothing of the list stays on the page')
/** Escape: the browser closes the box at once, and says "close" a moment later. Only then does the box leave the page. */
const escape = async page => { await page.keyboard.press('Escape'); await page.waitForSelector('dialog', { state: 'detached', timeout: 5000 }) }
const at = page => page.evaluate(() => document.activeElement.dataset.personaId ?? document.activeElement.id)

test('the menu: the one of this tab first and marked, one press changes, a button beside each opens a new tab, and it leaves nothing behind', async () => {
    const { page: p, context } = await page()
    await open(p, { current: 'b' }); assert.deepEqual(await p.locator('.persona-one b').allInnerTexts(), ['Work', 'Quiet Heron', 'Amber Fox']); assert.deepEqual(await p.locator('.persona-do span').allInnerTexts(), ['Your files', 'Your contacts', 'Your key', 'Colours and settings', 'A new persona', 'Log in, from a file or Google Drive', 'Sign out of this tab']); assert.equal(await p.locator('.persona-one[aria-current=true]').innerText().then(t => t.includes('Your page')), true)
    assert.equal(await p.getAttribute('#who', 'aria-expanded'), 'true'); assert.equal(await p.locator('.persona-tab').count(), 2, 'one that ends with its tab cannot be opened in another')
    await p.click('[data-persona-id=a]'); assert.deepEqual(await did(p), [['change', 'a', false]]); await gone(p); assert.equal(await p.getAttribute('#who', 'aria-expanded'), 'false')
    await open(p); await p.getByRole('button', { name: 'Open Work in a new tab' }).click(); assert.deepEqual(await did(p), [['newTab', 'b', false]])
    await open(p, { area: '/tools/' }); await p.click('[data-persona-id=a]'); assert.deepEqual(await did(p), [], 'on the page of one\'s own area, one\'s own name only closes'); await gone(p)
    for (const [id, name] of [['persona-fresh', 'fresh'], ['persona-file', 'file'], ['persona-look', 'look'], ['persona-out', 'signOut']]) { await open(p); if (id === 'persona-look') await p.click('#persona-views'); await p.click('#' + id); assert.deepEqual(await did(p), [[name, false]]) }
    await open(p); await p.mouse.click(200, 700); await gone(p); assert.deepEqual(await did(p), []); assert.equal(await at(p), 'who')
    await open(p); assert.deepEqual([await p.getAttribute('[data-persona-id=a]', 'href'), await p.evaluate(() => document.querySelector('[data-persona-id=b]').tagName)], ['/login/', 'BUTTON']); await p.click('[data-persona-id=a]'); await p.waitForURL('**/login/', { timeout: WAIT }); assert.equal(await p.locator('dialog').count(), 0, 'one\'s own name leads to one\'s own area (Dinis, 30 December 2026)')
    await context.close()
})

test('a quiet line says who a new tab starts as, only when there is a choice; a persona with no name is said in the language of the page', async () => {
    const { page: p, context } = await page({ on: '/pt/login/', locale: 'pt-PT' }), line = pt('A new tab starts as the persona you used last.')
    await open(p, { personas: [{ ...THREE[0], name: 'Without a name' }, THREE[1]] }); assert.equal(await p.innerText('#persona-next'), line); assert.ok((await p.locator('.persona-one b').allInnerTexts()).includes(pt('Without a name'))); await escape(p)
    for (const personas of [[THREE[0]], [], [THREE[2]]]) { await open(p, { personas, current: personas[0]?.id ?? null }); assert.equal(await p.locator('#persona-next').count(), 0); await escape(p) }
    await context.close()
})

test('the keyboard: the arrows go round, Escape closes, and the focus goes back to the button', async () => {
    const { page: p, context } = await page()
    await open(p); assert.equal(await at(p), 'a'); await p.keyboard.press('ArrowDown'); assert.equal(await at(p), 'persona-files'); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowDown'); assert.equal(await at(p), 'b'); await p.keyboard.press('Tab'); await p.keyboard.press('ArrowDown'); assert.equal(await at(p), 'c')
    await p.keyboard.press('End'); assert.equal(await at(p), 'persona-out'); await p.keyboard.press('ArrowDown'); assert.equal(await at(p), 'a'); await p.keyboard.press('ArrowUp'); assert.equal(await at(p), 'persona-out')
    await escape(p); await gone(p); assert.equal(await at(p), 'who'); await context.close()
})

test('something half done: nothing changes before the person says so, and the first button loses nothing', async () => {
    const { page: p, context } = await page(), half = 'harbour-plans.pdf is chosen, and not sent yet.'
    await open(p, { half }); await p.click('[data-persona-id=b]'); assert.deepEqual(await did(p), []); assert.match(await p.innerText('dialog'), /harbour-plans\.pdf is chosen, and not sent yet\. A change here lets go of it\./); assert.equal(await at(p), 'persona-new-tab')
    await p.keyboard.press('Enter'); assert.deepEqual(await did(p), [['newTab', 'b', false]])
    await open(p, { half }); await p.click('[data-persona-id=b]'); await p.click('#persona-let-go'); assert.deepEqual(await did(p), [['change', 'b', false]])
    await open(p, { half }); await p.click('[data-persona-id=b]'); await p.click('#persona-stay'); assert.deepEqual(await did(p), []); await gone(p)
    for (const id of ['persona-fresh', 'persona-file', 'persona-out']) { await open(p, { half }); await p.click('#' + id); assert.deepEqual(await did(p), [], id); assert.equal(await at(p), 'persona-stay'); await escape(p) }
    await open(p, { half }); await p.click('[data-persona-id=c]'); assert.equal(await p.locator('#persona-new-tab').count(), 0, 'it cannot be in another tab'); await context.close()
})

test('nobody yet, and many: the same lines in the same order as with a persona, and a field to find one', async () => {
    const { page: p, context } = await page()
    await open(p, { personas: [], current: null }); assert.match(await p.innerText('dialog'), /^No name yet/); assert.deepEqual(await p.locator('.persona-do span').allInnerTexts(), ['Your files', 'Your contacts', 'Your key', 'Colours and settings', 'A new persona', 'Log in, from a file or Google Drive']); assert.equal(await at(p), 'persona-none'); assert.equal(await p.locator('.persona-back').count(), 0); await escape(p)
    await open(p, { current: null }); assert.match(await p.innerText('dialog'), /^Nobody in this tab/); assert.equal(await p.locator('.persona-list .persona-one').count(), 3); await escape(p)
    await open(p, { current: null, used: { left: '', href: '/use/credit/' } }); assert.equal((await p.innerText('#persona-used')).trim(), 'What you used', 'no amount before the real one is known (#82)'); await escape(p)
    await open(p, { personas: [], current: null, back: true, used: { left: '£4.83', href: '/use/credit/' } }); assert.match(await p.innerText('dialog'), /^Welcome back\. This browser has keys or contacts from before\./); assert.equal(await at(p), 'persona-go-on'); assert.equal(await p.getAttribute('#persona-go-on', 'href'), '/login/'); assert.match(await p.innerText('#persona-used'), /What you used\s+Left: £4\.83/); await escape(p)
    await open(p, { personas: Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, name: `Made up ${i}`, look: {}, kept: 'Here' })), current: 'n3' }); await p.fill('.persona-find input', 'UP 1'); assert.deepEqual(await p.locator('.persona-list .persona-one b').allInnerTexts(), ['Made up 1', 'Made up 10', 'Made up 11'])
    await p.fill('.persona-find input', 'zzz'); assert.match(await p.innerText('dialog'), /None with that name\./); await context.close()
})

test('a name from somebody else is only text, and a look that is not ours becomes the usual one', async () => {
    const { page: p, context } = await page()
    await open(p, { personas: [{ id: 'x', name: '<img src=x onerror=did.push(1)>', look: { colour: 'url(x)', mode: 'constructor' }, kept: '<b>x</b>' }], current: null }); assert.equal(await p.locator('dialog img').count(), 0); assert.equal(await p.innerText('.persona-list .persona-one b'), '<img src=x onerror=did.push(1)>')
    const got = await p.evaluate(async () => { const m = await import('/assets/app/persona-look.mjs'); return [m.tidyLook({ colour: 'toString', mode: 'red', band: '__proto__', tab: ' a\nbcd ' }), m.tidyLook(null), m.letters('quiet  heron third'), m.letters(''), m.letters('👩‍🚀 crew'), m.freeColour(['teal', 'amber']), m.freeColour([...Object.keys(m.COLOURS), 'teal'])] })
    assert.deepEqual(got, [{ colour: 'teal', mode: '', band: 'hills', tab: 'ab' }, { colour: 'teal', mode: '', band: 'hills', tab: '' }, 'QH', '?', '👩‍🚀C', 'violet', 'amber']); await context.close()
})

test('Colour and look: each press is said at once, and the icon of a tab has letters only when they were typed for it', async () => {
    const { page: p, context } = await page()
    await p.evaluate(async () => { const m = await import('/assets/app/persona-look.mjs'); window.said = []; m.openLook({ persona: { name: 'Quiet Heron', look: { colour: 'teal', mode: 'day' } }, change: l => { said.push(l); m.wear(l) } }) })
    await p.getByRole('button', { name: 'Violet' }).click(); await p.getByRole('button', { name: 'Dark' }).click(); await p.getByRole('button', { name: 'Stars' }).click(); await p.fill('#persona-letters', 'WK')
    assert.deepEqual(await p.evaluate(() => said.at(-1)), { colour: 'violet', mode: 'night', band: 'stars', tab: 'WK' }); assert.deepEqual(await p.evaluate(() => [document.documentElement.dataset.persona, document.documentElement.dataset.theme]), ['violet', 'night']); assert.equal(await p.locator('[aria-pressed=true]').count(), 3 + await p.locator('[data-theme-pick][aria-pressed=true]').count())
    const icons = await p.evaluate(async () => { const m = await import('/assets/app/persona-look.mjs'); return Promise.all([{ colour: 'violet' }, { colour: 'violet', tab: '<&' }].map(l => m.tabIcon(l).text())) })
    assert.match(icons[0], /fill="#6B3FB8"/); assert.doesNotMatch(icons[0], /<text/); assert.match(icons[1], />&lt;&amp;<\/text>/); await context.close()
})

test('every colour can be read, by day and by night: the accent on the paper and on its tint, the words on the accent, white on the band and on the letters', async () => {
    const { page: p, context } = await page()
    const low = await p.evaluate(async () => {
        const m = await import('/assets/app/persona-look.mjs'), root = document.documentElement, probe = document.body.appendChild(document.createElement('i')), c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
        const rgb = v => { probe.style.color = ''; probe.style.color = v; c.clearRect(0, 0, 1, 1); c.fillStyle = getComputedStyle(probe).color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) }
        const light = v => { const [r, g, b] = rgb(v).map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }, ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((q, w) => w - q); return (x + .05) / (y + .05) }
        const bad = []; root.classList.add('product')
        for (const colour of Object.keys(m.COLOURS)) for (const mode of Object.keys(m.MODES)) { m.wear({ colour, mode }); for (const [a, b] of [['accent', 'bg'], ['accent', 'panel'], ['accent', 'tint'], ['text', 'tint'], ['on-accent', 'accent'], ['on-accent', 'accent-hover'], ['on-stage', 'stage'], ['on-stage', 'stage-near'], ['on-stage', 'stage-far'], ['on-stage', `persona-${colour}`]]) { const r = ratio(`var(--sg-${a})`, `var(--sg-${b})`); if (!(r >= 4.5)) bad.push(`${colour} ${mode}: ${a} on ${b} ${r.toFixed(2)}`) } }
        return bad
    })
    assert.deepEqual(low, []); await context.close()
})

for (const [width, colorScheme] of [[390, 'light'], [320, 'dark'], [1280, 'dark']]) test(`${width} px, ${colorScheme}: the menu and the box fit and have no fault, also with double text`, async () => {
    const { page: p, context } = await page({ viewport: { width, height: 844 }, colorScheme }), fits = n => p.evaluate(async () => { const d = document.querySelector('dialog'); await Promise.all(d.getAnimations({ subtree: true }).map(a => a.finished)); const r = d.getBoundingClientRect(); return d.scrollWidth <= d.clientWidth && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight + 1 }).then(ok => assert.ok(ok, n))
    for (const size of ['', '200%']) {
        await p.evaluate(s => { document.documentElement.style.fontSize = s; document.querySelector('#who').hidden = false }, size)
        await open(p, { half: 'A letter is begun.' }); await fits('menu'); if (!size) await look(p, `persona-menu-${width}`); await p.click('[data-persona-id=b]'); await fits('half done'); if (!size) await look(p, `persona-half-${width}`); await escape(p)
        await p.evaluate(async () => { const m = await import('/assets/app/persona-look.mjs'); m.openLook({ persona: { name: 'Bartholomew Quillfeather Ashdown Pembury', look: { colour: 'rose' } }, change: m.wear }); await new Promise(ok => setTimeout(ok, 220)) }); await fits('look'); if (!size) await look(p, `persona-look-${width}`); await escape(p)
    }
    await context.close()
})

test('in Portuguese every word of the menu and of the box is Portuguese, and the names stay as they are', async () => {
    const { page: p, context } = await page({ on: '/pt/login/', locale: 'pt-PT' }), words = () => p.evaluate(() => { const d = document.querySelector('dialog').cloneNode(true); for (const e of d.querySelectorAll('[translate=no]')) e.textContent = ''; return [d.textContent, ...[...d.querySelectorAll('[aria-label], [placeholder], [title]')].flatMap(e => ['aria-label', 'placeholder', 'title'].map(a => e.getAttribute(a) ?? ''))].join(' | ').replaceAll('Quiet Heron', '').replaceAll('Work', '') })
    const english = /\b(the|you|your|this|open|new|look|colour|dark|light|tab|sign|find|none|bring|stay|here|letters|only|half|done|close)\b/i, set = { personas: THREE.map(t => ({ ...t, kept: '' })), current: 'a' }
    await open(p, set); assert.ok((await words()).includes(pt('Your page'))); assert.doesNotMatch(await words(), english); assert.equal(await p.locator('.persona-tab').first().getAttribute('aria-label'), pt('Open {} in a new tab', 'Quiet Heron')); await escape(p)
    await open(p, { ...set, half: '-' }); await p.click('[data-persona-id=b]'); assert.equal((await p.innerText('#persona-new-tab')).trim(), pt('Open {} in a new tab', 'Work')); assert.equal((await p.innerText('#persona-let-go')).trim(), pt('Be {} here, and let go of it', 'Work')); assert.doesNotMatch(await words(), english); await escape(p)
    await open(p, { personas: [], current: null, back: true, used: { left: '£4.83', href: '/' }, views: true }); assert.ok((await words()).includes(pt('A new persona'))); assert.ok((await words()).includes(pt('Left: {}', '£4.83'))); assert.doesNotMatch(await words(), english); await p.click('#persona-views'); assert.ok((await words()).includes(pt('Access key and server'))); assert.doesNotMatch(await words(), english); await escape(p)
    await p.evaluate(async () => { const m = await import('/assets/app/persona-look.mjs'); m.openLook({ persona: { name: 'Quiet Heron', look: {} }, change() {} }); await new Promise(ok => setTimeout(ok, 220)) }); assert.ok((await words()).includes(pt('Colour and look'))); assert.doesNotMatch(await words(), english); await context.close()
})

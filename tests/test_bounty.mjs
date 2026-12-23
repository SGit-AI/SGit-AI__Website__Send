/* test_bounty.mjs: the bug bounty page, who found what, and /.well-known/security.txt (issue 318). The list is what the data says,
 * the way to lock the details for the security agent works as the page tells it, and the gate stops a security.txt that is wrong or
 * near its end. Nothing here is sent to anybody.
 *
 *   node --test tests/test_bounty.mjs
 *
 * The settings are those of browser.mjs: SEND_API, AXE, SHOTS. */
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT, WWW, WAIT, start, end, visitor, says, look, go, lockSecret, send, origin } from './browser.mjs'

const json = async f => JSON.parse(await readFile(path.join(ROOT, f), 'utf8')), BOUNTY = '/learn/security/bounty/', FOUND = '/learn/security/found/', TXT = '/.well-known/security.txt'
const data = await json('website/data/findings.json'), who = Object.fromEntries(data.finders.map(f => [f.id, f])), skip = !!process.env.PART && process.env.PART !== 'bounty'
const gate = (...more) => { const r = spawnSync('python3', ['tools/bounty.py', '--check', ...more], { cwd: ROOT, encoding: 'utf8' }); return { ok: r.status === 0, text: r.stdout + r.stderr } }
const python = code => execFileSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools"); import bounty\n' + code], { cwd: ROOT, encoding: 'utf8' })

describe('a weakness that somebody finds', { concurrency: 2, skip }, () => {
    before(start, { timeout: WAIT }); after(end)

    test('who found what: every finding of the data is on the page with its level, its version, its finder and its proof, and nothing else', async () => {
        const v = await visitor(), { page } = v; await go(page, FOUND)
        const shown = await page.$$eval('.b-found', all => all.map(a => ({ id: a.id, text: a.innerText.replace(/\s+/g, ' '), links: [...a.querySelectorAll('a')].map(x => x.href) })))
        assert.deepEqual(shown.map(s => s.id).sort(), data.findings.map(x => x.id.toLowerCase()).sort())
        for (const x of data.findings) {
            const { text, links } = shown.find(s => s.id === x.id.toLowerCase()), f = who[x.finder]
            for (const words of [x.id, x.severity, x.title, x.what, x.repair, `Repaired in ${x.version}${x.left ? `, a ${x.left} part is left` : ''}.`, `Found by ${f.name}, ${f.kind === 'agent' ? 'an AI agent' : 'a person'}${f.team ? ' on our own team' : ''}, on `]) assert.ok(text.includes(words), `${x.id}: ${words}`)
            for (const link of [x.proof, x.checked]) assert.ok(links.includes(link), `${x.id}: ${link}`)
        }
        assert.deepEqual(data.findings.filter(x => x.left).map(x => x.id), ['SEND-14', 'SEND-15']); for (const open of ['SEND-1', 'SEND-2', 'SEND-3', 'SEND-6']) assert.ok(!data.findings.some(x => x.id === open), open + ' is not repaired')
        for (const f of data.finders) assert.equal(await page.locator('.b-finder', { hasText: f.name }).locator('.b-count strong').innerText(), String(data.findings.filter(x => x.finder === f.id).length), f.name)
        assert.equal(await page.locator('.b-empty').count(), data.finders.some(f => !f.team) ? 0 : 1); assert.match(await page.innerText('.b-empty'), /empty today/); assert.deepEqual(v.faults, [])
    })
    test('with somebody from outside on the list, they stand in their own part, and the page no longer says that it is empty', () => {
        const page = python(`d = bounty.read(); d['finders'].append({'id': 'x', 'name': 'Mira <b>', 'kind': 'person', 'team': False, 'line': 'Made up.'}); d['findings'].append({**d['findings'][0], 'id': 'SEND-99', 'finder': 'x'}); del d['findings'][-1]['version']
bounty.read = lambda: d
print(bounty.put(open('website/pages/learn/security/found/index.html').read())); print('=====' + bounty.put('<!-- finders: count -->')); print('=====' + '|'.join(bounty.data_problems(d, {'v0.1.11', 'v0.1.12'})))`)
        const [found, count, wrong] = page.split('====='), outside = found.slice(found.indexOf('id="outside"'), found.indexOf('id="team"'))
        assert.match(outside, /Mira &lt;b&gt;, <span class="b-kind">a person<\/span>/); assert.doesNotMatch(found, /empty today|while empty|<!-- find/); assert.match(found, /<strong>Repaired\.<\/strong>/); assert.ok(count.indexOf('Mira') < count.indexOf('cl-1.')); assert.doesNotMatch(count, /Your name/); assert.equal(wrong.trim(), '')
    })
    test('the page with the invitation: where to look, one address, no money, and no promise that nobody made', async () => {
        const v = await visitor(), { page } = v; await go(page, BOUNTY); const text = (await page.innerText('main')).replace(/\s+/g, ' '), links = await page.$$eval('main a', a => a.map(x => x.getAttribute('href')))
        for (const to of ['https://github.com/SGit-AI/SGit-AI__Website__Send', 'https://github.com/SGit-AI/SGit-AI__Website__Send__API', 'https://github.com/SovereignWebsite/Issues__Send/blob/dev/issues/send-72/work/threat-model.md', '/test-agents/', '/contacts/#ready', FOUND, TXT]) assert.ok(links.includes(to), to)
        const mail = links.filter(l => l.startsWith('mailto:')); assert.ok(mail.length); for (const m of mail) assert.equal(decodeURIComponent(m), 'mailto:agent@riskmandate.ai?subject=Security of send.sgit.ai')
        for (const a of await page.locator('main a[href^="mailto:"]').allInnerTexts()) assert.equal(a, 'Contact us')
        assert.match(text, /There is no money in it today\./); assert.match(text, /The same address takes reports of bad content that somebody sent through Send\./); assert.match(text, /Beta: no outside security review yet\./)
        assert.doesNotMatch(text, /safe harbou?r|lawyer|legal action|within \d+|\d+ (hours|days)|challenge|coming soon/i)
        assert.equal(await page.locator('.b-board li').count(), data.finders.length + (data.finders.some(f => !f.team) ? 0 : 1)); assert.deepEqual(v.faults, [])
    })
    test('neither page makes a request of its own, and both have the preview of a link', async () => {
        for (const p of [BOUNTY, FOUND]) {
            const v = await visitor(); await go(v.page, p); await v.page.waitForLoadState('networkidle'); for (const r of v.sent) assert.match(r, new RegExp(`^GET ${origin}(${p}|/assets/[\\w.-]+) `), p)
            const html = await readFile(path.join(WWW, p, 'index.html'), 'utf8'); for (const tag of ['og:title', 'og:description', 'og:image', 'twitter:card']) assert.ok(html.includes(`"${tag}"`), p + tag); assert.match(html, /http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self';/)
        }
    })
    test('the security page, the foot and Admin lead there', async () => {
        const { page } = await visitor(); for (const [from, at] of [['/learn/security/', 'main'], ['/', 'footer'], ['/admin/', 'main']]) { await go(page, from); await page.locator(`${at} a[href="${BOUNTY}"]`).first().click(); await page.waitForURL('**' + BOUNTY) }
        await page.locator('main a[href="' + FOUND + '"]').first().click(); await page.waitForURL('**' + FOUND); await page.locator('.b-empty a').click(); await page.waitForURL('**' + BOUNTY)
    })
    test('the details can be locked for our security agent, just as the page says', async () => {
        const v = await visitor(), { page } = v; await go(page, BOUNTY); const words = await page.innerText('#lock'), agent = (await json('website/data/people.json')).people.find(p => p.id === 'send-security')
        for (const w of [agent.name, 'Send something', 'no end date', 'More choices', 'locked text', '1,500 bytes']) assert.ok(words.includes(w), w)
        await page.click('#lock a'); await page.waitForURL('**/contacts/#ready'); const card = page.locator(`[data-ready="${agent.fingerprint}"]`); await card.getByRole('button', { name: 'Add to my contacts' }).click({ timeout: WAIT }); await card.getByRole('button', { name: 'Send something' }).click({ timeout: WAIT })
        await page.waitForURL('**/send/'); await says(page, '#their-key-says', /The Send security agent/); await page.locator('summary', { hasText: 'More choices' }).click(); await page.check('input[name=what][value=secret]'); await page.selectOption('#secret-days', { label: 'no end date' })
        const locked = await lockSecret(page, 'A made-up weakness: the teapot is purple.'), secret = send.secret.fromText(locked); assert.match(locked, /^s\./)
        await assert.rejects(async () => send.secret.open(secret, { privateKey: (await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, false, ['decrypt'])).privateKey }))
        const other = await visitor(); await go(other.page, '/open/#' + locked); await other.page.waitForSelector('#no-key', { timeout: WAIT }); assert.match(await other.page.innerText('#no-key'), new RegExp(agent.fingerprint)); assert.ok(!v.sent.some(r => r.includes('teapot')))
    })
    test('security.txt is served as it is written, and the gate takes it', async () => {
        const { page } = await visitor(), r = await page.goto(origin + TXT); assert.equal(r.status(), 200); assert.match(r.headers()['content-type'], /^text\/plain/); const text = await r.text(); assert.equal(text, await readFile(path.join(ROOT, 'website/static', TXT), 'utf8'))
        const field = n => [...text.matchAll(new RegExp(`^${n}: (.*)$`, 'gm'))].map(m => m[1]); assert.deepEqual(field('Contact'), ['mailto:agent@riskmandate.ai']); assert.deepEqual(field('Preferred-Languages'), ['en, pt']); assert.equal(field('Expires').length, 1)
        for (const n of ['Policy', 'Acknowledgments', 'Canonical']) { const [to] = field(n), a = await page.goto(to.replace('https://send.sgit.ai', origin)); assert.equal(a.status(), 200, n) }
        assert.deepEqual(gate(), { ok: true, text: 'the findings and security.txt are right\n' })
    })
    test('the gate fails 30 days before the end, and when security.txt is wrong or gone', async () => {
        const text = await readFile(path.join(WWW, TXT), 'utf8'), ends = new Date(/^Expires: (.*)$/m.exec(text)[1]), before = days => new Date(ends - days * 864e5).toISOString().slice(0, 10)
        assert.ok(gate(before(30)).ok); assert.match(gate(before(29)).text, /Expires: 29 days are left/); assert.ok(!gate(before(29)).ok); assert.ok(!gate(before(-1)).ok); assert.match(gate(before(365)).text, /less than a year/)
        const folder = await mkdtemp(path.join(tmpdir(), 'www-')), today = before(200)
        try {
            for (const f of ['.nojekyll', '.well-known', 'learn/security']) await cp(path.join(WWW, f), path.join(folder, f), { recursive: true }); assert.ok(gate(today, folder).ok)
            const change = (from, to) => { const t = text.replace(from, to); assert.notEqual(t, text); return t }
            for (const [bad, want] of [[change(/^Contact.*\n/m, ''), /no Contact/], [change('mailto:', ''), /is not a mailto/], [change(/^Expires.*\n/m, ''), /no Expires/], [change(/^(Expires.*\n)/m, '$1$1'), /more than once/], [change('T00:00:00Z', ''), /is not a time/], [change('Policy: https://send.sgit.ai', 'Policy: http://send.sgit.ai'), /Policy is not/],
                [change('Acknowledgments: ', 'Acknowledgements: '), /not a field of RFC 9116/], [change('Canonical: https://send', 'Canonical: https://old'), /Canonical is not/], [change('en, pt', 'English please'), /is not a language/], [change('Contact: ', 'Contact:'), /is not a comment/]]) {
                await writeFile(path.join(folder, TXT), bad); const r = gate(today, folder); assert.ok(!r.ok); assert.match(r.text, want)
            }
            await writeFile(path.join(folder, TXT), text); await rm(path.join(folder, '.nojekyll')); assert.match(gate(today, folder).text, /nojekyll/); await rm(path.join(folder, '.well-known'), { recursive: true }); assert.match(gate(today, folder).text, /is not there/)
        } finally { await rm(folder, { recursive: true, force: true }) }
        assert.match(python(`d = bounty.read(); d['findings'][0]['version'] = 'v9.9.9'; d['findings'][1]['severity'] = 'Awful'; d['findings'][2]['finder'] = 'somebody'; d['findings'][3]['repair'] = ''\nprint(*bounty.data_problems(d, {'v0.1.11', 'v0.1.12'}), sep='\\n')`), /no version v9\.9\.9\n[^]*a level is one of[^]*nobody has the id somebody\n[^]*each with something in it/)
    })
    for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 1280]) test(`${colorScheme}, ${width} px: normal and double text, wide letters, no sideways scroll, axe clean`, async () => {
        const v = await visitor({ colorScheme, viewport: { width, height: 844 } }), { page } = v
        for (const [p, name] of [[BOUNTY, 'bounty'], [FOUND, 'found']]) {
            await go(page, p); await look(page, `${name}-${width}-${colorScheme}`)
            for (const [size, font] of [['200%', ''], ['', '"DejaVu Sans"'], ['200%', '"DejaVu Sans"']]) {
                await page.evaluate(([s, f]) => { document.documentElement.style.fontSize = s; document.body.style.fontFamily = f }, [size, font])
                const wide = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('main *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.className || e.tagName)]); assert.ok(wide[0] <= 0 && wide.length === 1, `${name} ${width} ${size} ${font}: ${wide}`)
            }
        }
        assert.deepEqual(v.faults, [])
    })
    test('the row of the menu stays one row at 1160 px in a wide font', async () => {
        const { page } = await visitor({ viewport: { width: 1160, height: 800 } }); await go(page, BOUNTY); await page.evaluate(() => { document.body.style.fontFamily = '"DejaVu Sans"' }); const tops = await page.$$eval('nav.site .nav-items > .ni', a => a.map(x => Math.round(x.getBoundingClientRect().top))); assert.equal(new Set(tops).size, 1); assert.ok((await page.locator('nav.site .row').boundingBox()).height < 70)
    })
})

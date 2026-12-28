/* closed.mjs: makes the three pictures of /examples/ that do not open (Issues__Send #722), from files.mjs, with the drawing of Send itself.
 *
 *   python3 tools/build.py && SEND_API=<checkout> node tools/examples/closed.mjs
 *
 * for-one is encrypted for a key that is made here and thrown away at once. ended has a last day in the past. small is a whole one, made 120 pixels wide. It writes website/assets/examples/<id>.webp,
 * and their part of website/data/examples.json and of website/assets/app/example-list.js. Each run gives other pictures. Nothing reaches a server. */
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import * as M from '../../tests/browser.mjs'
import { CLOSED } from './files.mjs'
const box = await mkdtemp(path.join(tmpdir(), 'closed-')), DATA = path.join(M.ROOT, 'website/data/examples.json'), LIST = path.join(M.ROOT, 'website/assets/app/example-list.js'), data = JSON.parse(await readFile(DATA, 'utf8')), done = []
await M.start(); const { context, page } = await M.visitor(); await M.go(page, '/open/')
const DRAW = { 'for-one': 1, ended: 3, small: 0 }, WIDE = { small: 120 }
for (const e of CLOSED) {
    const png = await page.evaluate(async ([id, drawing, api]) => {
        const [sec, keys, { drawMessage }] = await Promise.all([import(`/api/${api}/send/send-secret.js`), import(`/api/${api}/send/send-keys.js`), import('/assets/secret/message-card.mjs')])
        const text = 'Nobody reads this one.', key = id === 'for-one' && await keys.makeKeyPair(), print = key && (await keys.readPublicKey(await keys.publicKeyText(key.publicKey))).fingerprint, end = id === 'ended' && new Date('2026-01-31T00:00:00Z')
        const bytes = await sec.seal(key ? { text, opens: 'person', to: key.publicKey, endsAt: null } : { text, opens: 'open', endsAt: end || null, ...end && { now: Date.parse('2026-01-01T00:00:00Z') } }), c = document.createElement('canvas')
        drawMessage(c, { bytes, opens: key ? 'person' : 'open', print, until: end ? 'Our page opened it until 31 January 2026' : 'It has no end date', artwork: { drawing, mood: 0 } }); return c.toDataURL('image/png').split(',')[1]
    }, [e.id, DRAW[e.id], M.pin.release])
    const from = path.join(box, 'card.png'), to = path.join(M.ROOT, 'website/assets/examples', e.id + '.webp'); await writeFile(from, Buffer.from(png, 'base64'))
    execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\ni = Image.open(sys.argv[1]).convert("RGB"); w = int(sys.argv[3]); i.resize((w, round(i.height * w / i.width)), Image.LANCZOS).save(sys.argv[2], quality=62, method=6)', from, to, String(WIDE[e.id] ?? 720)])
    done.push({ id: e.id, title: e.title, says: e.says, picture: (await readFile(to)).length }); console.log(e.id, '->', done.at(-1).picture)
}
await context.close(); await M.end(); await rm(box, { recursive: true, force: true })
await writeFile(DATA, JSON.stringify({ ...data, closed: done }, null, 1) + '\n')
await writeFile(LIST, (await readFile(LIST, 'utf8')).replace(/\n\/\*\* Three that do not open[\s\S]*$/, '\n') + `/** Three that do not open, made by tools/examples/closed.mjs (#722). */\nexport const CLOSED = ${JSON.stringify(CLOSED.map(e => e.id)).replaceAll('"', "'").replaceAll(',', ', ')}\n`)

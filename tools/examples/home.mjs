/* home.mjs: makes the examples of the home page again, from home-art.mjs (Issues__Send #496).
 *
 *   EXAMPLE_KEY=<the private key for examples, PEM> node tools/examples/home.mjs
 *
 * Into website/assets/examples/home/: <id>.webp, the front; <id>-s.webp, small; <id>-1.webp and on, what is inside, as the home page shows it; and for those with `real`, <id>.png, a picture with
 * these pages in it, signed, for /open/?example=home-<id>. Then website/data/home-examples.json, with the SHA-256 of each. The key signs examples and nothing else: in signers.mjs it has the role
 * "example", which can be shown and can do nothing (terms of cl-1.security.semgrep, #496). It is never in the repository. Without EXAMPLE_KEY only the pictures are made, and nothing is signed.
 * It needs Playwright and Pillow. Nothing here reaches a server. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ART, STYLE } from './home-art.mjs'
import { parcel, P } from '../../tests/parcel.mjs'
import { EXAMPLE } from '../../website/assets/briefing/signers.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = path.join(ROOT, 'website/assets/examples/home'), box = await mkdtemp(path.join(tmpdir(), 'home-')), at = f => path.join(box, f), { chromium } = createRequire(ROOT + '/')('playwright')
const MADE = '2026-12-29T23:00:00Z', FROM = 'An example of Send, made up'
const PY = `import sys\nfrom PIL import Image\nout, src = sys.argv[1], sys.argv[2]\nfor a in sys.argv[3:]:\n    f, t, w, h, how = a.split('|'); i = Image.open(src + '/' + f).convert('RGB').resize((int(w), int(h)), Image.LANCZOS)\n    if how == 'png': i.quantize(160, dither=Image.Dither.NONE).save(src + '/' + t, optimize=True)\n    else: i.save((src if how.startswith('in') else out) + '/' + t, quality=int(how[-2:]), method=6)`
await mkdir(OUT, { recursive: true }); const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 1260 } }), jobs = [], list = []
for (const [id, a] of Object.entries(ART)) {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${STYLE}</style>${a.front ?? ''}${a.inside.map(([, x]) => x).join('')}`); await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
    if (a.front) { await page.locator('.front').screenshot({ path: at(`${id}.png`) }); jobs.push(`${id}.png|${id}.webp|640|800|80`, `${id}.png|${id}-s.webp|160|200|72`); if (a.real) jobs.push(`${id}.png|${id}-front.png|720|900|png`) }
    const pages = await page.locator('.in').all(); for (const [i, x] of pages.entries()) { await x.screenshot({ path: at(`${id}-${i + 1}.png`) }); jobs.push(`${id}-${i + 1}.png|${id}-${i + 1}.webp|960|600|70`); if (a.real) jobs.push(`${id}-${i + 1}.png|${id}-${i + 1}-in.webp|1120|700|in74`) }
}
await b.close(); execFileSync('python3', ['-c', PY, OUT, box, ...jobs])
if (process.env.EXAMPLE_KEY) {
    const der = Buffer.from((await readFile(process.env.EXAMPLE_KEY, 'utf8')).replace(/-----[^-]+-----|\s/g, ''), 'base64'), privateKey = await crypto.subtle.importKey('pkcs8', der, P, true, ['sign']), { x, y } = await crypto.subtle.exportKey('jwk', privateKey)
    if (x !== EXAMPLE.x || y !== EXAMPLE.y) throw new Error(`this is not the key for examples of signers.mjs: x ${x} y ${y}`)
    const keys = { privateKey, publicKey: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y }, P, true, ['verify']) }
    for (const [id, a] of Object.entries(ART)) if (a.real) {
        const files = {}, slides = []; for (const [i, [title]] of a.inside.entries()) { const file = `${i + 1}.webp`; slides.push({ title, file }); files[file] = await readFile(at(`${id}-${i + 1}-in.webp`)) }
        const brief = { format: 'debrief/1', from: FROM, number: 1, version: 1, at: MADE, headline: a.headline, needs: [{ id: 'answer', title: a.ask[0], options: a.ask[1] }], slides }
        const made = await parcel({ 'debrief.json': JSON.stringify(brief), ...files }, { keys, picture: await readFile(at(`${id}-front.png`)), change: s => ({ ...s, title: a.headline, message: 'A made-up example, from the home page of Send', by: FROM, at: MADE }) })
        await writeFile(path.join(OUT, `${id}.png`), made); list.push({ id, sha256: createHash('sha256').update(made).digest('hex'), bytes: made.length })
    }
    await writeFile(path.join(ROOT, 'website/data/home-examples.json'), JSON.stringify({ note: 'Made by tools/examples/home.mjs. Do not edit.', examples: list }, null, 1) + '\n')
}
await rm(box, { recursive: true, force: true }); console.log(list.map(x => `${x.id} ${Math.round(x.bytes / 1024)} KB`).join(', ') || 'pictures only: nothing was signed')

/* home.mjs: makes the pictures of the examples on the home page again, from home-art.mjs (Issues__Send #496): node tools/examples/home.mjs
 *
 * Into website/assets/examples/home/: <id>.webp, the front; <id>-s.webp, small; <id>-1.webp and on, what is inside. They are drawings, and hold no file. It needs Playwright and Pillow. */
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ART, STYLE } from './home-art.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = path.join(ROOT, 'website/assets/examples/home'), box = await mkdtemp(path.join(tmpdir(), 'home-')), at = f => path.join(box, f), { chromium } = createRequire(ROOT + '/')('playwright')
const PY = `import sys\nfrom PIL import Image\nout, src = sys.argv[1], sys.argv[2]\nfor a in sys.argv[3:]:\n    f, t, w, h, how = a.split('|'); i = Image.open(src + '/' + f).convert('RGB').resize((int(w), int(h)), Image.LANCZOS)\n    i.save(out + '/' + t, quality=int(how), method=6)`
await mkdir(OUT, { recursive: true }); const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 1260 } }), jobs = []
for (const [id, a] of Object.entries(ART)) {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${STYLE}</style>${a.front ?? ''}${a.inside.map(([, x]) => x).join('')}`); await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
    if (a.front) { await page.locator('.front').screenshot({ path: at(`${id}.png`) }); jobs.push(`${id}.png|${id}.webp|640|800|80`, `${id}.png|${id}-s.webp|160|200|72`) }
    const pages = await page.locator('.in').all(); for (const [i, x] of pages.entries()) { await x.screenshot({ path: at(`${id}-${i + 1}.png`) }); jobs.push(`${id}-${i + 1}.png|${id}-${i + 1}.webp|960|600|70`) }
}
await b.close(); execFileSync('python3', ['-c', PY, OUT, box, ...jobs])
await rm(box, { recursive: true, force: true }); console.log('made')

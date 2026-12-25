/* icons.mjs: draws the icons for a phone and for an installed app, website/assets/app-icon-*.png, from website/assets/icon.svg. Phones take no SVG.
 *
 *   node tools/icons.mjs
 *
 * They are full squares, because each phone cuts its own shape. The one for "maskable" has a smaller bird: a phone may cut it to a circle of 80% of the width, and no wing may go.
 * Put the SHA-256 that this prints in PICTURES in tools/check.py. */
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execSync } from 'node:child_process'
import path from 'node:path'

const ASSETS = path.resolve(import.meta.dirname, '../website/assets'), svg = (await readFile(path.join(ASSETS, 'icon.svg'), 'utf8')).replace(' rx="12"', '')
const AT = 'translate(8 8) scale(.75)', MIDDLE = [26.54, 30.86], REACH = 36.5, SMALL = 64 * .4 * .93 / REACH      // the smallest circle around the bird, in its own units, just inside the safe circle
if (!svg.includes(AT)) throw Error('icon.svg has another place for the bird: look at MIDDLE and REACH here')
const safe = svg.replace(AT, `translate(${MIDDLE.map(m => (32 - m * SMALL).toFixed(3)).join(' ')}) scale(${SMALL.toFixed(4)})`)
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })), page = await browser.newPage()
for (const [name, size, drawing] of [['180', 180, svg], ['192', 192, svg], ['512', 512, svg], ['maskable-512', 512, safe]]) {
    await page.setViewportSize({ width: size, height: size }); await page.setContent(`<!doctype html><style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${drawing}`)
    const png = await page.screenshot({ type: 'png' }); await writeFile(path.join(ASSETS, `app-icon-${name}.png`), png); console.log(`app-icon-${name}.png`, png.length, 'bytes', createHash('sha256').update(png).digest('hex'))
}
await browser.close()

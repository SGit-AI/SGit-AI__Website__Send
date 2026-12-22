/* preview.mjs: draws website/assets/preview.jpg, the picture that a chat or a post shows for a link to this site.
 *
 *   node tools/preview.mjs
 *
 * It takes the evening scene and the card out of website/pages/index.html, so the picture and the home page look the same.
 * Run it again when that drawing or these words change. The build checks the size, and refuses a page without the tags. */
import { readFile } from 'node:fs/promises'
import { execSync } from 'node:child_process'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const home = await readFile(path.join(ROOT, 'website/pages/index.html'), 'utf8')
const svg = start => { const at = home.indexOf(start); if (at < 0) throw Error('not on the home page: ' + start); return home.slice(at, home.indexOf('</svg>', at) + 6) }
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }))
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(`<!doctype html><style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;background:#0A1F33;color:#fff;font-family:system-ui,"Segoe UI",Roboto,Arial,sans-serif}
.h-defs{position:absolute;width:0}.h-scene{position:absolute;inset:0;width:100%;height:100%}.dark{position:absolute;inset:0;background:linear-gradient(90deg,#0A1F33f0 0,#0A1F33e0 42%,#0A1F3300 72%)}
.h-hand{position:absolute;right:48px;top:22px;width:496px;overflow:visible}
.words{position:absolute;left:68px;top:0;bottom:0;width:600px;display:grid;align-content:center;gap:28px}
h1{font-size:67px;line-height:1.05;letter-spacing:-.035em;font-weight:800}p{font-size:34px;font-weight:800;letter-spacing:-.03em}p span{color:#5CD6C4}
</style>${svg('<svg width="0"')}${svg('<svg class="h-scene"')}<div class="dark"></div>${svg('<svg class="h-hand"')}
<div class="words"><p>send<span>.sgit.ai</span></p><h1>Send a file or a secret, locked before it leaves you</h1></div>`)
await page.screenshot({ path: path.join(ROOT, 'website/assets/preview.jpg'), type: 'jpeg', quality: 86 })
await browser.close()

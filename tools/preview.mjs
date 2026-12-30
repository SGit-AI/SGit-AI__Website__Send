/* preview.mjs: draws the pictures that a chat or a post shows for a link to this site: website/assets/preview.jpg for all of it, and preview-open.jpg
 * for the pages where somebody arrives who got something (`previews` in website/site.json).
 *
 *   node tools/preview.mjs
 *
 * It takes the evening scene out of website/pages/index.html and the pictures out of tools/preview/ (made by tools/home-pictures.mjs), with the logo of website/logo.svg, so the picture and the home page look the same.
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
const image = async (name, css) => `<img style="position:absolute;border-radius:16px;box-shadow:0 26px 48px -10px #04101Cb3;${css}" src="data:image/webp;base64,${(await readFile(path.join(ROOT, `tools/preview/${name}.webp`))).toString('base64')}">`
const LOGO = await readFile(path.join(ROOT, 'website/logo.svg'), 'utf8')
async function draw(file, h1, more, pictures) {
    await page.setContent(`<!doctype html><style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;background:#0A1F33;color:#fff;font-family:system-ui,"Segoe UI",Roboto,Arial,sans-serif}
.h-defs{position:absolute;width:0}.h-scene{position:absolute;inset:0;width:100%;height:100%}.dark{position:absolute;inset:0;background:linear-gradient(90deg,#0A1F33f0 0,#0A1F33e0 42%,#0A1F3300 72%)}
.words{position:absolute;left:68px;top:0;bottom:0;width:570px;display:grid;align-content:center;gap:28px}
h1{font-size:64px;line-height:1.05;letter-spacing:-.035em;font-weight:800;text-wrap:balance}p{font-size:32px;line-height:1.3;color:#D5E3EE}.logo{color:#F8FCFF}.logo svg{display:block;width:380px;height:66px}.sg-logo__two{color:#56E6CA}.logo span{display:block;font-size:28px;margin:8px 0 0 89px}
.note{position:absolute;right:44px;bottom:54px;width:350px;padding:24px 28px 26px;border-radius:18px;background:#fff;color:#0A1F33;box-shadow:0 26px 48px -10px #04101Cd0;font-size:33px;font-weight:650;line-height:1.25;transform:rotate(-2deg)}.note b{display:block;margin-bottom:8px;color:#0B6A66;font-size:21px;font-weight:700}
</style>${svg('<svg width="0"')}${svg('<svg class="h-scene"')}<div class="dark"></div>${pictures}
<div class="words"><div class="logo">${LOGO}<span>send.sgit.ai</span></div><h1>${h1}</h1>${more}</div>`)
    await page.screenshot({ path: path.join(ROOT, 'website/assets', file), type: 'jpeg', quality: 84 })
}
await draw('preview.jpg', 'Send a file or a secret, encrypted before it leaves you', '', await image('monarch', 'width:330px;left:640px;top:150px;transform:rotate(-9deg)') + await image('saturn', 'width:412px;left:756px;top:52px;transform:rotate(4deg)'))
await draw('preview-open.jpg', 'There is a message for you inside the picture', '<p>Open it here. Free, with no account.</p>', await image('liftoff', 'width:408px;left:700px;top:44px;transform:rotate(-4deg)') + '<div class="note"><b>Opened</b>Hello! This was inside the picture.</div>')
const { featureCard } = await import('./feature-card.mjs')
await page.setContent('<!doctype html><style>body{margin:0}canvas{display:block}</style><canvas width="1200" height="630"></canvas>')
await page.evaluate(featureCard)
await page.screenshot({ path: path.join(ROOT, 'website/assets/preview-reality.jpg'), type: 'jpeg', quality: 84 })
await browser.close()

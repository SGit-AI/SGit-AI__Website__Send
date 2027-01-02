/* designs.mjs: draws the pictures of the designs of the home page, from www/ as it is built:
 *
 *   python3 tools/build.py && node tools/designs.mjs && python3 tools/build.py          (node tools/designs.mjs 6 7 for only these)
 *
 * One picture for each entry of website/data/designs.json: website/assets/designs/<n>.webp, the first screen on a computer. /designs/ and the pop-up show it small, and the
 * pop-up shows it large on the pages whose policy allows no frame. They are not made by the build, so draw them again when a design changes. Nothing is asked of another host. */
import path from 'node:path'
import http from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { execSync } from 'node:child_process'
import { page as local } from './serve.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'website/assets/designs'), { tabs } = JSON.parse(await readFile(path.join(ROOT, 'website/data/designs.json'), 'utf8'))
const QUALITY = .58, WIDE = 800, HIGH = 500, only = process.argv.slice(2)
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
const server = http.createServer(async (q, r) => { const p = await local(path.join(ROOT, 'www'), q.url); r.writeHead(p ? 200 : 404, { 'content-type': p?.type ?? 'text/plain' }); r.end(p?.body) })
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const origin = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })), press = await browser.newPage()

for (const d of tabs[0].designs) {
    if (only.length && !only.includes(String(d.n))) continue
    const context = await browser.newContext({ locale: 'en-GB', colorScheme: 'light', reducedMotion: 'reduce', bypassCSP: true, viewport: { width: 1280, height: 800 } }), page = await context.newPage()
    await context.addInitScript(() => { globalThis.sendNobody = true })                              // no line about a persona in a picture of a design
    await context.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort())
    await page.goto(origin + d.href, { waitUntil: 'networkidle' })
    await page.addStyleTag({ content: '.ver { visibility: hidden }' })                              // the number would soon be an old one
    await page.evaluate(async () => { document.documentElement.classList.add('d-shown'); await document.fonts.ready; await new Promise(ok => setTimeout(ok, 700)) })
    const png = (await page.screenshot({ type: 'png' })).toString('base64'); await context.close()
    const webp = await press.evaluate(async ([data, quality, wide, high]) => {                                 // Chromium makes the WebP: playwright gives only PNG and JPEG
        const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob()), canvas = document.createElement('canvas')
        canvas.width = wide; canvas.height = high; const c = canvas.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(image, 0, 0, wide, high)
        return canvas.toDataURL('image/webp', quality).split(',')[1]
    }, [png, QUALITY, WIDE, HIGH])
    await writeFile(path.join(OUT, `${d.n}.webp`), Buffer.from(webp, 'base64')); console.log(`${d.n}.webp, ${Math.round(webp.length * .75 / 1000)} KB`)
}
await browser.close(); server.close()

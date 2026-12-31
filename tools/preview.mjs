/* preview.mjs: draws the pictures that a chat or a post shows for a link to this site, 1200 by 630: website/assets/preview.jpg and preview-pt.jpg
 * for all of it, and preview-open.jpg for the pages where somebody arrives who got something (`previews` in website/site.json).
 *
 *   node tools/preview.mjs
 *
 * The words come from where they stand: the first line of the home page, and the descriptions in website/site.json, with their Portuguese in website/lang/pt/.
 * The pieces of the first picture are cut out of an example of the home page (website/assets/examples/home/trip*.webp), from places without words, so that one drawing
 * serves both languages. The evening of the second one is the scene of the use cases, and its rocket is in tools/preview/ (tools/home-pictures.mjs).
 * A chat shows it as small as 300 wide: large words, few of them. Run it again when one of these changes. The build checks the size. The Portuguese card of /learn/letters/ is tools/preview-pt.mjs. */
import { readFile } from 'node:fs/promises'
import { execSync } from 'node:child_process'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..'), read = f => readFile(path.join(ROOT, 'website', f), 'utf8'), webp = async f => `data:image/webp;base64,${(await readFile(path.join(ROOT, f))).toString('base64')}`
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }))
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } }), LOGO = await read('logo.svg'), site = JSON.parse(await read('site.json'))
const pt = async (file, en) => JSON.parse(await read(`lang/pt/${file}.json`))[en] ?? (() => { throw Error(`no Portuguese in ${file}.json for: ${en}`) })()

const STYLE = `*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;background:#0A1F33;color:#fff;font-family:system-ui,"Segoe UI",Roboto,Arial,sans-serif}
.words{position:absolute;left:64px;top:0;bottom:0;width:600px;display:grid;align-content:center;gap:34px}h1{font-size:78px;line-height:1.04;letter-spacing:-.04em;font-weight:800;text-wrap:balance}p{font-size:34px;line-height:1.3;color:#D5E3EE}
.logo{color:#F8FCFF}.logo svg{display:block;width:330px;height:57px}.sg-logo__two{color:#56E6CA}`
async function shoot(file, lang, html) {
    await page.setContent(`<!doctype html><html lang="${lang}"><style>${STYLE}</style>${html}</html>`); await page.evaluate(() => document.fonts.ready)
    const out = await page.evaluate(() => [...document.querySelectorAll('.words > *')].filter(e => { const r = e.getBoundingClientRect(); return r.top < 24 || r.bottom > 606 || e.scrollWidth > e.clientWidth + 1 }).map(e => e.textContent)); if (out.length) throw Error(`${file}: no room for ${out}`)
    await page.screenshot({ path: path.join(ROOT, 'website/assets', file), type: 'jpeg', quality: 86 })
}

/** A piece of an example: cut out of it at x, y, wide, high (in its own dots), and laid down at left, top, as wide as w, turned. */
const HOME = 'website/assets/examples/home/', trip = await webp(HOME + 'trip.webp'), photos = await webp(HOME + 'trip-3.webp')
const piece = (src, [sw, sh], [x, y, wide, high], [left, top, w, turn], more = '') => `<div style="position:absolute;left:${left}px;top:${top}px;width:${w}px;height:${Math.round(w * high / wide)}px;transform:rotate(${turn}deg);border:7px solid #fff;border-radius:20px;overflow:hidden;box-shadow:0 26px 48px -10px #04101Cd0;background:url(${src}) ${-x * w / wide}px ${-y * w / wide}px / ${sw * w / wide}px ${sh * w / wide}px">${more}</div>`
const photo = (column, row, at, more) => piece(photos, [960, 600], [24 + column * 231, 24 + row * 273, 214, 254], at, more), PLAY = '<svg viewBox="0 0 100 100" style="position:absolute;inset:0;margin:auto;width:56%"><circle cx="50" cy="50" r="46" fill="#fff"/><path d="M40 29v42l34-21z" fill="#0A1F33"/></svg>'
const paper = ([left, top, w, turn]) => `<svg viewBox="0 0 200 240" style="position:absolute;left:${left}px;top:${top}px;width:${w}px;transform:rotate(${turn}deg);filter:drop-shadow(0 18px 22px #04101Cc0)"><path d="M14 0h132l54 54v172a14 14 0 0 1-14 14H14a14 14 0 0 1-14-14V14A14 14 0 0 1 14 0z" fill="#FFF9EC"/><path d="M146 0l54 54h-42a12 12 0 0 1-12-12z" fill="#E3D9C2"/><g stroke="#0B6A66" stroke-width="13" stroke-linecap="round"><path d="M28 48h72"/><path d="M28 92h144M28 124h144M28 156h110" stroke="#C9BFA8" stroke-width="9"/><path d="M28 200h52" stroke="#C4482C"/></g></svg>`
const pieces = paper([690, 26, 190, -13]) + photo(0, 1, [1000, 34, 164, 9]) + photo(1, 1, [1018, 394, 166, -7]) + piece(trip, [640, 800], [0, 238, 372, 462], [742, 96, 344, -3]) + photo(3, 1, [668, 420, 150, -8], PLAY) + photo(0, 0, [1040, 218, 150, 5])
const title = /<h1>([^<]+)<\/h1>/.exec(await read('pages/index.html'))[1]
for (const [file, lang, words] of [['preview.jpg', 'en', title], ['preview-pt.jpg', 'pt-PT', await pt('home-examples', title)]])
    await shoot(file, lang, `<div style="position:absolute;inset:0;background:radial-gradient(70% 95% at 76% 38%,#1B6470 0,#10394D 48%,#0A1F33 100%)"></div>${pieces}<div class="words"><div class="logo">${LOGO}</div><h1>${words}</h1></div>`)

const evening = await read('pages/use-cases/write-to-each-other/index.html'), svg = start => { const at = evening.indexOf(start); if (at < 0) throw Error('no evening in the page Write to each other: ' + start); return evening.slice(at, evening.indexOf('</svg>', at) + 6) }
const open = site.previews.find(p => p.image.endsWith('/preview-open.jpg')), rocket = await webp('tools/preview/liftoff.webp')
{          // in English alone: /open/ and /secret/ have one address for both languages
    const [h1, line] = open.alt.split('. ')
    await shoot('preview-open.jpg', 'en', `<style>.h-defs{position:absolute;width:0}.h-scene{position:absolute;inset:0;width:100%;height:100%}.note{position:absolute;right:36px;bottom:46px;width:372px;padding:24px 28px 26px;border-radius:18px;background:#fff;color:#0A1F33;box-shadow:0 26px 48px -10px #04101Cd0;font-size:35px;font-weight:650;line-height:1.22;transform:rotate(-2deg)}.note b{display:block;margin-bottom:8px;color:#0B6A66;font-size:24px}h1{font-size:68px}</style>
${svg('<svg width="0"')}${svg('<svg class="h-scene"')}<div style="position:absolute;inset:0;background:linear-gradient(90deg,#0A1F33f0 0,#0A1F33e0 42%,#0A1F3300 78%)"></div><img alt="" style="position:absolute;border-radius:16px;box-shadow:0 26px 48px -10px #04101Cb3;width:408px;left:712px;top:44px;transform:rotate(-4deg)" src="${rocket}">
<div class="note"><b>Opened</b>Hello! This was inside the picture.</div><div class="words"><div class="logo">${LOGO}</div><h1>${h1}</h1><p>${line}. Free, with no account.</p></div>`)
}
const { featureCard } = await import('./feature-card.mjs')
await page.setContent('<!doctype html><style>body{margin:0}canvas{display:block}</style><canvas width="1200" height="630"></canvas>')
await page.evaluate(featureCard)
await page.screenshot({ path: path.join(ROOT, 'website/assets/preview-reality.jpg'), type: 'jpeg', quality: 84 })
const { answerCard } = await import('./answer-card.mjs')
for (const pic of site.previews.filter(p => p.image.startsWith('/assets/preview-answer-'))) {
    const topic = path.basename(pic.image, '.jpg').slice('preview-answer-'.length)
    const file = topic === 'drive' ? 'every-words' : 'answers'
    for (const [image, title] of [[pic.image, pic.alt], [pic.local.pt, await pt(file, pic.alt)]]) {
        await page.evaluate(answerCard, { topic, title })
        await page.screenshot({ path: path.join(ROOT, 'website', image), type: 'jpeg', quality: 86 })
    }
}
const { uuidCard } = await import('./uuid-card.mjs')
const uuid = site.previews.find(p => p.pages.includes('/tools/uuid/'))
for (const [image, title] of [[uuid.image, uuid.alt], [uuid.local.pt, await pt('tools-uuid', uuid.alt)]]) {
    await page.evaluate(uuidCard, title)
    await page.screenshot({ path: path.join(ROOT, 'website', image), type: 'jpeg', quality: 86 })
}
const { pictureCard } = await import('./picture-card.mjs')
for (const pic of site.previews.filter(p => p.image.startsWith('/assets/preview-picture-'))) for (const [image, title] of [[pic.image, pic.alt], [pic.local.pt, await pt('tools-pictures-pages', pic.alt)]]) {
    await page.evaluate(pictureCard, { job: path.basename(pic.image, '.jpg').slice('preview-picture-'.length), title })
    await page.screenshot({ path: path.join(ROOT, 'website', image), type: 'jpeg', quality: 86 })
}
const { boardCard } = await import('./board-card.mjs')
const board = site.previews.find(p => p.pages.includes('/use-cases/brief-a-board/'))
for (const [image, title] of [[board.image, board.alt], [board.local.pt, await pt('use-board', board.alt)]]) {
    await page.evaluate(boardCard, title)
    await page.screenshot({ path: path.join(ROOT, 'website', image), type: 'jpeg', quality: 86 })
}
const { filmCard } = await import('./film-card.mjs')
const film = site.previews.find(p => p.pages.includes('/use-cases/send-a-film/'))
for (const [image, title] of [[film.image, film.alt], [film.local.pt, await pt('use-film', film.alt)]]) {
    await page.evaluate(filmCard, title)
    await page.screenshot({ path: path.join(ROOT, 'website', image), type: 'jpeg', quality: 86 })
}
const { askCard } = await import('./ask-card.mjs')
const ask = site.previews.find(p => p.pages.includes('/use-cases/ask-for-a-secret/'))
for (const [image, title] of [[ask.image, ask.alt], [ask.local.pt, await pt('use-ask', ask.alt)]]) {
    await page.evaluate(askCard, title)
    await page.screenshot({ path: path.join(ROOT, 'website', image), type: 'jpeg', quality: 86 })
}
await browser.close()

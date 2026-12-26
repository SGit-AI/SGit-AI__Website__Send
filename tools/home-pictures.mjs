/* home-pictures.mjs: draws the pictures of the home page, website/assets/home/, with the code that draws the real ones (website/assets/secret/).
 *
 *   node tools/home-pictures.mjs
 *
 * They are real: SEALED below is a made-up secret, locked by the released API with the words that stand beside the picture, "maple river candle orbit velvet stone". Whoever
 * saves the first picture and gives it to /secret/ can open it: tests/test_home.mjs does. The three with a brand say the same with a made-up name and colours.
 * Run it again after a change of the drawings, and then node tools/preview.mjs. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execSync } from 'node:child_process'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'website/assets/home'), SITE = 'http://pictures.example'
/** "Hello Maren, The door code is 4071. See you on Friday." It has no end date. */
const SEALED = 's.EgAAAACC5QiGyQeEUr7QoU9RoVds8PZqlMg-u92QTtgMDdFim5OorXLnFlSVno2uPGaePsFTCxW1-rVScU5grLY09y2p7tL9POR_u1FZehi5KSuftf72IEN-T6O2AztnnS06qarINWtgPg'
const brand = (id, name, mood) => ({ file: `brand-${id}`, wide: 400, drawing: 'monarch', mood, words: { title: 'A secret for you', who: 'It asks for the words. The sender has them.', how: `Choose this picture at ${id}.example/secret/`, note: 'Not sure who sent you this? Call them first.', until: 'It has no end date.', brand: name, site: `${id}.example` } })
const PICTURES = [
    ...['saturn', 'monarch', 'liftoff'].map(d => ({ file: d, to: 'tools/preview', wide: 720, drawing: d, mood: 0, opens: 'open' })),       // for tools/preview.mjs
    { file: 'saturn', wide: 720, drawing: 'saturn', mood: 0 }, { file: 'monarch', wide: 520, drawing: 'monarch', mood: 0 },
    brand('marram', 'Marram', { name: 'Marram', night: true, ground: '#4A1836', colours: ['#260A1C', '#B8416A', '#FF9E6B', '#FFF0E4'], strong: '#FF9E6B', alarm: '#FF9E6B' }),
    brand('yours', 'Your name', { name: 'Yours', night: false, colours: ['#0A1F33', '#1B7F7C', '#F6A623', '#FFFBEC'], strong: '#0B6A66', alarm: '#9A2B12' }),
    brand('ferncombe', 'Ferncombe', { name: 'Ferncombe', night: true, ground: '#1D4A2C', colours: ['#0E2A18', '#4E9A55', '#F4D35E', '#FBF8E3'], strong: '#F4D35E', alarm: '#F4D35E' }),
]
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }))
const page = await browser.newPage()
await page.route(`${SITE}/**`, async r => { const f = new URL(r.request().url()).pathname; return f === '/' ? r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }) : r.fulfill({ contentType: 'text/javascript', body: await readFile(path.join(ROOT, 'website', f)) }) })
await page.goto(SITE + '/'); await mkdir(OUT, { recursive: true })
for (const { file, to, wide, ...what } of PICTURES) {
    const got = await page.evaluate(async ({ drawing, mood, words, wide, sealed, opens = 'passphrase' }) => {
        const [{ drawCard }, { ALL }, { cardWords }] = await Promise.all([import('/assets/secret/drawn/engine.mjs'), import('/assets/secret/drawn/index.mjs'), import('/assets/secret/message-card.mjs')])
        const d = ALL.find(x => x.id === drawing), own = typeof mood === 'object', bytes = Uint8Array.from(atob(sealed.slice(2).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
        const card = document.createElement('canvas'), small = document.createElement('canvas'); drawCard(card, { bytes, words: words ?? cardWords({ opens, until: 'It has no end date' }), drawing: own ? { ...d, moods: [mood] } : d, mood: own ? 0 : mood })
        small.width = wide; small.height = wide * 5 / 4; const x = small.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(card, 0, 0, small.width, small.height)
        return small.toDataURL('image/webp', .62).split(',')[1]
    }, { ...what, wide, sealed: SEALED })
    const bytes = Buffer.from(got, 'base64'); await writeFile(path.join(to ? path.join(ROOT, to) : OUT, file + '.webp'), bytes); console.log(`${file}.webp ${Math.round(bytes.length / 1024)} KB`)
}
await browser.close()

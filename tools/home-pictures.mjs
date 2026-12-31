/* home-pictures.mjs: draws the pictures of the home page, website/assets/home/, with the code that draws the real ones (website/assets/secret/).
 *
 *   node tools/home-pictures.mjs
 *
 * They are real: SEALED below is a made-up secret, locked by the released API for whoever has the picture: nothing asks for words since v0.2.46 (Issues__Send #522). Whoever
 * saves the first picture and gives it to /open/ can read it: tests/test_secret.mjs does. The three with a brand say the same with a made-up name and colours.
 * Run it again after a change of the drawings, and then node tools/preview.mjs.
 *
 *   python3 tools/build.py && node tools/home-pictures.mjs pt
 *
 * The same for the page in Portuguese, into website/assets/pt/home/ (Issues__Send #820): the words on them are those that a page of ours in that language puts there, and what is locked in them is in
 * Portuguese too. The words of the made-up brands come from website/lang/pt/pictures.json. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execSync } from 'node:child_process'
import path from 'node:path'
import { wordsOn } from './picture-words.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), [LANG = ''] = process.argv.slice(2), say = await wordsOn(LANG), OUT = path.join(ROOT, 'website/assets', LANG, 'home'), SITE = 'http://pictures.example'
/** "Hello Maren, The door code is 4071. See you on Friday." It has no end date. */
const SEALED = { '': 's.EQAAAADsEww1QblhrS9QzjRrhH-X6eGEZ_69_GtW0ISNjRjGU7RmQ0Q-sKl5XOq3m9EV3lQDeYU6V4CU28ToNh2x60jZHyWJgB8dE6fSrA-5J7K2SHqYUPQv2hAEPXMj73rvhHV7lxQzaHo0AokZTO_ox59Dy_g5wyY',
    pt: 's.EQAAAABE2TYFPhjenRqYVY1l8wSh14Liktlh4zfh9H6z3EFFEy2USG-nV1u6JGrRDpQzTvHwNBWRnQwqgujn_lXCKD6JxjKxoKtA6S5LDL4FPHaXq2rIE-TKEkoEm5GNmG8-IOj0KCTX4NBKb8t5XdgZ3Yh0SiYyp86WV5Y' }[LANG]
const brand = (id, name, mood) => ({ file: `brand-${id}`, wide: 400, drawing: 'monarch', mood, words: { title: say.text('A secret for you'), who: say.text('Whoever has this can read it.'), how: say.text('Choose this picture at {}').replace('{}', `${id}.example/secret/`), note: say.text('Not sure who sent you this? Call them first.'), until: say.text('It has no end date.'), brand: name, site: `${id}.example` } })
const PICTURES = [
    ...(LANG ? [] : ['saturn', 'monarch', 'liftoff']).map(d => ({ file: d, to: 'tools/preview', wide: 720, drawing: d, mood: 0 })),       // for tools/preview.mjs
    { file: 'saturn', wide: 720, drawing: 'saturn', mood: 0 }, { file: 'monarch', wide: 520, drawing: 'monarch', mood: 0 },
    brand('marram', 'Marram', { name: 'Marram', night: true, ground: '#4A1836', colours: ['#260A1C', '#B8416A', '#FF9E6B', '#FFF0E4'], strong: '#FF9E6B', alarm: '#FF9E6B' }),
    brand('yours', say.text('Your name'), { name: 'Yours', night: false, colours: ['#0A1F33', '#1B7F7C', '#F6A623', '#FFFBEC'], strong: '#0B6A66', alarm: '#9A2B12' }),
    brand('ferncombe', 'Ferncombe', { name: 'Ferncombe', night: true, ground: '#1D4A2C', colours: ['#0E2A18', '#4E9A55', '#F4D35E', '#FBF8E3'], strong: '#F4D35E', alarm: '#F4D35E' }),
]
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
const BUILT = LANG && path.join(ROOT, 'www', /\/r\/[0-9a-f]+/.exec(await readFile(path.join(ROOT, 'www/index.html'), 'utf8'))[0])          // the words of a page are made by the build
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }))
const page = await browser.newPage()
await page.route(`${SITE}/**`, async r => { const f = new URL(r.request().url()).pathname; return f === '/' ? r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }) : r.fulfill({ contentType: 'text/javascript', body: await readFile(f.startsWith('/assets/lang/') ? path.join(BUILT, f) : path.join(ROOT, 'website', f)) }) })
await page.goto(SITE + '/'); await mkdir(OUT, { recursive: true })
if (LANG) await page.evaluate(async lang => { await import(`/assets/lang/${lang}/home.mjs`); if (!globalThis.sgWords?.('A secret for you')) throw new Error('no words') }, LANG)
for (const { file, to, wide, ...what } of PICTURES) {
    const got = await page.evaluate(async ({ drawing, mood, words, wide, sealed, opens = 'open' }) => {
        const [{ drawCard, own: ours }, { ALL }, { cardWords }] = await Promise.all([import('/assets/secret/drawn/engine.mjs'), import('/assets/secret/drawn/index.mjs'), import('/assets/secret/message-card.mjs')])
        const d = ALL.find(x => x.id === drawing), own = typeof mood === 'object', bytes = Uint8Array.from(atob(sealed.slice(2).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
        const says = words ?? cardWords({ opens, until: 'It has no end date' }), card = document.createElement('canvas'), small = document.createElement('canvas'); drawCard(card, { bytes, words: globalThis.sgWords ? ours({ ...says, says: d.says }) : says, drawing: own ? { ...d, moods: [mood] } : d, mood: own ? 0 : mood })
        small.width = wide; small.height = wide * 5 / 4; const x = small.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(card, 0, 0, small.width, small.height)
        return small.toDataURL('image/webp', .62).split(',')[1]
    }, { ...what, wide, sealed: SEALED })
    const bytes = Buffer.from(got, 'base64'); await writeFile(path.join(to ? path.join(ROOT, to) : OUT, file + '.webp'), bytes); console.log(`${file}.webp ${Math.round(bytes.length / 1024)} KB`)
}
await browser.close()

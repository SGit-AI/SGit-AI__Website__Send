/* Portuguese chat thumbnails for the two previews used on /pt/ pages.
 * Run node tools/preview-pt.mjs before building, and after editing the translations.
 * Use the site's illustrations without codes, keys or words baked into a card. */
import { readFile } from 'node:fs/promises'
import { execSync } from 'node:child_process'
import path from 'node:path'
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
const root = path.resolve(import.meta.dirname, '../website')
const read = file => readFile(path.join(root, file), 'utf8')
const site = JSON.parse(await read('site.json'))
const logo = await read('logo.svg')
const home = await read('pages/index.html')
function scene(start) {
    const i = home.indexOf(start)
    if (i < 0) throw Error('Check the home scene for ' + start)
    return home.slice(i, home.indexOf('</svg>', i) + 6)
}
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }))
try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
    await page.route('**/*', async route => {
        const { origin, pathname } = new URL(route.request().url())
        if (origin !== 'https://preview.invalid') return route.abort()
        if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="pt-PT"></html>' })
        if (!pathname.startsWith('/assets/') || !pathname.endsWith('.mjs')) return route.abort()
        return route.fulfill({ contentType: 'text/javascript', body: await read(pathname) })
    })
    await page.goto('https://preview.invalid/')
    for (const pic of [site.preview, ...site.previews].filter(p => p.local?.pt)) {
        const letters = pic.pages?.includes('/learn/letters/')
        const words = JSON.parse(await read('lang/pt/' + (letters ? 'learn-cards' : 'every-around') + '.json'))
        const alt = words[pic.alt]
        if (!alt) throw Error('Missing Portuguese description for ' + pic.image)
        const [heading, line] = alt.split('. ')
        const example = letters && alt.match(/palavra (\S+) /u)?.[1]
        if (letters && (!example || !line)) throw Error('Check the example word and caption in the letters description')
        await page.setContent(`<!doctype html><html lang="pt-PT"><style>
        body{margin:0;background:#0a1f33;color:white;font-family:system-ui,sans-serif}
        .h-defs{position:absolute;width:0}.h-scene,aside{position:absolute;inset:0;width:100%;height:100%}
        aside{background:linear-gradient(90deg,#0a1f33fa,#0a1f33df 40%,transparent 90%)}
        main{position:absolute;inset:0 auto 0 64px;width:550px;display:grid;align-content:center;gap:26px}
        svg{display:block;width:308px;height:auto}.sg-logo__two{color:#56e6ca}
        h1,p{margin:0;text-wrap:balance}h1{font-size:60px;line-height:1.05;letter-spacing:-.035em}
        p{font-size:35px;line-height:1.24;color:#dbf6ff}
        canvas{position:absolute;border-radius:24px;box-shadow:0 24px 60px #03152699}
        #saturn{width:410px;right:60px;top:66px;transform:rotate(6deg)}
        #monarch{width:278px;right:246px;bottom:52px;transform:rotate(-9deg)}
        #letters{width:505px;right:52px;top:104px;transform:rotate(-5deg)}
        </style>${scene('<svg width="0"')}${scene('<svg class="h-scene"')}<aside></aside><main>${logo}<h1></h1></main></html>`)
        await page.evaluate(async ({ heading, line, example }) => {
            const { drawArt } = await import('/assets/secret/drawn/engine.mjs')
            const { default: saturn } = await import('/assets/secret/drawn/saturn.mjs')
            const main = document.querySelector('main')
            main.querySelector('h1').textContent = heading
            function art(id, drawing) {
                const c = document.createElement('canvas')
                c.id = id
                c.width = 1000
                c.height = 840
                drawArt(c, { drawing })
                document.body.append(c)
            }
            if (example) {
                const { wordDrawing } = await import('/assets/secret/drawn/words.mjs')
                const p = document.createElement('p')
                p.textContent = line + '.'
                main.append(p)
                art('letters', wordDrawing({ lines: [example.toUpperCase()], colours: saturn.moods[0] }))
            } else {
                art('saturn', saturn)
                art('monarch', (await import('/assets/secret/drawn/monarch.mjs')).default)
            }
            await document.fonts.ready
            for (const el of document.querySelectorAll('main > *, canvas')) {
                const r = el.getBoundingClientRect()
                if (r.left < 0 || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth || el.scrollWidth > el.clientWidth + 1) throw Error('Preview overflow')
            }
        }, { heading, line, example })
        await page.screenshot({ path: path.join(root, pic.local.pt), type: 'jpeg', quality: 84 })
    }
} finally {
    await browser.close()
}

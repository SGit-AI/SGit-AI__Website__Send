/* agents.mjs: the three test agents of /test-agents/ (issue 244). Their private keys are published on purpose, so that anybody
 * can try the whole way. They were made for this and are used for nothing else. They only open things, and cannot sign.
 *
 *   node tools/agents.mjs            draws the six pictures again, from website/data/agents.json
 *   node tools/agents.mjs --keys     makes three NEW key pairs first. Then change PUBLISHED in tools/check.py too: the gate
 *                                    accepts these three private keys, by fingerprint, and no other one anywhere
 *
 * Pictures that come out different have another SHA-256: put what this prints in PICTURES in tools/check.py.
 *
 * SEND_API=<a checkout of the API>, or ../SGit-AI__Website__Send__API. It needs Playwright, and Python with Pillow, which makes
 * the pictures small: a palette of 64 colours. */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { execSync, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..'), DATA = path.join(ROOT, 'website/data/agents.json')
const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const { keys } = await import(path.join(path.resolve(process.env.SEND_API ?? path.join(ROOT, '..', 'SGit-AI__Website__Send__API')), 'releases', pin.release, 'send/send-api.js'))
const data = JSON.parse(await readFile(DATA, 'utf8'))

if (process.argv.includes('--keys')) {
    for (const a of data.agents) {
        const { publicKey, privateKey } = await keys.makeKeyPair()
        Object.assign(a, { fingerprint: await keys.fingerprint(publicKey), compare: await keys.compareText(publicKey), publicKey: await keys.publicKeyText(publicKey), privateKey: await keys.privateKeyText(privateKey) })
    }
    await writeFile(DATA, JSON.stringify(data, null, 2) + '\n')
}

// The drawing code of the site runs in a browser, on a page of its own that holds nothing else.
const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')))
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }))
const page = await browser.newPage()
await page.route('**/*', async r => { const f = path.normalize(new URL(r.request().url()).pathname); return f === '/' ? r.fulfill({ contentType: 'text/html', body: '' }) : r.fulfill({ contentType: 'text/javascript', body: await readFile(path.join(ROOT, 'website/assets/secret', f)) }) })
await page.goto('http://drawing.example/')
for (const a of data.agents) for (const which of ['public', 'private']) {
    const url = await page.evaluate(async ([a, which]) => {
        const { drawPublic, drawPrivate } = await import('/papers.mjs'), { toBytes } = await import('/carry.mjs'), canvas = document.createElement('canvas')
        ;(which === 'public' ? drawPublic : drawPrivate)(canvas, { bytes: toBytes(a[which + 'Key']), name: a.name, print: a.fingerprint, test: true })
        return canvas.toDataURL('image/png')
    }, [a, which])
    const file = path.join(ROOT, 'website/static/test-agents', a.id, `${which}-key.png`), png = Buffer.from(url.split(',')[1], 'base64')
    await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, png)
    execFileSync('python3', ['-c', 'import sys; from PIL import Image; f = sys.argv[1]; Image.open(f).convert("RGB").quantize(64, dither=Image.Dither.NONE).save(f, optimize=True)', file])
    console.log(path.relative(ROOT, file), (await stat(file)).size, 'bytes', createHash('sha256').update(await readFile(file)).digest('hex'))
}
await browser.close()

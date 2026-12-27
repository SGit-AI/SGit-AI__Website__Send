// CODE: the folder with the code that the pages really load, /r/<id>/assets (tools/versions.py). www/assets holds the code of v0.2.13, frozen for old pages.
import { readFileSync } from 'node:fs'
import path from 'node:path'
const WWW = path.resolve(import.meta.dirname, '../www')
export const CODE = path.join(WWW, readFileSync(path.join(WWW, 'index.html'), 'utf8').match(/\/(r\/[0-9a-f]{10}\/assets)\//)[1])
/** The reader of a drawing stops after 4 seconds, and a busy machine is slower: the tests give it more, as they do for strip.mjs. */
export async function patientDrawings(context) {
    const engine = readFileSync(path.join(CODE, 'secret/drawn/engine.mjs'), 'utf8'); if (!engine.includes('milliseconds: 4000')) throw new Error('engine.mjs has another limit now: change code.mjs')
    await context.route('**/assets/secret/drawn/engine.mjs', r => r.fulfill({ contentType: 'text/javascript', body: engine.replace('milliseconds: 4000', 'milliseconds: 600000') }))
}
/** An empty page of the site, at /404.html, where a test imports modules by hand: with the map of the addresses, so that it gets the code of this build and not the frozen one. */
export const emptyPage = context => context.route('**/404.html', r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="en-GB"><title>An empty page</title><script type="importmap">${JSON.stringify({ imports: { '/assets/': `/${path.relative(WWW, CODE)}/` } })}</script>` }))
/** A browser of its own, for a test that reads the clipboard or pastes from it: all the windows of one browser share one clipboard, and tests that run at the same time copy too ("Send" does it by itself).
 *  Without it, one test found what another had copied (Issues__Send #534). It ends with the browser of the suite. visitor({ clipboard: true }) uses it. */
export async function apart(browser) {
    const type = browser.browserType(), own = await type.launch().catch(() => type.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' }))
    browser.once('disconnected', () => own.close()); return own
}

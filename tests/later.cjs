/* later.cjs: the date in node, and in each page that a test opens, some days later: node tests/run.mjs --later <days> (Issues__Send #535). On 29 December 2026 stored pictures ended, and a test that had the
 * year written into it would have been red from 1 January: both stopped every release on a morning when nobody had changed anything. With this the day is known before it comes.
 * Only the date moves. The browser keeps its own clock, because with a false one it never comes to rest, and page.clock of a test still has the last word. LATER is the number of days. */
const { sep } = require('node:path'), { createRequire } = require('node:module')
const move = by => {
    const Real = Date, now = () => Real.now() + by
    function Later(...a) { return new.target ? Reflect.construct(Real, a.length ? a : [now()], new.target === Later ? Real : new.target) : new Real(now()).toString() }
    Object.setPrototypeOf(Later, Real); Later.prototype = Real.prototype
    for (const [name, value] of Object.entries({ now, UTC: Real.UTC, parse: Real.parse, name: 'Date', length: 7 })) Object.defineProperty(Later, name, { value, writable: true, configurable: true, enumerable: false })          // not enumerable, as in a real Date: page.clock of Playwright copies what is
    if (globalThis.window) Object.defineProperty(performance, 'timeOrigin', { value: performance.timeOrigin + by, configurable: true })          // a page that adds up the two gets the same day
    Object.defineProperty(Real.prototype, 'constructor', { value: Later, writable: true, configurable: true, enumerable: false }); globalThis.Date = Later
}
const by = Number(process.env.LATER) * 86400000
if (by && !globalThis[Symbol.for('later')]) { globalThis[Symbol.for('later')] = true; move(by); if (/[\\/]test_\w+\.mjs$/.test(process.argv[1] ?? '')) pages() }

/** Every page of the Chromium that chromium.mjs finds. The same places as there: the project, then the whole machine. */
function pages() {
    let chromium; const here = createRequire(__filename), root = () => require('node:child_process').execSync('npm root -g').toString().trim()
    try { ({ chromium } = here('playwright')) } catch { try { ({ chromium } = here(root() + sep + 'playwright')) } catch { return } }          // without Playwright chromium.mjs says what is missing
    const first = `(${move})(${by})`, put = async c => { await c.addInitScript(first); return c }, launch = chromium.launch.bind(chromium), keep = chromium.launchPersistentContext.bind(chromium)
    chromium.launch = async (...a) => {
        const b = await launch(...a), make = b.newContext.bind(b); b.newContext = async (...o) => put(await make(...o))
        b.newPage = async o => { const c = await b.newContext(o), p = await c.newPage(); p.on('close', () => c.close().catch(() => {})); return p }; return b
    }
    chromium.launchPersistentContext = async (...a) => put(await keep(...a))
}

/* chromium.mjs: finds Playwright, and starts Chromium. One place for every test (Issues__Send #535). Playwright is here for the project or for the whole machine; Chromium is the one of
 * Playwright, or the one at CHROMIUM_PATH. ONLY_CHROMIUM=<a path> takes that one and no other: run.mjs --in, to test in two versions. When one of the two is missing it says SKIP and fails: stop.mjs. */
import { execSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import path from 'node:path'
import { same } from './same.mjs'
import { stop } from './stop.mjs'

Object.assign(process.env, same().env)          // before a browser starts: the letters and the zone of GitHub, also for a test that is started alone

export const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))
/** No browser of ours has a network: its proxy is a port of this machine where nobody listens, and only localhost goes past it. A route alone does not hold: what a page sends while it is closed or left (sendBeacon, fetch with keepalive) goes past every route.
 *  A test that starts a browser of its own gives it these too. */
export const NOWHERE = ['--proxy-server=http://127.0.0.1:9']
const begin = () => process.env.ONLY_CHROMIUM ? chromium.launch({ args: NOWHERE, executablePath: process.env.ONLY_CHROMIUM }).catch(e => stop(`ONLY_CHROMIUM does not start: ${String(e.message).split('\n')[0]}`)) : chromium.launch({ args: NOWHERE }).catch(() => chromium.launch({ args: NOWHERE, executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })).catch(() => stop('chromium is not available'))
/** reach: the hosts that a look at a live page may read from, as tools/examples/live.mjs does. Node asks them, by GET, and gives the answer to the page. A test names none. */
export const launch = async ({ reach = [] } = {}) => { const b = await begin(); keepHere(b, reach); if (process.env.TALKS && !/test_policy/.test(process.argv[1])) listen(b); return b }

/** No page of a test asks another machine for anything. What a page asks of a host that is not here is answered here, with nothing, also when the page is the live one: the server that our live pages send their notes and messages to is never asked,
 *  and a test does not end in another way because a machine cannot reach a site, or because that site says something else today (home:look asked conductor.agents.sovereignweb.site, 31 December 2026). A test that needs an answer sets its own route, and that one comes first.
 *  LATE=<milliseconds> (run.mjs --late): the code of each page of ours comes that much later, as on a slow machine. A test that looks too early is red then every time, and not now and then at GitHub. */
export const here = u => !/^(https?|wss?):$/.test(u.protocol) || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)
const LATE = Number(process.env.LATE) || 0, ANY = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
function keepHere(b, reach) {
    const was = b.newContext.bind(b)
    b.newContext = async (...a) => {
        const c = await was(...a); await c.route(u => !here(u), async r => {
            if (r.request().method() !== 'GET' || !reach.includes(new URL(r.request().url()).host)) return r.fulfill({ status: 204, headers: ANY })
            try { await r.fulfill({ response: await r.fetch({ maxRedirects: 0, maxRetries: 2 }) }) } catch { await r.abort().catch(() => {}) }          // the page may be gone by then
        })
        await c.addInitScript(() => { globalThis.sendNobody = true })          // a persona is made on the first page of every browser, also of one that a program drives (#1064). Our own checks want none, unless a test says so (first-persona.mjs TEST)
        if (LATE) {
            const since = new WeakMap()          // for each frame: its page, and when that asked for its first code. All of its code is held until one moment, and not file after file, which would add up to minutes
            await c.route(u => here(u) && /\.m?js$/.test(u.pathname), async r => {
                let f, at; try { f = r.request().frame(); at = f.url() } catch { return r.fallback() }          // a worker has no frame
                let s = since.get(f); if (!s || s.at !== at) since.set(f, s = { at, from: Date.now() })
                await new Promise(ok => setTimeout(ok, Math.max(0, s.from + LATE - Date.now()))); await r.fallback().catch(() => {})
            })
        }
        return c
    }
    b.newPage = async o => { const c = await b.newContext(o), p = await c.newPage(); p.on('close', () => c.close().catch(() => {})); return p }
}

/** TALKS=<a new file>: what each page asks another server for, while the tests run, one line each: the page, how, and the host, never more of an address. tools/talks.mjs reads it (Issues__Send #535). Not for test_policy: it asks every page for every host, on purpose. The server and the Google of the tests stand on this machine, and are told apart by their paths. */
function listen(b) {
    const was = b.newContext.bind(b), seen = new Set()
    b.newContext = async (...a) => {
        const c = await was(...a); c.on('request', r => {
            let at, to; try { at = new URL(r.frame().url()); to = new URL(r.url()) } catch { return }          // a worker and a page that is gone have no frame
            if (!/^http/.test(at.protocol) || !/^http/.test(to.protocol) || at.origin === to.origin || r.isNavigationRequest()) return
            const line = `${at.pathname}\t${r.method()}\t${to.host.replace(/^(127\.0\.0\.1|localhost):\d+$/, /^\/(drive|upload)\//.test(to.pathname) ? 'drive' : to.pathname === '/revoke' ? 'drive-sign-out' : 'server')}${/\/append\/write\//.test(to.pathname) ? to.pathname : ''}\t${r.resourceType()}\n`; if (!seen.has(line)) { seen.add(line); appendFileSync(process.env.TALKS, line) }
        }); return c
    }
    b.newPage = async o => { const c = await b.newContext(o), p = await c.newPage(); p.on('close', () => c.close().catch(() => {})); return p }
}

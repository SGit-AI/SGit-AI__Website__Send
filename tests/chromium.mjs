/* chromium.mjs: finds Playwright, and starts Chromium. One place for every test (Issues__Send #535). Playwright is here for the project or for the whole machine; Chromium is the one of
 * Playwright, or the one at CHROMIUM_PATH. ONLY_CHROMIUM=<a path> takes that one and no other: run.mjs --in, to test in two versions. When one of the two is missing it says SKIP and fails: stop.mjs. */
import { execSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import path from 'node:path'
import { stop } from './stop.mjs'

export const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))
const begin = () => process.env.ONLY_CHROMIUM ? chromium.launch({ executablePath: process.env.ONLY_CHROMIUM }).catch(e => stop(`ONLY_CHROMIUM does not start: ${String(e.message).split('\n')[0]}`)) : chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })).catch(() => stop('chromium is not available'))
export const launch = async () => { const b = await begin(); keepHere(b); if (process.env.TALKS && !/test_policy/.test(process.argv[1])) listen(b); return b }

/** The server that our live pages send their notes and messages to is never asked by a browser that a test or a look starts here, also when the page is the live one: it is answered on this machine, with nothing. A test that needs an answer of its own sets its own route, and that one comes first. */
function keepHere(b) {
    const was = b.newContext.bind(b)
    b.newContext = async (...a) => { const c = await was(...a); await c.route('https://dev.send.sgraph.ai/**', r => r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })); return c }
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

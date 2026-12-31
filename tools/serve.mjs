#!/usr/bin/env node
/* serve.mjs: www/ on this machine, for trying things out:  node tools/serve.mjs [port] [folder]
 *
 * The policy of the live pages allows no address on this machine, so that nothing on send.sgit.ai can talk to one. A page
 * that this machine serves needs that: a Send server here, a copy of the API here, or the tests' pretend Google. So it is
 * added on the way out, by forThisMachine, and never by the build. The tests use the same function. */
import http from 'node:http'
import path from 'node:path'
import { readFile } from 'node:fs/promises'

const HERE = 'http://127.0.0.1:* http://localhost:*'
/** For the tests: the pages are at http://localhost:<port>, and every server that a test pretends is at http://127.0.0.1. So a page of the tests can ask its servers, and not its own site, exactly as at send.sgit.ai. */
export const SERVERS = 'http://127.0.0.1:* http://localhost:8787'
export const TYPES = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.jpg': 'image/jpeg', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' }

/** The page with this machine allowed, where the page may talk to a server at all. Everything else in its policy stays.
 *  A copy of the API here can take the place of the pinned release, so the head does not ask for the release before that is known.
 *  The home page and its designs name each other's addresses, for the pop-up of the designs: those are here too. */
const framesHere = (html, here) => html.replace(/frame-src [^;"]*/, rule => rule.replaceAll('https://send.sgit.ai/', here === SERVERS ? 'http://localhost:*/' : 'http://127.0.0.1:*/'))      // the home page has the box that sends and the pop-up of the designs (Issues__Send #385)
export const forThisMachine = (html, here = HERE) => !html.includes('connect-src https:;') ? framesHere(html, here).replace('connect-src https://www.googleapis.com', `connect-src ${here} https://www.googleapis.com`)          // a page that talks to Google alone, /drive/: the pretend Google of the tests
    : framesHere(html, here).replace('connect-src https:;', `connect-src https: ${here};`)
    .replace(/script-src 'self' (https:\/\/api\.send\.sgit\.ai\/[^ ]+ )?/, found => `${found}${here} `)
    .replace(/<link rel="modulepreload" href="(https:|\/api\/)[^>]*>\n/g, '')
    .replace('data-connect="', `data-connect="${here} `)

/** The file for an address, as { type, body }, or null. asIs: a page as it is published, without this machine in its policy; in the tests the address of our own site is the one that it has there, or a page could not show another page of ours, which it can at send.sgit.ai. */
export async function page(www, url, asIs = false, here = HERE) {
    const file = path.join(www, decodeURIComponent(url.split('?')[0]).replace(/\/$/, '/index.html'))
    if (!file.startsWith(www + path.sep)) return null
    try { const body = await readFile(file), ext = path.extname(file); return { type: TYPES[ext] ?? 'application/octet-stream', body: ext !== '.html' ? body : !asIs ? forThisMachine(String(body), here) : here === SERVERS ? framesHere(String(body), here) : body } } catch { return null }
}

if (process.argv[1] === import.meta.filename) {
    const www = path.resolve(import.meta.dirname, '..', process.argv[3] ?? 'www'), port = Number(process.argv[2]) || 8000
    http.createServer(async (q, r) => { const p = await page(www, q.url); r.writeHead(p ? 200 : 404, { 'content-type': p?.type ?? 'text/plain', 'access-control-allow-origin': '*' }); r.end(p?.body ?? 'not found') })
        .listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`))
}

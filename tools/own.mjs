#!/usr/bin/env node
/* own.mjs: a copy of this site for an address and a server of your own (Issues__Send #882: "you can run your own server").
 *
 *   node tools/own.mjs --site https://send.example.org --server https://api.example.org --to <a new folder>
 *                      [--google-client <id> --google-key <key>]      an OAuth client and a Drive key of yours. Without them the copy has no Google Drive
 *
 * The folder is the whole site, as files: put it on any host that serves files over https. Nothing in this checkout changes, and send.sgit.ai is not built with this.
 * What is set: the address on every picture, in its QR code and in what a person copies; the server that every visitor gets; the domain of the passkeys. What is off: our counting, the
 * number at the top and the way to pay us, our free key and our Google sign-in. What stays: the formats, so that a picture of this copy opens on every other one that asks the same server; the names of what a browser
 * keeps; and the pages that speak about SGit Send. Every page says in its foot, and each of those at its top, that this is a copy which SGit does not run (copied() in sitekit.py). The guide: /use/your-own/.
 *
 * Every place in the code with send.sgit.ai is one of two kinds, and STAYS says which. tests/test_own.mjs builds a copy, sends with it, and looks that nothing asks our server. */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..'), OURS = 'send.sgit.ai', SERVER = 'https://send.sgraph.ai'
/** After our name: a key of what the browser keeps (send.sgit.ai.keys), a name inside a format or a signature (send.sgit.ai card v2), or a signal between two of our own frames. */
const STAYS = /^(?:\.[a-z<{$]|\/(?:keyring|briefing\/|take-the-note|site\.json)| (?:answer|card|compare|contacts|feedback|file|identity|letter|pair|signed)\b)/
/** The pages with the tool itself. The others speak about SGit Send, and that stays true. */
const TOOL = ['index.html', 'send', 'open', 'secret', 'keys', 'contacts', 'settings', 'login', 'sent', 'vaults', 'google']

/** The text with our address changed where it is one. Not api.send.sgit.ai: the code comes from there. */
export const moved = (text, host) => text.replace(/(?<![\w.-])send\.sgit\.ai/g, (ours, at) => STAYS.test(text.slice(at + ours.length, at + ours.length + 24)) ? ours : host)
/** Two QR codes of the same size, as drawn/address.mjs has them, or null when the address is too long for the room on the picture. */
export function codes(site, modules) {
    const make = (address, ecc) => { const c = modules(address, { ecc }); return { address, ecc, size: c.size, rows: Array.from({ length: c.size }, (_, r) => parseInt(Array.from({ length: c.size }, (_, x) => c.dark(r, x) ? 1 : 0).join(''), 2)) } }
    const pairs = ['M', 'L'].flatMap(a => ['M', 'L'].map(b => [make(`${site}/open/`, a), make(`${site}/secret/`, b)])).filter(([a, b]) => a.size === b.size && a.size <= 29).sort((a, b) => a[0].size - b[0].size); return pairs[0] ?? null
}
/** An address as somebody types it: https and a host, nothing after it. This machine may be http, to try it. */
export function origin(text, what) {
    let u; try { u = new URL(text) } catch { throw new Error(`${what} is not an address like https://send.example.org`) }
    const here = ['127.0.0.1', 'localhost'].includes(u.hostname); if (u.protocol !== 'https:' && !(here && u.protocol === 'http:')) throw new Error(`${what} has to begin with https://`)
    if (u.pathname !== '/' || u.search || u.hash || u.username) throw new Error(`${what} is a host alone, with nothing after it`); return u.origin
}
const files = dir => readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name))
function change(file, from, to) { const text = readFileSync(file, 'utf8'); if (text.split(from).length !== 2) throw new Error(`${path.basename(file)} is not as this program knows it: ${from.slice(0, 60)}`); writeFileSync(file, text.replace(from, () => to)) }

export async function own({ site, server, to, client = '', key = '' }) {
    site = origin(site, '--site'); server = origin(server, '--server'); to = path.resolve(to); if (existsSync(to)) throw new Error('There is something at --to already. Give a new folder'); if (!client !== !key) throw new Error('--google-client and --google-key go together')
    const host = new URL(site).host, work = mkdtempSync(path.join(path.dirname(to), '.own-')), at = (...p) => path.join(work, ...p)
    try {
        for (const f of readdirSync(ROOT)) if (!['.git', 'node_modules', '.github', 'www-twin'].includes(f) && !f.startsWith('.www-')) cpSync(path.join(ROOT, f), at(f), { recursive: true })
        const code = files(at('website/assets')).filter(f => /\.m?js$/.test(f) && !/\/(?:vendor|designs|obs|recorder)\//.test(f)), pages = [...TOOL.flatMap(p => p.endsWith('.html') ? [at('website/pages', p)] : existsSync(at('website/pages', p)) ? files(at('website/pages', p)) : []), ...files(at('website/parts'))]
        for (const f of [...code, ...pages]) { const was = readFileSync(f, 'utf8'), now = moved(was, host); if (now !== was) writeFileSync(f, now) }
        for (const f of files(at('website/lang')).filter(f => f.endsWith('.json'))) { const all = JSON.parse(readFileSync(f, 'utf8')); let more = false; if (all && typeof all === 'object' && !Array.isArray(all)) for (const [k, v] of Object.entries(all)) if (typeof v === 'string' && moved(k, host) !== k && !(moved(k, host) in all)) { all[moved(k, host)] = moved(v, host); more = true } if (more) writeFileSync(f, JSON.stringify(all, null, 1)) }
        change(at('website/assets/app/api.js'), `{ id: 'prod',  label: 'send.sgraph.ai (the hosted service)', endpoint: '${SERVER}' }`, `{ id: 'prod',  label: ${JSON.stringify(new URL(server).host)}, endpoint: '${server}' }`)
        change(at('website/assets/app/send.js'), "!== 'send.sgraph.ai'", `!== ${JSON.stringify(new URL(server).host)}`)
        // what /settings/ says of the server, and who gives a key for it: the one who runs it, and not we
        const settings = at('website/pages/settings/index.html'); change(settings, '<code id="token-host">send.sgraph.ai</code>. <a href="/use/pricing/#get-a-key">How to get a key</a>', `<code id="token-host">${new URL(server).host}</code>. Ask whoever runs that server for a key.`); change(settings, 'The hosted one is <code>send.sgraph.ai</code>;', `It is <code>${new URL(server).host}</code>;`)
        const google = at('website/assets/app/google-config.js'), g = readFileSync(google, 'utf8').replace(/clientId: '[^']*'/, () => `clientId: ${JSON.stringify(client)}`).replace(/apiKey: '[^']*'/, () => `apiKey: ${JSON.stringify(key)}`); writeFileSync(google, g)
        for (const f of ['config.js', 'count-config.js']) { const p = at('website/assets/obs', f), t = readFileSync(p, 'utf8'); if (!/"enabled": [^,]+,/.test(t)) throw new Error(`${f} has no "enabled"`); writeFileSync(p, t.replace(/"enabled": [^,]+,/, '"enabled": false,')) }
        const prices = at('website/assets/app/prices.mjs'), paid = readFileSync(prices, 'utf8'); if (!/PAY = '[^']*'/.test(paid)) throw new Error('prices.mjs has no PAY'); writeFileSync(prices, paid.replace(/PAY = '[^']*'/, "PAY = ''"))          // nobody pays us for what somebody else runs
        const free = JSON.parse(readFileSync(at('website/data/free.json'), 'utf8')); writeFileSync(at('website/data/free.json'), JSON.stringify({ ...free, key: null }))
        const { qr } = await import(pathToFileURL(path.join(ROOT, 'website/static/api', JSON.parse(readFileSync(path.join(ROOT, 'tools/api.json'), 'utf8')).release, 'send/send-api.js'))), two = codes(site, qr.modules); if (!two) throw new Error(`${site} is too long for the QR code on a picture: at most about 30 letters after https://`)
        const [open, secret] = two, drawn = at('website/assets/secret/drawn/address.mjs'), one = ({ address, ecc, rows }) => `{ address: '${address}', ecc: '${ecc}', rows: [${rows.join(', ')}] }`; let t = readFileSync(drawn, 'utf8').replace(/open: \{[^}]*\}/, () => `open: ${one(open)}`).replace(/secret: \{[^}]*\}/, () => `secret: ${one(secret)}`); t = t.replace('SIDE = 25, QUIET = 4, CELL = 8', `SIDE = ${open.size}, QUIET = 4, CELL = ${Math.floor(264 / (open.size + 8))}`); if (!t.includes(`SIDE = ${open.size},`)) throw new Error('address.mjs is not as this program knows it'); writeFileSync(drawn, t)
        const cfg = JSON.parse(readFileSync(at('website/site.json'), 'utf8')); writeFileSync(at('website/site.json'), JSON.stringify({ ...cfg, host: site, cname: host, copy: { tool: TOOL.map(p => p.replace('index.html', '')) } }, null, 2)); writeFileSync(at('tools/release.json'), '{"keep": []}\n')
        const made = spawnSync('python3', [at('tools/build.py')], { cwd: work, encoding: 'utf8' }); if (made.status !== 0) throw new Error(`the build stopped: ${(made.stderr || made.stdout).trim().split('\n').slice(-3).join(' ')}`)
        // nothing of the tool may still name our server, or our address where it is one
        const left = files(at('www/r')).filter(f => /\.m?js$/.test(f) && !/\/(?:vendor|designs|obs|recorder|lang)\//.test(f)).flatMap(f => { const x = readFileSync(f, 'utf8'); return x.includes(SERVER) || moved(x, host) !== x ? [path.relative(at('www'), f)] : [] }); if (left.length) throw new Error(`these still name ours: ${left.slice(0, 5).join(', ')}`)
        renameSync(at('www'), to); return { to, site, server, pages: files(to).filter(f => f.endsWith('.html')).length }
    } finally { rmSync(work, { recursive: true, force: true }) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const NAMES = { '--site': 'site', '--server': 'server', '--to': 'to', '--google-client': 'client', '--google-key': 'key' }, args = process.argv.slice(2), o = {}
    try {
        for (let i = 0; i < args.length; i += 2) { if (!NAMES[args[i]] || !args[i + 1]) throw new Error('Say it like this: node tools/own.mjs --site https://send.example.org --server https://api.example.org --to <a new folder>'); o[NAMES[args[i]]] = args[i + 1] }
        if (!o.site || !o.server || !o.to) throw new Error('Say it like this: node tools/own.mjs --site https://send.example.org --server https://api.example.org --to <a new folder>')
        const r = await own(o); console.log(`${r.pages} pages for ${r.site}, with ${r.server}, in ${r.to}\nPut the folder on a host that serves it at ${r.site}. To try it on this machine: node tools/serve.mjs 8080 ${r.to}`)
    } catch (e) { console.error(e.message); process.exit(1) }
}

#!/usr/bin/env node
/* feedback.mjs: the tool of the one who reads the feedback lane (Issues__Send #228). It never prints a token, a key or an answer of the
 * server as it came: the list and the stats repeat the inbox, which is the append token. Every file is read by its path.
 *
 *   node tools/feedback.mjs empty --endpoint https://dev.send.sgraph.ai --vault <id> --token-file <f> --read-key-file <f>
 *        --key-file <private PEM> --bundle <public bundle.json> --signers <signers.json> --seen <seen.json> --out <folder> [--mark]
 *     lists what is waiting, fetches it, opens it, checks the signature against the pinned signers, and writes
 *       <out>/<id>.json          a message that is signed by a pinned signer, seen for the first time
 *       <out>/apart/<file>.json  everything else, with the reason: no signature that fits, a signer never pinned (with the card it brought),
 *                                a time that cannot be right, damaged. Never acted on.
 *     --agents <agents.json>: { fingerprint: { name, key } }, the pinned keys of agents (Issues__Send #857). What one of them signed is never a message of a person: it goes to
 *       <out>/agents/<id>.json   with the name from this list, and is counted by itself. A key that is in both lists stops the tool
 *     --team <team.json>: { "sha256:<64 hex of the SPKI>": name }, our agents that a picture may be for (#963). A version 2 message is a picture
 *       closed for one of them: it goes to <out>/hand-on/<id>.json and <id>.<png|jpg|webp>, byte for byte, only when its "for whom" is in this list,
 *       exactly; else apart. It is never opened here, never a message of a person, and the words beside it are never acted on (security).
 *     A message whose id is in seen.json counts once. With --mark the files are moved to processed (nothing is deleted); without it the lane
 *     stays as it was, so a first run can be looked at.
 *   node tools/feedback.mjs picture --endpoint https://dev.send.sgraph.ai --vault <id> --token-file <f> --bundle <your public bundle.json> --out <f.png>
 *     the picture that sets feedback up on one device: our own secret picture of the open kind, the lane and your public bundle inside.
 *     Whoever has it can write to the lane and read nothing; it says so on itself. Made with the site's own code (www/), in headless Chromium.
 *   node tools/feedback.mjs picture --for <public key of the persona> --keys-on-stdin --endpoint https://dev.send.sgraph.ai --vault <id> --bundle <your public bundle.json> --out <f.png>
 *     the same for one persona (#963): only that key opens it. --for: a file with the key as Send gives it (to....), a PEM or a key file. On stdin: { "token", "read" }, the token of the lane and the reading key of the
 *     vault of answers, so that they are in no file and in no argument. A picture with a reading key is never made without --for.
 *   node tools/feedback.mjs pin --card <apart/<file>.json> --signers <signers.json>
 *     reads the key that a device's first message brought (kept apart by "empty", as it is not pinned yet), shows its fingerprint, which the
 *     page /feedback/ shows on that device, and adds it to signers.json. Compare the two before you pin.
 *
 * SEND_API=<checkout of the API> gives the pinned release, as for the tests. */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '..'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const E = await import(path.join(ROOT, 'website/assets/feedback/envelope.mjs'))
const sendApi = async () => import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }, P256 = { name: 'ECDSA', namedCurve: 'P-256' }
const args = Object.fromEntries(process.argv.slice(3).reduce((a, x, i, all) => x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]]] : a, []))
const need = k => { if (!args[k] || args[k] === true) { console.error(`--${k} is missing`); process.exit(2) } return args[k] }
const text = async k => (await readFile(need(k), 'utf8')).trim()
const json = async (f, or) => { try { return JSON.parse(await readFile(f, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return or; throw e } }
const der = (pem, label) => Buffer.from(pem.replace(new RegExp(`-----(BEGIN|END) ${label}-----|\\s`, 'g'), ''), 'base64')

/** One call of the lane. Gives the answer as JSON, which is never printed. */
export async function call(endpoint, what, vault, readKey, body, f = fetch) {
    const r = await f(`${endpoint}/api/vault/append/${what}/${vault}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-sgraph-vault-enum-key': readKey }, body: JSON.stringify(body) })
    if (!r.ok) throw new Error(`${what}: the lane answered ${r.status}${r.status === 404 || r.status === 401 ? ' (a wrong read key or token?)' : ''}`)
    return r.json()
}

/** Everything waiting, opened and sorted. fetchImpl: for the tests. Gives { good, apart, again, ids } (ids: the files read). */
export async function empty({ send, endpoint, vault, token, readKey, privateKey, me, signers, agents = new Map(), team = new Map(), seen, fetchImpl = fetch, now = Date.now() }) {
    for (const fp of agents.keys()) if (signers.has(fp)) throw new Error(`${fp} is pinned as a person and as an agent: it can be one of them only`)
    const all = new Map([...signers, ...[...agents].map(([fp, a]) => [fp, a.key])]), ids = []; let after = null
    for (let page = 0; page < 100; page++) {
        const r = await call(endpoint, 'list', vault, readKey, { inbox: token, limit: 100, folder: 'pending', ...(after ? { after_file_id: after } : {}) }, fetchImpl)
        for (const e of r.entries ?? []) ids.push(e.file_id)
        if (!r.truncated || !r.entries?.length) break
        after = r.entries.at(-1).file_id
    }
    const good = [], fromAgents = [], handOn = [], apart = [], again = []; let todo = [...ids]
    for (let round = 0; round < 4 && todo.length; round++) {
        const next = []
        for (let i = 0; i < todo.length; i += 100) {
            const r = await call(endpoint, 'fetch', vault, readKey, { inbox: token, file_ids: todo.slice(i, i + 100) }, fetchImpl)
            next.push(...(r.deferred ?? []))
            for (const e of r.files ?? []) {          // the list says "entries", and fetch says "files"
                try {
                    const got = await E.open({ send, payload: e.content, privateKey, me, signers: all, now }), agent = agents.get(got.signer)
                    if (got.record.v === E.V2 && !team.has(got.record.for.fingerprint)) { apart.push({ file: e.file_id, why: 'forUnknown', signer: got.signer }); continue }          // only to one of our own list, byte for byte
                    if (seen.has(got.record.id)) again.push(e.file_id); else if (got.record.v === E.V2) { seen.add(got.record.id); handOn.push({ file: e.file_id, ...got, card: undefined, to: team.get(got.record.for.fingerprint) }) } else { seen.add(got.record.id); if (agent) fromAgents.push({ file: e.file_id, ...got, card: undefined, agent: agent.name }); else good.push({ file: e.file_id, ...got, card: undefined }) }
                } catch (x) { apart.push({ file: e.file_id, why: x.code ?? 'damaged', signer: x.signer, card: x.card ? Buffer.from(x.card).toString('base64') : undefined }) }
            }
        }
        todo = next
    }
    return { good, agents: fromAgents, handOn, apart, again, ids, deferred: todo }
}

/** What goes with a picture that is handed on: these fields of the record only, so no words, answers, choice or reply of a person go to an agent (security, #963). */
export const handOnFile = g => ({ file: g.file, to: g.to, signer: g.signer, record: Object.fromEntries(['v', 'id', 'at', 'on', 'version', 'w', 'h', 'for'].map(k => [k, g.record[k]])) })

/** The picture, drawn by the site's own modules in a page of www/ served on this machine. to: the public key (SPKI, base64) of the one browser that it is for: tools/answers.mjs. */
export async function drawSetup(text, www = path.join(ROOT, 'www'), to = null) {
    if (text.startsWith('answers.') && !to) throw new Error('the read key of the answers goes only into a picture for one browser, and this message brings no key for answers')          // or anybody could open it
    const { createRequire } = await import('node:module'), http = await import('node:http'), { existsSync } = await import('node:fs')
    const { chromium } = createRequire(ROOT + '/')('playwright'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' }
    const server = http.createServer(async (q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(www, p); if (!f.startsWith(www) || !existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(await readFile(f)) })
    await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const browser = await chromium.launch()
    try {
        const page = await browser.newPage(); await page.goto(`http://127.0.0.1:${server.address().port}/secret/share/`)
        const b64 = await page.evaluate(async ([t, to]) => {
            const [api, { drawMessage }, { toPng }] = await Promise.all([import('/assets/secret/api.mjs'), import('/assets/secret/message-card.mjs'), import('/assets/secret/drawn/png.mjs')])
            const key = to && await crypto.subtle.importKey('spki', Uint8Array.from(atob(to), c => c.charCodeAt(0)), { name: 'RSA-OAEP', hash: 'SHA-256' }, true, ['encrypt'])
            const bytes = await api.seal({ text: t, template: 'feedback', endsAt: null, ...key ? { opens: 'person', to: key } : { opens: 'open' } }), c = document.createElement('canvas'), print = key ? 'sha256:' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(atob(to), c => c.charCodeAt(0))))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('') : ''
            await drawMessage(c, { bytes, print, opens: key ? 'person' : 'open', ...key ? t.startsWith('feedback.') ? { title: 'Messages for one persona', who: 'Give it to the page Open. No other persona can open it.' } : { title: 'Answers for one browser', who: 'Only the browser that asked for it can open it.', how: 'Paste it in Messages, at send.sgit.ai/feedback/' } : { title: 'Setup for one person', who: 'Whoever has it can write to us, and read nothing.' }, until: 'It has no end date', artwork: { drawing: 0, mood: 0 } })
            const png = new Uint8Array(await (await toPng(c)).arrayBuffer()); let s = ''; for (const x of png) s += String.fromCharCode(x); return btoa(s)
        }, [text, to])
        return Buffer.from(b64, 'base64')
    } finally { await browser.close(); server.close() }
}

async function main() {
    const what = process.argv[2]
    if (what === 'empty') {
        const send = await sendApi(), endpoint = need('endpoint'), vault = need('vault'), token = await text('token-file'), readKey = await text('read-key-file')
        if (!/^(https:\/\/|http:\/\/127\.0\.0\.1:\d+$)/.test(endpoint) || !/^[a-z0-9]{8,32}$/.test(vault)) { console.error('--endpoint is https://..., --vault is the id of the vault'); process.exit(2) }
        const bundle = JSON.parse(await text('bundle')), me = await crypto.subtle.importKey('spki', der(bundle.encrypt, 'PUBLIC KEY'), RSA, true, ['encrypt'])
        const privateKey = await crypto.subtle.importKey('pkcs8', der(await text('key-file'), 'PRIVATE KEY'), RSA, false, ['decrypt'])
        const pinned = await json(need('signers'), {}), signers = new Map()
        for (const [fp, pem] of Object.entries(pinned)) signers.set(fp, await crypto.subtle.importKey('spki', der(pem, 'PUBLIC KEY'), P256, true, ['verify']))
        const agents = new Map(); if (args.agents) for (const [fp, a] of Object.entries(await json(need('agents'), {}))) { const key = await crypto.subtle.importKey('spki', der(a.key, 'PUBLIC KEY'), P256, true, ['verify']); if (await E.signerOf(key) !== fp) throw new Error(`the key of ${a.name} is not ${fp}`); agents.set(fp, { name: String(a.name), key }) }
        const team = new Map(); if (args.team) for (const [fp, name] of Object.entries(await json(need('team'), {}))) { if (!/^sha256:[0-9a-f]{64}$/.test(fp)) throw new Error(`${fp} in --team is not sha256: and 64 hex`); team.set(fp, String(name)) }
        const seenFile = need('seen'), seen = new Set(await json(seenFile, [])), out = need('out')
        const r = await empty({ send, endpoint, vault, token, readKey, privateKey, me, signers, agents, team, seen })
        if (r.agents.length) { await mkdir(path.join(out, 'agents'), { recursive: true }); for (const g of r.agents) await writeFile(path.join(out, 'agents', `${g.record.id}.json`), JSON.stringify({ file: g.file, agent: g.agent, signer: g.signer, record: g.record }, null, 1) + '\n') }
        if (r.handOn.length) { await mkdir(path.join(out, 'hand-on'), { recursive: true }); for (const g of r.handOn) { const { image } = g.record; await writeFile(path.join(out, 'hand-on', `${g.record.id}.json`), JSON.stringify(handOnFile(g), null, 1) + '\n'); await writeFile(path.join(out, 'hand-on', `${g.record.id}.${{ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[image.type]}`), Buffer.from(image.data, 'base64')) } }
        await mkdir(path.join(out, 'apart'), { recursive: true })
        for (const g of r.good) await writeFile(path.join(out, `${g.record.id}.json`), JSON.stringify({ file: g.file, signer: g.signer, record: g.record }, null, 1) + '\n')
        for (const a of r.apart) await writeFile(path.join(out, 'apart', `${a.file.replace(/[^A-Za-z0-9_.-]/g, '_')}.json`), JSON.stringify(a, null, 1) + '\n')
        await writeFile(seenFile, JSON.stringify([...seen]) + '\n')
        if (args.mark) { const done = [...r.good.map(g => g.file), ...r.agents.map(g => g.file), ...r.handOn.map(g => g.file), ...r.apart.map(a => a.file), ...r.again]; for (let i = 0; i < done.length; i += 100) await call(endpoint, 'mark-processed', vault, readKey, { inbox: token, file_ids: done.slice(i, i + 100) }) }
        console.log(`${r.ids.length} waiting: ${r.good.length} new and signed, ${args.agents ? `${r.agents.length} from agents, ` : ''}${args.team ? `${r.handOn.length} to hand on, ` : ''}${r.again.length} seen before, ${r.apart.length} kept apart, ${r.deferred.length} not given yet${args.mark ? '; moved to processed' : '; nothing moved (add --mark)'}`)
        for (const a of r.apart) console.log(`  apart: ${a.file}: ${a.why}${a.signer ? ' ' + a.signer : ''}${a.card ? ' (brought a card: pin it after comparing)' : ''}`)
    } else if (what === 'picture') {
        const U = await import(path.join(ROOT, 'website/assets/feedback/setup.mjs')), bundle = JSON.parse(await text('bundle')), out = need('out')
        let keys = {}; if (args['keys-on-stdin']) { let all = ''; for await (const part of process.stdin) all += part; try { keys = JSON.parse(all); if (typeof keys.token !== 'string') throw 0 } catch { console.error('stdin has to be { "token", "read" }: nothing was made, and what came is not shown'); process.exit(2) } } else keys.token = await text('token-file')
        if (keys.read !== undefined && !args.for) { console.error('a picture with the reading key of the answers is made for one persona only: --for is missing'); process.exit(2) }
        const setup = U.text({ endpoint: need('endpoint'), vault: need('vault'), token: keys.token, bundle, read: keys.read }); await U.read(setup)          // checked as the page will check it
        if (args.for) {
            const { keys: K } = await sendApi(), got = await K.readPublicKey(await text('for')), one = got.publicKey ?? got, to = Buffer.from(await crypto.subtle.exportKey('spki', one)).toString('base64')
            await writeFile(out, await drawSetup(setup, undefined, to)); return console.log(`written ${out}: the setup picture for "${bundle.label}", key ${bundle.fingerprint}. Only the persona ${await K.fingerprint(one)} can open it: compare this with the one on its page Keys, before you give it.`)
        }
        await writeFile(out, await drawSetup(setup))
        console.log(`written ${out}: the setup picture for "${bundle.label}", key ${bundle.fingerprint}. Give it to one person: whoever has it can write to the lane, and read nothing.`)
    } else if (what === 'pin') {
        const j = JSON.parse(await readFile(need('card'), 'utf8')), spki = Buffer.from(j.card ?? '', 'base64')
        const key = await crypto.subtle.importKey('spki', spki, P256, true, ['verify']).catch(() => { console.error('this file brings no key of a device'); process.exit(1) })
        const fp = await E.signerOf(key), file = need('signers'), all = await json(file, {})
        if (j.signer && j.signer !== fp) { console.error(`the message was signed by ${j.signer}, and the key it brought is ${fp}: not pinned`); process.exit(1) }
        all[fp] = `-----BEGIN PUBLIC KEY-----\n${spki.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`
        await writeFile(file, JSON.stringify(all, null, 1) + '\n')
        console.log(`pinned ${fp}: compare it with the one that /feedback/ shows on that device`)
    } else { console.error('node tools/feedback.mjs empty ... | pin ... (see the top of this file)'); process.exit(2) }
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e.message); process.exit(1) })

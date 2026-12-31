#!/usr/bin/env node
/* answers.mjs: the tool of the agent who answers in Messages (Issues__Send #654). It never prints a key. What it writes goes into a folder that is a clone of the vault with the
 * answers; sgit commits and pushes it. The format is website/assets/feedback/answers.mjs.
 *
 *   node tools/answers.mjs gift --message <a message that tools/feedback.mjs wrote> --read-key-file <64 hex:vault> --bundle <your public bundle.json> --out <f.png>
 *        the picture that gives the read key to the one browser that wrote this message. No other browser can open it
 *   node tools/answers.mjs answer --message <the same> --key-file <your private signing key, PEM> --body <body.json> --vault <folder>
 *        body: { re: [ids], state, text, tasks?, ask?: { text, choices }, next?, pictures?: [{ file, alt }],
 *                asks?: [{ id?, text, choices, own }], up to 12 questions with one button, brief?: { file, number, title }, the picture of a debrief, up to 3 MB, which has to open; who made it is told by its signature and our list of signers alone }. State: read, working, needs, done or no.
 *        --from 1000: in a vault with no answer yet, the number that they stand above, so that no number comes twice for a browser that knew another vault
 *        --sent <folder>: keeps what was asked there, by its number, so that "said" can read the answer. asks and brief need a page that knows them: check the version of the message first
 *   node tools/answers.mjs said --message <a message with a reply> --sent <folder>
 *        what the person chose and wrote, with the words of the questions. What was not asked, or is about another debrief, stops the tool. Seen is not agreed, and a note is a question */
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
const ROOT = path.resolve(import.meta.dirname, '..'), A = await import(path.join(ROOT, 'website/assets/feedback/answers.mjs'))
const args = Object.fromEntries(process.argv.slice(3).reduce((a, x, i, all) => x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a, [])), need = k => { if (!args[k]) throw new Error(`--${k} is missing`); return args[k] }
const text = async k => (await readFile(need(k), 'utf8')).trim(), hex = () => randomBytes(16).toString('hex'), KINDS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }

/** One answer, written into the folder. message: { signer, record }, as the lane gave it. whose: for the tests, in place of our list of signers. Gives its number. */
export async function answer({ send, message, privateKey, body: { pictures = [], ask, asks, brief, ...body }, vault, sent, whose, from = 0, now = Date.now() }) {
    const at = f => path.join(vault, f); for (const f of [A.FOLDER, A.PICTURES]) await mkdir(at(f), { recursive: true })
    const n = Math.max(from, ...(await readdir(at(A.FOLDER))).map(f => Number(/^(\d{8})\.txt$/.exec(f)?.[1] ?? 0))) + 1, entries = [], files = []; let items
    for (const p of pictures) { const name = hex(), { entry, data } = await A.sealPicture(new Uint8Array(await readFile(p.file)), KINDS[path.extname(p.file).slice(1).toLowerCase()], name, p.alt ?? ''); entries.push(entry); files.push([`${A.PICTURES}/${name}.bin`, data]) }
    if (brief) { const { file, ...d } = brief, name = hex(), bytes = new Uint8Array(await readFile(file)), its = await inside(bytes, whose); if (!its.signer) throw new Error('this debrief is signed with a key that is not in our list (website/assets/briefing/signers.mjs)'); if (d.by !== undefined && d.by !== its.signer) throw new Error(`this debrief is signed by ${its.signer}, and not by ${d.by}`)
        const sealed = await A.sealBrief(bytes, name, { ...d, by: its.signer }); brief = sealed.entry; items = its.items; files.push([`${A.PICTURES}/${name}.bin`, sealed.data]) }
    if (asks) asks = asks.map((q, i) => ({ id: `q${i + 1}`, choices: [], own: false, ...q }))
    if (asks && items && (asks.length + items.filter(i => i.choices).length > A.MOST.asks || asks.some(q => items.some(i => i.id === q.id)))) throw new Error('too many questions, or an id that the debrief has too')
    const whole = { v: A.V, n, at: now, to: message.signer, ...body, ...(entries.length ? { pictures: entries } : {}), ...(ask ? { ask: { id: hex(), ...ask } } : {}), ...(asks ? { asks } : {}), ...(brief ? { brief } : {}) }, payload = await A.seal({ send, privateKey, to: await A.publicFrom(message.record.answers), body: whole })
    for (const [f, data] of files) await writeFile(at(f), data)
    await writeFile(at(`${A.FOLDER}/${String(n).padStart(8, '0')}.txt`), payload + '\n')
    if (sent) { await mkdir(sent, { recursive: true }); await writeFile(path.join(sent, `${n}.json`), JSON.stringify({ n, to: whole.to, text: whole.text, ...(asks ? { asks } : {}), ...(brief ? { brief: { by: brief.by, number: brief.number, title: brief.title, sum: brief.sum }, items } : {}) }, null, 1) + '\n', { mode: 0o600 }) }          // no key in it
    return n
}
/** A debrief, opened as the page opens it (website/assets/briefing/): who signed it, by our own list, and what can be answered in it: [{ id, text, choices? }], with the ids and the order of view.mjs. */
export async function inside(bytes, whose) {
    const at = f => import(path.join(ROOT, 'website/assets/briefing', f)), [{ read }, { signerOf }, { idOf }] = await Promise.all(['read.mjs', 'signers.mjs', 'reply.mjs'].map(at)), { key, files } = await read(bytes), D = files.has('debrief.json') ? JSON.parse(new TextDecoder().decode(files.get('debrief.json'))) : {}
    const str = (x, most) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '').slice(0, most).trim(), list = (k, most = 40) => (Array.isArray(D[k]) ? D[k] : []).filter(y => y && typeof y === 'object' && !Array.isArray(y)).slice(0, most), of = (k, word) => list(k).map((x, i) => ({ id: `${k}/${i}`, text: str(x[word], 160) }))
    return { signer: (whose ?? signerOf)(key) ?? null, items: [...list('needs', 12).map((x, i) => ({ id: idOf(x.id, `needs/${i}`), text: str(x.title, 160), own: true, choices: (Array.isArray(x.options) ? x.options : []).slice(0, 5).map(o => str(o, 60)).filter(Boolean) })), ...of('blockers', 'what'), ...of('work', 'name'), ...of('next', 'what'), ...of('since_last', 'what'), ...(Array.isArray(D.know) ? D.know : []).slice(0, 20).map(k => str(k, 160)).filter(Boolean).map((text, i) => ({ id: `know/${i}`, text }))] }
}
/** A reply in words. It has to fit what was asked, of the same person: sent is the file that answer() kept. */
export function said({ signer, record: { reply } }, sent) {
    const no = why => { throw new Error(`this reply does not fit what was asked: ${why}`) }, r = A.cleanReply(reply)
    if (r.n !== sent.n) no('its number'); if (signer !== sent.to) no('another person was asked'); if (r.sum !== sent.brief?.sum) no('another debrief')
    const picks = r.picks.map(p => { const q = [...sent.asks ?? [], ...(sent.items ?? []).filter(i => i.choices)].find(q => q.id === p.id) ?? no(p.id); if (p.pick !== undefined && p.pick >= q.choices.length) no(p.id); if (p.text !== undefined && !q.own) no(p.id); return { question: q.text, ...(p.pick === undefined ? {} : { choice: q.choices[p.pick] }), ...(p.text ? { words: p.text } : {}) } })
    return { n: r.n, ...(sent.brief ? { debrief: `${sent.brief.number} of ${sent.brief.by}` } : {}), ...(r.seen ? { seen: true } : {}), picks, notes: r.notes.map(x => ({ on: sent.items?.find(i => i.id === x.on)?.text ?? no(x.on), asks: x.asks.map(a => ['Give me the link', 'Tell me more'][a]), ...(x.text ? { words: x.text } : {}) })) }
}
export async function gift({ message, read, by }) { const { drawSetup } = await import('./feedback.mjs'), t = A.gift({ read, by }); A.readGift(t, by, read.split(':')[1]); return drawSetup(t, undefined, message.record.answers) }

if (import.meta.url === `file://${process.argv[1]}`) {
    try {
        const what = process.argv[2], message = JSON.parse(await text('message')); if (what !== 'said' && !message.record?.answers) throw new Error('this message brings no key for answers: that browser needs the newer Messages')
        if (what === 'gift') { const out = need('out'); await writeFile(out, await gift({ message, read: await text('read-key-file'), by: JSON.parse(await text('bundle')).fingerprint })); console.log(`written ${out}: for the browser ${message.signer} alone`) }
        else if (what === 'answer') {
            const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')), send = await import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
            const pem = await text('key-file'), privateKey = await crypto.subtle.importKey('pkcs8', Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ''), 'base64'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
            console.log(`answer ${await answer({ send, message, privateKey, body: JSON.parse(await text('body')), vault: need('vault'), sent: args.sent, from: Number(args.from ?? 0) })} is written: commit and push the vault`)
        } else if (what === 'said') {
            const n = A.cleanReply(message.record?.reply).n; console.log(JSON.stringify(said(message, JSON.parse(await readFile(path.join(need('sent'), `${n}.json`), 'utf8'))), null, 1))
        } else throw new Error('node tools/answers.mjs gift ... | answer ... | said ... (see the top of this file)')
    } catch (e) { console.error(e.message); process.exit(1) }
}

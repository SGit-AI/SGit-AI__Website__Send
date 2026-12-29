#!/usr/bin/env node
/* answers.mjs: the tool of the agent who answers in Messages (Issues__Send #654). It never prints a key. What it writes goes into a folder that is a clone of the vault with the
 * answers; sgit commits and pushes it. The format is website/assets/feedback/answers.mjs.
 *
 *   node tools/answers.mjs gift --message <a message that tools/feedback.mjs wrote> --read-key-file <64 hex:vault> --bundle <your public bundle.json> --out <f.png>
 *        the picture that gives the read key to the one browser that wrote this message. No other browser can open it
 *   node tools/answers.mjs answer --message <the same> --key-file <your private signing key, PEM> --body <body.json> --vault <folder>
 *        body: { re: [ids], state, text, tasks?, ask?: { text, choices }, next?, pictures?: [{ file, alt }],
 *                asks?: [{ id?, text, choices, own }], up to 12 questions with one button, brief?: { file, by, number, title }, the picture of a debrief, up to 3 MB }. State: read, working, needs, done or no.
 *        --sent <folder>: keeps what was asked there, by its number, so that "said" can read the answer. asks and brief need a page that knows them: check the version of the message first
 *   node tools/answers.mjs said --message <a message with a reply> --sent <folder>
 *        what the person chose and wrote, with the words of the questions. What was not asked, or is about another debrief, stops the tool. Seen is not agreed, and a note is a question */
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
const ROOT = path.resolve(import.meta.dirname, '..'), A = await import(path.join(ROOT, 'website/assets/feedback/answers.mjs'))
const args = Object.fromEntries(process.argv.slice(3).reduce((a, x, i, all) => x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a, [])), need = k => { if (!args[k]) throw new Error(`--${k} is missing`); return args[k] }
const text = async k => (await readFile(need(k), 'utf8')).trim(), hex = () => randomBytes(16).toString('hex'), KINDS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }

/** One answer, written into the folder. message: { signer, record }, as the lane gave it. Gives its number. */
export async function answer({ send, message, privateKey, body: { pictures = [], ask, asks, brief, ...body }, vault, sent, now = Date.now() }) {
    const at = f => path.join(vault, f); for (const f of [A.FOLDER, A.PICTURES]) await mkdir(at(f), { recursive: true })
    const n = Math.max(0, ...(await readdir(at(A.FOLDER))).map(f => Number(/^(\d{8})\.txt$/.exec(f)?.[1] ?? 0))) + 1, entries = [], files = []
    for (const p of pictures) { const name = hex(), { entry, data } = await A.sealPicture(new Uint8Array(await readFile(p.file)), KINDS[path.extname(p.file).slice(1).toLowerCase()], name, p.alt ?? ''); entries.push(entry); files.push([`${A.PICTURES}/${name}.bin`, data]) }
    if (brief) { const { file, ...d } = brief, name = hex(), sealed = await A.sealBrief(new Uint8Array(await readFile(file)), name, d); brief = sealed.entry; files.push([`${A.PICTURES}/${name}.bin`, sealed.data]) }
    if (asks) asks = asks.map((q, i) => ({ id: `q${i + 1}`, choices: [], own: false, ...q }))
    const whole = { v: A.V, n, at: now, to: message.signer, ...body, ...(entries.length ? { pictures: entries } : {}), ...(ask ? { ask: { id: hex(), ...ask } } : {}), ...(asks ? { asks } : {}), ...(brief ? { brief } : {}) }, payload = await A.seal({ send, privateKey, to: await A.publicFrom(message.record.answers), body: whole })
    for (const [f, data] of files) await writeFile(at(f), data)
    await writeFile(at(`${A.FOLDER}/${String(n).padStart(8, '0')}.txt`), payload + '\n')
    if (sent) { await mkdir(sent, { recursive: true }); await writeFile(path.join(sent, `${n}.json`), JSON.stringify({ n, to: whole.to, text: whole.text, ...(asks ? { asks } : {}), ...(brief ? { brief: { by: brief.by, number: brief.number, title: brief.title, sum: brief.sum } } : {}) }, null, 1) + '\n', { mode: 0o600 }) }          // no key in it
    return n
}
/** A reply in words. It has to fit what was asked, of the same person: sent is the file that answer() kept. */
export function said({ signer, record: { reply } }, sent) {
    const no = why => { throw new Error(`this reply does not fit what was asked: ${why}`) }, r = A.cleanReply(reply)
    if (r.n !== sent.n) no('its number'); if (signer !== sent.to) no('another person was asked'); if (r.sum !== sent.brief?.sum) no('another debrief')
    const picks = r.picks.map(p => { const q = sent.asks?.find(q => q.id === p.id) ?? no(p.id); if (p.pick !== undefined && p.pick >= q.choices.length) no(p.id); if (p.text !== undefined && !q.own) no(p.id); return { question: q.text, ...(p.pick === undefined ? {} : { choice: q.choices[p.pick] }), ...(p.text ? { words: p.text } : {}) } })
    return { n: r.n, ...(sent.brief ? { debrief: `${sent.brief.number} of ${sent.brief.by}` } : {}), ...(r.seen ? { seen: true } : {}), picks, notes: r.notes.map(x => ({ on: x.on, asks: x.asks.map(a => ['Give me the link', 'Tell me more'][a]), ...(x.text ? { words: x.text } : {}) })) }
}
export async function gift({ message, read, by }) { const { drawSetup } = await import('./feedback.mjs'), t = A.gift({ read, by }); A.readGift(t, by); return drawSetup(t, undefined, message.record.answers) }

if (import.meta.url === `file://${process.argv[1]}`) {
    try {
        const what = process.argv[2], message = JSON.parse(await text('message')); if (what !== 'said' && !message.record?.answers) throw new Error('this message brings no key for answers: that browser needs the newer Messages')
        if (what === 'gift') { const out = need('out'); await writeFile(out, await gift({ message, read: await text('read-key-file'), by: JSON.parse(await text('bundle')).fingerprint })); console.log(`written ${out}: for the browser ${message.signer} alone`) }
        else if (what === 'answer') {
            const pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8')), send = await import(path.join(process.env.SEND_API ? path.resolve(process.env.SEND_API) : path.join(ROOT, '..', 'SGit-AI__Website__Send__API'), 'releases', pin.release, 'send/send-api.js'))
            const pem = await text('key-file'), privateKey = await crypto.subtle.importKey('pkcs8', Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ''), 'base64'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
            console.log(`answer ${await answer({ send, message, privateKey, body: JSON.parse(await text('body')), vault: need('vault'), sent: args.sent })} is written: commit and push the vault`)
        } else if (what === 'said') {
            const n = A.cleanReply(message.record?.reply).n; console.log(JSON.stringify(said(message, JSON.parse(await readFile(path.join(need('sent'), `${n}.json`), 'utf8'))), null, 1))
        } else throw new Error('node tools/answers.mjs gift ... | answer ... | said ... (see the top of this file)')
    } catch (e) { console.error(e.message); process.exit(1) }
}

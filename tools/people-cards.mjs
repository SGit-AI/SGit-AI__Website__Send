/* people-cards.mjs: the key cards of our agents in website/data/people.json (Issues__Send #963). A page counts a signature as that of one of our agents only when it is of a card in this list, so the list is checked.
 *
 *   node tools/people-cards.mjs --check [file]         each card is whole, signed by its own key, with the two keys that the entry says, under its name, and not retired. The gate runs it
 *   node tools/people-cards.mjs --take <id> CARD.png   puts the card of a picture into the entry of an agent, when its keys are those. Then run --check, and people.py for the published file */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { readCard } from '../website/assets/secret/key-card.mjs'

const DATA = path.join(import.meta.dirname, '..', 'website/data/people.json'), [what, one, two] = process.argv.slice(2), hex = b => Buffer.from(b).toString('hex'), read = async text => readCard(new Uint8Array(Buffer.from(text, 'base64url')))
/** What is wrong with the cards, one line each. */
export async function problems(data) {
    const out = [], seen = new Map(), retired = data.retired ?? []; if (!Array.isArray(retired) || retired.some(x => !/^[0-9a-f]{32}$/.test(x))) return ['retired is not a list of the ids of cards']
    for (const p of data.people) if (p.card) {
        let c; try { c = await read(p.card) } catch (e) { out.push(`${p.id}: ${e.message}`); continue }
        if (c.fingerprint !== p.fingerprint) out.push(`${p.id}: its card holds the key ${c.fingerprint}, and the entry ${p.fingerprint}`)
        if (c.signingFingerprint !== p.signing) out.push(`${p.id}: its card is signed by ${c.signingFingerprint}, and the entry says ${p.signing}`)
        if (c.name !== p.name) out.push(`${p.id}: the name on its card is another one`); if (c.mailbox) out.push(`${p.id}: its card holds a mailbox`)
        const id = hex(c.id); if (retired.includes(id)) out.push(`${p.id}: its card is retired`); if (seen.has(id)) out.push(`${p.id}: the same card as ${seen.get(id)}`); seen.set(id, p.id)
    }
    return out
}
if (process.argv[1] === import.meta.filename) {
    const file = what === '--check' && one ? one : DATA, data = JSON.parse(readFileSync(file, 'utf8'))
    if (what === '--take') {
        const { main } = await import('../website/static/test-agents/send.mjs'), engine = await import('../website/assets/secret/drawn/engine.mjs'), paper = await import('../website/static/test-agents/paper.mjs'), kc = await import('../website/assets/secret/key-card.mjs'), { answer } = await main(['what', two]), p = data.people.find(x => x.id === one)
        if (answer.is !== 'card' || !p) { console.error('Say the id of an entry, and the picture of its key card.'); process.exit(1) }
        const found = engine.readCards(paper.smaller(paper.readPng(readFileSync(two)), 2000), { milliseconds: 60000 }).found.map(kc.fromStrip).find(x => x?.kind === 'card'), c = await kc.readCard(found.bytes)
        p.card = Buffer.from(found.bytes).toString('base64url'); p.signing = c.signingFingerprint
    }
    const wrong = await problems(data); if (what === '--take' && !wrong.length) writeFileSync(DATA, JSON.stringify(data, null, 2) + '\n')
    console.log(wrong.join('\n') || `the cards of our agents: ${data.people.filter(p => p.card).length}, each whole, signed, and with the keys of its entry`); process.exitCode = wrong.length ? 1 : 0
}

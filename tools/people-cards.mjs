/* people-cards.mjs: the key cards of our agents in website/data/people.json (Issues__Send #963). A page counts a signature as that of one of our agents only when it is of a card in this list, so the list is checked.
 *
 *   node tools/people-cards.mjs --check [file]         each card is whole, signed by its own key, with the two keys that the entry says, under its name, and not retired. The gate runs it, with no network
 *   node tools/people-cards.mjs --published [file]     the same, and both keys of each card, whole, are the ones in the key file that the agent published itself, outside this list (cl-1.security.semgrep, round 365).
 *                                                      It reads that file as it is now, so it also sees when a key ended. With the network. Run it before a card goes in, and before a release
 *   node tools/people-cards.mjs --take <id> CARD.png   puts the card of a picture into the entry of an agent, when its keys are those of the entry and of the file that the agent published. Then run people.py for the published file */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { readCard } from '../website/assets/secret/key-card.mjs'

const DATA = path.join(import.meta.dirname, '..', 'website/data/people.json'), [what, one, two] = process.argv.slice(2), hex = b => Buffer.from(b).toString('hex'), read = async text => readCard(new Uint8Array(Buffer.from(text, 'base64url')))
/** The repositories where an agent of ours keeps its own key file, on dev. Not any repository that an entry names: somebody else may write there (security, #963). tools/people.py has the same four. */
export const HOMES = ['SovereignWebsite/Site__Agent__Conductor', 'SovereignWebsite/Site__Agent__Dev', 'SovereignWebsite/Site__Agent__Outreach', 'SovereignWebsite/Site__Platform__Semgrep']
/** The whole SHA-256 of a public key. 16 letters of it are for people to read, and too few to decide by. */
export const whole = async spki => `sha256:${hex(await crypto.subtle.digest('SHA-256', spki))}`
/** What is wrong with the cards, one line each. */
export async function problems(data) {
    const out = [], seen = new Map(), retired = data.retired ?? []; if (!Array.isArray(retired) || retired.some(x => !/^[0-9a-f]{32}$/.test(x))) return ['retired is not a list of the ids of cards']
    for (const p of data.people) if (p.card) {
        let c; try { c = await read(p.card) } catch (e) { out.push(`${p.id}: ${e.message}`); continue }
        const signs = await whole(c.signSpki)
        if (c.fingerprint !== p.fingerprint) out.push(`${p.id}: its card holds the key ${c.fingerprint}, and the entry ${p.fingerprint}`)
        if (signs !== p.signing) out.push(`${p.id}: its card is signed by ${signs}, and the entry says ${p.signing}`)
        if (p.published?.path !== `site/keys/${String(p.agent).split('@')[0]}.json`) out.push(`${p.id}: its key file is not the one of ${p.agent} in site/keys/`)          // and not any file of a repository of ours, that somebody else could write
        if (!HOMES.includes(p.published?.repository) || p.published.branch !== 'dev') out.push(`${p.id}: its key file is in ${p.published?.repository}@${p.published?.branch}, and that is no home of the keys of our agents (HOMES in tools/people-cards.mjs)`)
        if (c.name !== p.name) out.push(`${p.id}: the name on its card is another one`); if (c.mailbox) out.push(`${p.id}: its card holds a mailbox`)
        const id = hex(c.id); if (retired.includes(id)) out.push(`${p.id}: its card is retired`); if (seen.has(id)) out.push(`${p.id}: the same card as ${seen.get(id)}`); seen.set(id, p.id)
    }
    return out
}
/** The key file of an agent, as it stands now on its branch. */
const onGitHub = async ({ repository, branch, path: file }) => { const r = await fetch(`https://raw.githubusercontent.com/${repository}/${branch}/${file.split('/').map(encodeURIComponent).join('/')}`, { redirect: 'error', signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`its key file is not there (${r.status})`); return r.text() }
/** Are both keys of each card, byte for byte, the ones that the agent published itself? get: gives the text of a key file. */
export async function unpublished(data, get = onGitHub) {
    const out = [], der = pem => Buffer.from(String(pem).split('-----')[2] ?? '', 'base64')
    for (const p of data.people) if (p.card) try {
        const c = await read(p.card), file = JSON.parse(await get(p.published))
        if (file.agent !== p.agent) out.push(`${p.id}: the key file is for ${file.agent}, and the entry for ${p.agent}`); if (file.status !== 'active') out.push(`${p.id}: its key is ${file.status}. Take the card out, and put its id into retired`)
        for (const [key, name, mine] of [['encrypt', 'the key that opens', c.encSpki], ['sign', 'the key that signs', c.signSpki]]) if (!der(file.bundle?.[key]).equals(Buffer.from(mine))) out.push(`${p.id}: ${name} in its card is not the one that it published`)
    } catch (e) { out.push(`${p.id}: ${e.message}`) }
    return out
}
if (process.argv[1] === import.meta.filename) {
    const file = ['--check', '--published'].includes(what) && one ? one : DATA, data = JSON.parse(readFileSync(file, 'utf8')); let mine = data
    if (what === '--take') {
        const { main } = await import('../website/static/test-agents/send.mjs'), engine = await import('../website/assets/secret/drawn/engine.mjs'), paper = await import('../website/static/test-agents/paper.mjs'), kc = await import('../website/assets/secret/key-card.mjs'), { answer } = await main(['what', two]), p = data.people.find(x => x.id === one)
        if (answer.is !== 'card' || !p) { console.error('Say the id of an entry, and the picture of its key card.'); process.exit(1) }
        const found = engine.readCards(paper.smaller(paper.readPng(readFileSync(two)), 2000), { milliseconds: 60000 }).found.map(kc.fromStrip).find(x => x?.kind === 'card'), c = await kc.readCard(found.bytes)
        p.card = Buffer.from(found.bytes).toString('base64url'); p.signing = await whole(c.signSpki); mine = { people: [p] }
    }
    const wrong = await problems(data); if (['--take', '--published'].includes(what) && !wrong.length) wrong.push(...await unpublished(mine))
    if (what === '--take' && !wrong.length) writeFileSync(DATA, JSON.stringify(data, null, 2) + '\n')
    console.log(wrong.join('\n') || `the cards of our agents: ${data.people.filter(p => p.card).length}, each whole, signed, and with the keys of its entry${what === '--check' ? '' : ', which the agent published itself'}`); process.exitCode = wrong.length ? 1 : 0
}

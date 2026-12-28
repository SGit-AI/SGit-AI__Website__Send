/* drawings.mjs: writes the plan of every drawing (website/assets/secret/drawn/) into the two programs for agents, agent.mjs and agent.py, which stand alone (issue 336).
 * The drawing of an access key is not in them: they open messages, and say where such a key goes.
 *   node tools/drawings.mjs           after a new drawing, or a new size
 *   node tools/drawings.mjs --check   fails when a program has another plan than the site. The gate runs this */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..'), at = f => path.join(ROOT, 'website', f)
const { ALL, ACCESS_DRAWING } = await import(at('assets/secret/drawn/index.mjs')), { SIZES } = await import(at('assets/secret/drawn/engine.mjs')), { mirror } = await import(at('assets/secret/drawn/marks.mjs'))
/** Shorter, and the same numbers: an edge between two parts is written once, and a point as its step from the one before. */
const step = e => e.map((v, i) => i > 1 ? v - e[i - 2] : v), same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const short = patches => { const parts = []; for (const [a, b] of patches) { if (parts.length && same(parts.at(-1).at(-1), a)) parts.at(-1).push(b); else parts.push([a, b]) } return parts.map(p => p.map(step)) }
const plans = ALL.filter(d => d !== ACCESS_DRAWING).map(({ patches }) => { const half = patches.slice(0, patches.length / 2); return same(mirror(half), patches.slice(half.length)) ? [short(half), 1] : [short(patches), 0] })
/** The same as a text, for agent.py, which is in a prompt that has to stay short: a drawing ends with /, a part with ; and an edge with a comma. A star: the other side is the same. */
const text = plans.map(([parts, both]) => (both ? '*' : '') + parts.map(p => p.map(e => e.join(' ').replaceAll(' -', '-')).join()).join(';')).join('/')
for (const f of ['agent.mjs', 'agent.py']) {
    const file = at('static/test-agents/' + f), old = await readFile(file, 'utf8'), now = old.replace(/^((?:const )?PLANS = ).*$/m, (_, a) => a + (f === 'agent.py' ? `'${text}'` : JSON.stringify(plans))).replace(/^((?:const )?SIZES = ).*$/m, (_, a) => a + JSON.stringify(SIZES))
    if (now === old) continue
    if (process.argv.includes('--check')) { console.error(`${f} does not have the plans of the drawings: run node tools/drawings.mjs`); process.exitCode = 1 } else { await writeFile(file, now); console.log('written: ' + f) }
}

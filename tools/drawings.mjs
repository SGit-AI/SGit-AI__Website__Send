/* drawings.mjs: writes the plan of every drawing (website/assets/secret/drawn/) into the two programs for agents, agent.mjs and agent.py, which stand alone (issue 336).
 * The drawing of an access key is not in them: they open messages, and say where such a key goes.
 *   node tools/drawings.mjs           after a new drawing, or a new size
 *   node tools/drawings.mjs --check   fails when a program has another plan than the site. The gate runs this */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..'), at = f => path.join(ROOT, 'website', f)
const { ALL, ACCESS_DRAWING } = await import(at('assets/secret/drawn/index.mjs')), { SIZES } = await import(at('assets/secret/drawn/engine.mjs')), { mirror } = await import(at('assets/secret/drawn/marks.mjs'))
const plans = ALL.filter(d => d !== ACCESS_DRAWING).map(({ patches }) => { const half = patches.slice(0, patches.length / 2); return JSON.stringify(mirror(half)) === JSON.stringify(patches.slice(half.length)) ? [half, 1] : [patches, 0] })
for (const f of ['agent.mjs', 'agent.py']) {
    const file = at('static/test-agents/' + f), old = await readFile(file, 'utf8'), now = old.replace(/^((?:const )?PLANS = ).*$/m, (_, a) => a + JSON.stringify(plans)).replace(/^((?:const )?SIZES = ).*$/m, (_, a) => a + JSON.stringify(SIZES))
    if (now === old) continue
    if (process.argv.includes('--check')) { console.error(`${f} does not have the plans of the drawings: run node tools/drawings.mjs`); process.exitCode = 1 } else { await writeFile(file, now); console.log('written: ' + f) }
}

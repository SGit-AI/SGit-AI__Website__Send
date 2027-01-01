/* same.mjs: a run on one's own machine ends as it does at GitHub (Issues__Send #535). On 24 to 31 December 2026 five versions were red there and green here, because GitHub draws with DejaVu Sans, which is
 * wide, and most of our machines with Inter, which is narrow. Two of us had a list of fonts for themselves, and nobody else knew it. chromium.mjs and run.mjs take this, so each test has it, also one that is started alone.
 *   fonts     only the files below: what stood on 178 of our pages at GitHub was drawn with DejaVu, Liberation and our own fonts (measured there, #534). GitHub itself is left as it is: it is what we compare with, and ci.yml looks at its fonts
 *   the time  UTC, and the language of the machine C.UTF-8. A page has the zone that its test gives it. Another day: run.mjs --later
 *   network   chromium.mjs answers by itself what a page asks of any other machine
 * SAME=no leaves this machine as it is: to see the pages with other letters. */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const four = (name, plain, slanted) => [plain, 'Bold', slanted, `Bold${slanted}`].map(k => `${name}${k && `-${k}`}.ttf`)
export const FONTS = [...['Sans', 'Serif'].flatMap(n => [`DejaVu${n}.ttf`, `DejaVu${n}-Bold.ttf`]), ...four('DejaVuSansMono', '', 'Oblique'), ...['Sans', 'Serif', 'Mono'].flatMap(n => four(`Liberation${n}`, 'Regular', 'Italic'))]
/** The rules of Ubuntu that choose a font, by name, and none that a machine added for itself: here one prefers Inter. */
const RULES = ['10-hinting-slight', '10-yes-antialias', '11-lcdfilter-default', '30-metric-aliases', '45-latin', '49-sansserif', '57-dejavu-sans', '57-dejavu-sans-mono', '57-dejavu-serif', '60-latin', '90-synthetic']
const xml = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])

/** { env, says }: what a test gets on top of its own environment, and one line for the person who runs it. fonts: the files of this machine, for the test of this file. */
export function same(was = process.env, { fonts = installed } = {}) {
    if (was.SAME === 'no') return { env: {}, says: 'SAME=no: the letters and the time of this machine, and GitHub has others' }
    const env = { TZ: 'UTC', LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' }
    if (was.GITHUB_ACTIONS || was.SAME_FONTS) return { env, says: '' }          // SAME_FONTS: run.mjs has done it for its parts
    const here = fonts(was); if (!here) return { env, says: 'This machine has no fontconfig, so its letters are not those of GitHub: a width can end in another way there' }
    const missing = FONTS.filter(f => !here.has(f)); if (missing.length) return { env, says: `The letters are not those of GitHub, so a width can end in another way there. Missing: ${missing.join(', ')}. On Ubuntu: apt-get install fonts-dejavu-core fonts-liberation` }
    return { env: { ...env, FONTCONFIG_FILE: folder(here), SAME_FONTS: 'yes' }, says: 'Letters, zone and language as at GitHub' }
}
/** Map of file name to path: every font of this machine, whatever list of its own somebody has set. */
function installed(was) {
    const env = { ...was }; delete env.FONTCONFIG_FILE; delete env.FONTCONFIG_PATH
    const r = spawnSync('fc-list', [':', 'file'], { encoding: 'utf8', env }); if (r.status !== 0) return null
    return new Map(r.stdout.split('\n').map(l => l.replace(/:\s*$/, '')).filter(Boolean).map(f => [path.basename(f), f]))
}
/** One folder for this user and these files, made once and put in place in one step, because several parts begin at the same moment. */
function folder(here) {
    const at = path.join(tmpdir(), `send-fonts-2-${process.getuid?.() ?? ''}`), list = path.join(at, 'fonts.conf'); if (existsSync(list) && FONTS.every(f => existsSync(path.join(at, 'files', f)))) return list
    const made = mkdtempSync(path.join(tmpdir(), 'send-fonts-')); mkdirSync(path.join(made, 'files')); for (const f of FONTS) symlinkSync(here.get(f), path.join(made, 'files', f))
    writeFileSync(path.join(made, 'fonts.conf'), `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n<dir>${xml(path.join(at, 'files'))}</dir>\n${RULES.map(r => `<include ignore_missing="yes">/etc/fonts/conf.d/${r}.conf</include>`).join('\n')}\n<cachedir>${xml(path.join(at, 'cache'))}</cachedir>\n</fontconfig>\n`)
    try { renameSync(made, at) } catch { if (!existsSync(list)) { rmSync(at, { recursive: true, force: true }); renameSync(made, at) } else rmSync(made, { recursive: true, force: true }) }
    return list
}

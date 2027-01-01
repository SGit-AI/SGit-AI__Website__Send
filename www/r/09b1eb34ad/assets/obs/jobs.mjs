/* obs/jobs.mjs, with its comments: website/assets/obs/jobs.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { APART, WAIT, alone, apart } from '../app/files-count.js'
const said = new Set(); let job = null
export function heard(detail) {
    const [j, s] = Array.isArray(detail) ? detail : []; if (typeof j === 'string') job = j
    const name = `${job}.${s}`; if (name.startsWith('file.') || !Object.hasOwn(APART, name) || said.has(name) || !alone()) return false
    said.add(name); setTimeout(() => apart(name), WAIT.least + Math.random() * WAIT.spread); return true
}

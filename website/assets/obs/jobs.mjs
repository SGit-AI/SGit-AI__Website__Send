/* jobs.mjs (Issues__Send #1108): the steps of a job that we count, as "a password was typed" or "a sending failed". The page says each step once, in one place: the event send-job with the job and the step,
 * both from the catalogue of cl-1.send.billing (../../data/usage-units.json). Two parts of ours may hear it and never meet: ../usage/log.mjs writes the list of this person in this browser, with prices, and nothing
 * of it leaves; this one counts for everybody. It hears no price and no total, and nothing that was typed or chosen.
 * Each step goes once while a page is open, with no value, on its own through apart() (no visitor, no visit, a number at random), after a wait at random of its own (cl-1.security.semgrep, 31 December 2026).
 * The counts of files (file.…) are said by app/files-count.js alone, and never by this event. nav.js loads this at the first step, and only where the counting is on. A name that is not in APART goes nowhere, and /about/privacy/ says each one that is (tools/counted.py). */
import { APART, WAIT, alone, apart } from '../app/files-count.js'
const said = new Set(); let job = null
/** What the page said: [job, step]. A sending that failed or stopped comes with no job, and belongs to the one before. */
export function heard(detail) {
    const [j, s] = Array.isArray(detail) ? detail : []; if (typeof j === 'string') job = j
    const name = `${job}.${s}`; if (name.startsWith('file.') || !Object.hasOwn(APART, name) || said.has(name) || !alone()) return false
    said.add(name); setTimeout(() => apart(name), WAIT.least + Math.random() * WAIT.spread); return true
}

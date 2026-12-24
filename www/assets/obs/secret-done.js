/* secret-done.js: /secret/done/. /secret/ counts nothing and can send nothing. When somebody finishes there and presses
 * the last button, it leaves one word in this tab's sessionStorage: "made" or "opened". This page reads it, deletes it at
 * once, and counts that step once. A reload, a bookmark or a visit from anywhere else finds no word and counts no step.
 * Nothing about the secret, its kind or its length is in the word, and nothing is in the address. */
import { count } from './count.js'

const KEY = 'send.secret.done'
let word = null
try { word = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY) } catch { }
const step = word === 'made' ? 'secret.made' : word === 'opened' ? 'secret.opened' : null
for (const el of document.querySelectorAll('[data-done]')) el.hidden = el.dataset.done !== (word === 'made' || word === 'opened' ? word : 'none')
if (step) count(step)

/* obs/secret-done.js, with its comments: website/assets/obs/secret-done.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { count } from './count.js'

const KEY = 'send.secret.done'
let word = null
try { word = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY) } catch { }
const step = word === 'made' ? 'secret.made' : word === 'opened' ? 'secret.opened' : null
for (const el of document.querySelectorAll('[data-done]')) el.hidden = el.dataset.done !== (word === 'made' || word === 'opened' ? word : 'none')
if (step) count(step)

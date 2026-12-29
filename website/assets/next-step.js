/* next-step.js: the one next step on a page that many people reach from a search: /learn/problems/, /use/pricing/, the short answers and what a letter proves. A press is counted as next.pressed, as on /open/ (open.js, #606): only that it was pressed. */
import { count } from './obs/count.js'
for (const a of document.querySelectorAll('[data-next]')) a.addEventListener('click', () => count('next.pressed'))

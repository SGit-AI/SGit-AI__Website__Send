/* next-step.js, with its comments: website/assets/next-step.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { count } from './obs/count.js'
for (const a of document.querySelectorAll('[data-next]')) a.addEventListener('click', () => count('next.pressed'))

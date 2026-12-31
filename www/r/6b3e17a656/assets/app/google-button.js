/* app/google-button.js, with its comments: website/assets/app/google-button.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h } from './ui.js'

export const WORDS = ['Sign in with Google', 'Sign up with Google', 'Continue with Google']
let styles = null
<<<<<<<< HEAD:www/r/6b3e17a656/assets/app/google-button.js
const styled = () => { styles ??= document.head.appendChild(h('link', { rel: 'stylesheet', href: '/r/6b3e17a656/assets/google-button.css' })) }
========
const styled = () => { styles ??= document.head.appendChild(h('link', { rel: 'stylesheet', href: '/r/1ac65c6b9e/assets/google-button.css' })) }
>>>>>>>> origin/send-design-275b:www/r/1ac65c6b9e/assets/app/google-button.js
export function googleButton(words, onclick, { href, ...more } = {}) {
    if (!WORDS.includes(words)) throw new TypeError(`Google allows only: ${WORDS.join(', ')}`)
    styled(); const face = [h('img', { src: '/assets/google/g.png', alt: '', width: '22', height: '22' }), h('span', {}, words)]
    return href ? h('a', { class: 'g-btn', href, ...more }, face) : h('button', { type: 'button', class: 'g-btn', onclick, ...more }, face)
}
export function driveLogo() { styled(); return h('img', { class: 'g-drive', src: '/assets/google/drive.png', alt: '', width: '28', height: '28' }) }

/* google-button.js: Google's own button and the logo of Google Drive, for every page that works with Google (Issues__Send #865). Owner: cl-1.send.drive. No code and no picture is loaded from Google.
 *   googleButton('Continue with Google', onclick, more)   a button; with more.href a link. The words are one of WORDS: Google allows these three, and their translations
 *   driveLogo()                                           only where a file or a persona is kept in Google Drive, or a button puts it there */
import { h } from './ui.js'

export const WORDS = ['Sign in with Google', 'Sign up with Google', 'Continue with Google']
let styles = null
const styled = () => { styles ??= document.head.appendChild(h('link', { rel: 'stylesheet', href: '/assets/google-button.css' })) }
export function googleButton(words, onclick, { href, ...more } = {}) {
    if (!WORDS.includes(words)) throw new TypeError(`Google allows only: ${WORDS.join(', ')}`)
    styled(); const face = [h('img', { src: '/assets/google/g.png', alt: '', width: '22', height: '22' }), h('span', {}, words)]
    return href ? h('a', { class: 'g-btn', href, ...more }, face) : h('button', { type: 'button', class: 'g-btn', onclick, ...more }, face)
}
export function driveLogo() { styled(); return h('img', { class: 'g-drive', src: '/assets/google/drive.png', alt: '', width: '28', height: '28' }) }

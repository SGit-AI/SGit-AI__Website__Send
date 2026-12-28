/* app/drive-menu.js, with its comments: website/assets/app/drive-menu.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, sure } from './ui.js'
import { styled } from './send-look.js'

export async function driveMenu({ google, as, to, other, leave, said }) {
    async function remove() {
        if (!sure('End the permission at Google? Send, and our other sites that use the same sign-in, lose it on every device. Google may take a short while. Your files stay in your Drive, but none of these sites can reach them until you sign in again and agree.')) return
        const ended = await google.removeSend()
        said(ended ? 'Google has ended the permission. It may take a short while on every device.' : 'Disconnected here. Google did not confirm that the permission ended: you can remove it in the settings of your Google account.', ended ? 'ok' : 'error')
    }
    const canvas = h('canvas', { width: '96', height: '96', 'aria-hidden': 'true' }), name = h('b', { id: 'signed-name' }), mail = h('span', { id: 'signed-mail', translate: 'no' }), till = h('p', { class: 'muted', id: 'signed-until' }), x = canvas.getContext('2d')
    const press = (words, does, id, look = 'secondary') => button(words, async () => { as.open = false; await does() }, look, { id })
    as.querySelector('.sign-menu').replaceChildren(h('div', { class: 'who-is' }, canvas, h('span', {}, name, mail)),
        till, h('p', {}, 'Your files go here. Send uses only the files that it made.'),
        h('a', { class: 'btn secondary', id: 'drive-files', href: '/sent/' }, 'See what you sent'), press('Use another account', other, 'other-account'), press('Disconnect', leave, 'signed-out'),
        h('p', { class: 'muted' }, 'In this browser, for this identity. No file is removed, and your other devices stay signed in.'),
        press('End the permission at Google', remove, 'remove-send', 'danger'), h('p', { class: 'muted' }, 'Send, and our other sites that use the same sign-in, lose it on every device. Google may take a short while. Your files stay in your Drive.'))
    let shown = null, round = 0
    await styled()          // its look is in ../send-file.css
    return async () => {
        const ends = google.until(); till.textContent = ends ? `Signed in on this browser until ${ends.toLocaleTimeString('en-GB', { timeStyle: 'short' })}, or until you disconnect.` : ''
        const mine = ++round, who = await google.whoAmI().catch(() => null); if (mine !== round || who && who === shown) return
        shown = who; name.textContent = who?.name || 'Signed in with Google'; mail.textContent = who?.email || (who ? '' : 'Google did not say which account it is.')
        to.classList.toggle('hidden', !who?.email); to.querySelector('b').textContent = who?.email ?? ''
        const photo = await google.photoOf(who?.photo); if (shown !== who) return
        x.clearRect(0, 0, 96, 96); if (photo) return x.drawImage(photo, 0, 0, 96, 96)
        x.fillStyle = getComputedStyle(as).getPropertyValue('--sg-accent') || 'teal'; x.fillRect(0, 0, 96, 96); x.fillStyle = '#fff'; x.font = '600 48px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((who?.name || who?.email || 'G').slice(0, 1).toUpperCase(), 48, 52)
    }
}

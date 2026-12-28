/* app/drive-menu.js, with its comments: website/assets/app/drive-menu.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { h, button, sure } from './ui.js'
import { styled } from './send-look.js'

export async function driveMenu({ google, as, to, other, leave, said }) {
    async function remove() {
        if (!sure('Remove Send from your Google account? It ends the permission of Send on every device where you use it, at once. Your files in Drive stay, but Send cannot reach them until you sign in again and agree.')) return
        const ended = await google.removeSend()
        said(ended ? 'Send is removed from your Google account, on every device.' : 'Disconnected here. Google did not confirm the removal: you can remove Send in the settings of your Google account.', ended ? 'ok' : 'error')
    }
    const canvas = h('canvas', { width: '96', height: '96', 'aria-hidden': 'true' }), name = h('b', { id: 'signed-name' }), mail = h('span', { id: 'signed-mail', translate: 'no' }), till = h('p', { class: 'muted', id: 'signed-until' }), x = canvas.getContext('2d')
    const press = (words, does, id, look = 'secondary') => button(words, async () => { as.open = false; await does() }, look, { id })
    as.querySelector('.sign-menu').replaceChildren(h('div', { class: 'who-is' }, canvas, h('span', {}, name, mail)),
        till, h('p', {}, 'Your files go here. Send sees only the files that it made.'),
        h('a', { class: 'btn secondary', id: 'drive-files', href: '/sent/' }, 'See what you sent'), press('Use another account', other, 'other-account'), press('Disconnect', leave, 'signed-out'),
        h('p', { class: 'muted' }, 'To disconnect removes no file, and changes nothing on your other devices. It counts for every tab of this identity.'),
        press('Remove Send from my Google account', remove, 'remove-send', 'danger'), h('p', { class: 'muted' }, 'This ends the permission of Send on every device at once.'))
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

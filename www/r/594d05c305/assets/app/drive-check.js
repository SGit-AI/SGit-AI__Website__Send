/* app/drive-check.js, with its comments: website/assets/app/drive-check.js of github.com/SGit-AI/SGit-AI__Website__Send */
import * as google from './google.js'
import { h, status } from './ui.js'

const says = document.getElementById('trial-says'), list = document.getElementById('trial-files'), go = document.getElementById('trial-sign-in')
if (!google.configured()) { go.disabled = true; status(says, 'Google Drive is not switched on here.', 'error') }
async function show(signIn) {
    go.disabled = true; status(says, signIn ? 'Signing in with Google…' : 'Looking in your Drive…')
    try {
        if (signIn) await google.signIn({ onClosed: () => status(says, 'The Google window looks closed. If you closed it, press the button again.') })
        const files = await google.listMine()
        list.replaceChildren(...files.map(f => h('li', {}, f.name, ', made on ', new Date(f.createdTime).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))))
        status(says, files.length ? `${files.length === 1 ? 'One file' : `${files.length} files`} that Send made in this Drive.` : 'No file that Send made is in this Drive, or Google does not show them here.', files.length ? 'ok' : 'error')
    } catch (e) { status(says, e.message, 'error') }
    finally { go.disabled = false }
}
go.addEventListener('click', () => show(true))
google.ready.then(() => { if (google.isSignedIn()) show(false) })          // signed in on another page already (#658)

/* drive-trial.js: /login/drive/trial/, the switch of the trial of personas in Google Drive, for this browser (Issues__Send #605 piece E). It sets one mark, and asks nobody. */
import { GOOGLE } from './google-config.js'
import { TRIAL, personasInDrive } from './personas-in-drive.mjs'
import { status } from './ui.js'

const says = document.getElementById('trial-state'), on = document.getElementById('trial-on'), off = document.getElementById('trial-off')
function show() {
    const live = personasInDrive(), can = GOOGLE.identities !== false && !!GOOGLE.clientId
    on.disabled = live || !can; off.disabled = !live || GOOGLE.identities === true
    status(says, !can ? 'It is switched off for everybody at the moment.' : live ? 'It is on in this browser. Go to the user area, and choose Google Drive.' : 'It is off in this browser.', live ? 'ok' : '')
}
on.addEventListener('click', () => { try { localStorage.setItem(TRIAL, 'yes'); show() } catch { status(says, 'This browser keeps nothing, so it cannot be switched on here.', 'error') } })
off.addEventListener('click', () => { try { localStorage.removeItem(TRIAL) } catch { /* nothing kept */ } show() })
show()

/* app/google-config.js, with its comments: website/assets/app/google-config.js of github.com/SGit-AI/SGit-AI__Website__Send */
const LIVE = {
    clientId: '374618197906-f05p288skhvpi2qg0p0e1fns3kpldb2r.apps.googleusercontent.com',
    apiKey: 'AIzaSyBgjap_NzXVDCplmb4_w44HniI5yYuWMuU',
    everybody: true,       // sending through Google Drive. false switches it off again, except in a tab that was opened with /send/#try-drive
    identities: 'trial',   // a persona kept in Drive (#605 piece E), see personas-in-drive.mjs. true is everybody, false is off
    signIn: 'https://accounts.google.com/o/oauth2/v2/auth',
    revoke: 'https://oauth2.googleapis.com/revoke',
    drive:  'https://www.googleapis.com/drive/v3',
    upload: 'https://www.googleapis.com/upload/drive/v3',
}

export const GOOGLE_TEST_KEY = 'send.sgit.ai.google-test'

const HERE = ['127.0.0.1', 'localhost']
const isHere = address => { try { const u = new URL(address); return /^https?:$/.test(u.protocol) && HERE.includes(u.hostname) } catch (e) { return false } }

function forTests() {
    if (!HERE.includes(location.hostname)) return {}
    try {
        const { clientId, apiKey, signIn, revoke, drive, upload, identities = false } = JSON.parse(localStorage.getItem(GOOGLE_TEST_KEY)) || {}
        return [signIn, revoke, drive, upload].every(isHere) ? { clientId, apiKey, everybody: true, identities: identities === 'trial' ? 'trial' : identities === true, signIn, revoke, drive, upload } : {}
    } catch (e) { return {} }
}

export const GOOGLE = Object.freeze({ ...LIVE, ...forTests() })

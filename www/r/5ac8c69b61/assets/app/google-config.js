/* app/google-config.js, with its comments: website/assets/app/google-config.js of github.com/SGit-AI/SGit-AI__Website__Send */
const LIVE = {
    clientId: '374618197906-f05p288skhvpi2qg0p0e1fns3kpldb2r.apps.googleusercontent.com',
    apiKey: 'AIzaSyBgjap_NzXVDCplmb4_w44HniI5yYuWMuU',
    everybody: true,       // sending through Google Drive. false switches it off again, except in a tab that was opened with /send/#try-drive
    identities: true,      // a persona kept in Drive (#605 piece E), for everybody (Dinis Cruz, 29 December 2026). false switches it off: personas-in-drive.mjs
    inStep: false,         // a persona in Drive that is kept in step by itself (#866 step 2). false: offered only in a browser that was opened at /login/drive/?try=in-step: in-step.mjs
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
        return [signIn, revoke, drive, upload].every(isHere) ? { clientId, apiKey, everybody: true, identities: identities === true, signIn, revoke, drive, upload } : {}
    } catch (e) { return {} }
}

export const GOOGLE = Object.freeze({ ...LIVE, ...forTests() })

export const SCOPE = 'https://www.googleapis.com/auth/drive.file', PATIENCE = 10 * 60 * 1000          // PATIENCE: how long a sign-in may take

export function openGoogle({ another = false } = {}) {
    const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    const ask = new URLSearchParams({ client_id: GOOGLE.clientId, redirect_uri: location.origin + '/google/', response_type: 'token', scope: SCOPE, state, ...another && { prompt: 'select_account' } })
    return { state, win: window.open(`${GOOGLE.signIn}?${ask}`, 'send-google', 'popup,width=520,height=680') }
}

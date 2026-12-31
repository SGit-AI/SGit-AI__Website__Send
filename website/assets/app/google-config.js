/* google-config.js: what Google knows this site by. Both values are public: every visitor's browser sends them to Google.
 * What somebody could do with them, and what limits it, is in the threat model (Issues__Send, issues/send-72/work).
 * The site is registered since 23 December 2026. While one of them is empty, no page contacts Google.
 *
 *   clientId   the OAuth client of type "Web application", with the redirect address https://send.sgit.ai/google/
 *   apiKey     a key that may call only the Google Drive API, and only from https://send.sgit.ai/ ; with it a person
 *              who is not signed in to anything can fetch a shared file
 */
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

/* The tests put a pretend Google here, as JSON. A stored address that points elsewhere would hand a person's sign-in to
 * a stranger. So it counts only on a page that this machine serves itself, and only when every address in it is on this
 * machine too. Anything else is refused as a whole, and the values above stand. */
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

/** The window of Google, for google.js and google-ahead.mjs (#937); here, and not in a file of its own, so that /send/ asks for no file more. Straight from a press: a browser blocks a window that opens later. { state, win }: win is null when it was blocked. */
// HIDDEN: only for google-hidden.mjs, on /drive/ (Dinis Cruz, 31 December 2026). Each is asked for alone, and what was agreed to before is not added to the answer
export const SCOPE = 'https://www.googleapis.com/auth/drive.file', HIDDEN = 'https://www.googleapis.com/auth/drive.appdata', PATIENCE = 10 * 60 * 1000          // PATIENCE: how long a sign-in may take

export function openGoogle({ another = false, scope = SCOPE } = {}) {
    const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    const ask = new URLSearchParams({ client_id: GOOGLE.clientId, redirect_uri: location.origin + '/google/', response_type: 'token', scope, include_granted_scopes: 'false', state, ...another && { prompt: 'select_account' } })
    return { state, win: window.open(`${GOOGLE.signIn}?${ask}`, 'send-google', 'popup,width=520,height=680') }
}

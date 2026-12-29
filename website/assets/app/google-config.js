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
    identities: 'trial',   // a persona kept in Drive (Issues__Send #605 piece E): 'trial' is only in a browser where /login/drive/trial/ switched it on, for Dinis Cruz (29 December 2026); true is everybody; false is off, also there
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
        return [signIn, revoke, drive, upload].every(isHere) ? { clientId, apiKey, everybody: true, identities: identities === 'trial' ? 'trial' : identities === true, signIn, revoke, drive, upload } : {}
    } catch (e) { return {} }
}

export const GOOGLE = Object.freeze({ ...LIVE, ...forTests() })

/** The trial of personas in Google Drive, in this browser: a mark that /login/drive/trial/ sets and takes away. It is no lock, and the page says so: it keeps the choice away from everybody who was not asked. */
export const TRIAL = 'send.sgit.ai.trial.persona-drive'
export const personasInDrive = () => { if (!GOOGLE.clientId) return false; if (GOOGLE.identities !== 'trial') return GOOGLE.identities === true; try { return localStorage.getItem(TRIAL) === 'yes' } catch { return false } }

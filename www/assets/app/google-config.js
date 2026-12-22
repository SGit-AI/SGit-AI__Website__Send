/* google-config.js: what Google knows this site by. Both values are public: every visitor's browser sends them to Google.
 * They stay empty until send.sgit.ai is registered with Google (Issues__Send #72). While one of them is empty, the
 * choice on /send/ is marked "coming" and no page contacts Google.
 *
 *   clientId   the OAuth client of type "Web application", with the redirect address https://send.sgit.ai/google/
 *   apiKey     a key that may call only the Google Drive API, and only from https://send.sgit.ai/ ; with it a person
 *              who is not signed in to anything can fetch a shared file
 */
const LIVE = {
    clientId: '',
    apiKey: '',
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
        const { clientId, apiKey, signIn, revoke, drive, upload } = JSON.parse(localStorage.getItem(GOOGLE_TEST_KEY)) || {}
        return [signIn, revoke, drive, upload].every(isHere) ? { clientId, apiKey, signIn, revoke, drive, upload } : {}
    } catch (e) { return {} }
}

export const GOOGLE = Object.freeze({ ...LIVE, ...forTests() })

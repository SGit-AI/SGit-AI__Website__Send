/* api.mjs: the one place where the picture page loads the Send API from. The release is the one that tools/api.json pins,
 * and the gate checks each address here. The page's policy allows scripts from this site and from that release only.
 * It loads the four small modules it uses, and not send-api.js, which brings the keyring and the vault with it.
 * There is no override for developers here, unlike assets/app/api.js: what is kept in a browser cannot change this page.
 */
export { seal, open, inspect, tidy, fromText, toText } from 'https://api.send.sgit.ai/v0.1.3/send/send-secret.js'
export { randomWords } from 'https://api.send.sgit.ai/v0.1.3/send/send-friendly.js'
export { findSecret } from 'https://api.send.sgit.ai/v0.1.3/send/send-link.js'
export { modules } from 'https://api.send.sgit.ai/v0.1.3/send/send-qr.js'

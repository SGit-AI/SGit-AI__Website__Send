/* feedback/reachable.mjs, with its comments: website/assets/feedback/reachable.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const REACHABLE = []          // { name: 'The Send designer', fingerprint: 'sha256:<64 hex>' }
export const reachable = fingerprint => REACHABLE.find(a => a.fingerprint === fingerprint) ?? null
export const wholeOf = async key => `sha256:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', await crypto.subtle.exportKey('spki', key)))].map(b => b.toString(16).padStart(2, '0')).join('')}`

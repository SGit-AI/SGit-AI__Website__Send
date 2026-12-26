/* app/google-help.js, with its comments: website/assets/app/google-help.js of github.com/SGit-AI/SGit-AI__Website__Send */
export async function refusal(r) {
    let e = {}
    try { e = (await r.json()).error || {} } catch { /* not JSON */ }
    const reason = String(e.errors?.[0]?.reason || '')
    if (r.status === 401) return ['signed-out', 'Your sign-in with Google has ended. Sign in again.']
    if (reason === 'domainPolicy') return ['work', 'Your organisation does not let Send use its Google Drive. A personal account may work.']
    if (reason === 'storageQuotaExceeded') return ['full', 'Your Google Drive is full, so the file was not saved. Make some room there, then send it again.']
    if (reason === 'downloadQuotaExceeded') return ['busy', 'Too many people fetched this file, so Google has stopped giving it out for now. Try again tomorrow, or ask the sender to send it another way.']
    if (r.status === 429 || /RateLimitExceeded$|^dailyLimit|^quotaExceeded$/i.test(reason)) return ['busy', 'Google is getting too many requests at this moment. Wait a few minutes, then try again.']
    if (reason === 'cannotDownloadAbusiveFile') return ['marked', 'Google has marked this file as harmful and does not give it out. Ask the sender about it.']
    if (r.status === 400 && /API key/i.test(e.message || '') || /^(keyInvalid|accessNotConfigured|ipRefererBlocked)$/.test(reason)) return ['our-key', 'Google did not accept this site. That is our mistake, not yours, and the file is still there.']
    if (r.status === 404 || r.status === 410) return ['gone', 'This file is not there, or it is not shared any more. The sender may have taken it back. Ask them to send it again.']
    if (LATER.has(r.status)) return ['later', `Google has a problem at this moment (${r.status}). Wait a few minutes, then try again.`]
    return ['refused', `Google refused this (${r.status}${/^[A-Za-z]{1,60}$/.test(reason) ? ', ' + reason : ''}).`]
}

const LATER = new Set([500, 502, 503, 504]), PAUSES = [1000, 3000]
export async function again(r, ask, { wait, done, signal } = {}) {
    for (const ms of PAUSES) {
        if (!LATER.has(r.status)) break
        wait?.()
        await new Promise(ok => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); ok() }, { once: true }) })
        r = await done?.() || await ask()
    }
    return r
}

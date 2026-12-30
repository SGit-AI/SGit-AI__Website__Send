/* links.mjs: an address that whoever made a briefing marked as a link (Issues__Send #931). Used on both sides of the frame: view.mjs shows with it what can be pressed, and the page
 * around it looks again, by itself, before it asks. Rules settled with cl-1.security.semgrep, 30 December 2026: only https; an address with a name or a password before the site,
 * or on another port, is no link; the site is named as the browser reads it, so letters that only look like another site show as xn--. */
export const LINK = 'send.sgit.ai/briefing/link', LONGEST = 300
const OURS = ['send.sgit.ai']          // our own list, never what the picture says
/** Letters and numbers with no sense, as a key has, or a word such as key or token before them: whoever has the whole address has the key too. A name of a page with a date in it is none. */
const KEY = /[#/=](?=[\w-]*\d)(?=[\w-]*[a-z])(?=[\w-]*[A-Z])[\w-]{20,}|[#=][0-9a-f]{32,}|[?&#](?:[\w-]*[_-])?(?:key|token|secret|password|passphrase|signature|sig|code|auth)=[^&#]{6,}/
/** null when it is no link, else { href, host, ours, key }. */
export function linkOf(x) {
    if (typeof x !== 'string' || !x || x.length > LONGEST || !/^https:\/\//i.test(x) || /[\s\\\p{Cc}\p{Cf}]/u.test(x)) return null
    let u; try { u = new URL(x) } catch { return null }
    if (u.protocol !== 'https:' || u.username || u.password || u.port || /^https:\/\/[^/?#]*@/i.test(x) || !u.hostname.includes('.')) return null
    return { href: u.href, host: u.hostname, ours: OURS.includes(u.hostname), key: KEY.test(u.href.slice(u.origin.length).replace(/([?&#][\w-]*=)/g, w => w.toLowerCase())) }
}

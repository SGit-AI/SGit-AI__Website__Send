/* briefing/links.mjs, with its comments: website/assets/briefing/links.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const LINK = 'send.sgit.ai/briefing/link', LONGEST = 300
const OURS = ['send.sgit.ai']          // our own list, never what the picture says
const KEY = /[#/=](?=[\w-]*\d)(?=[\w-]*[a-z])(?=[\w-]*[A-Z])[\w-]{20,}|[#=][0-9a-f]{32,}|[?&#](?:[\w-]*[_-])?(?:key|token|secret|password|passphrase|signature|sig|code|auth)=[^&#]{6,}/
export function linkOf(x) {
    if (typeof x !== 'string' || !x || x.length > LONGEST || !/^https:\/\//i.test(x) || /[\s\\\p{Cc}\p{Cf}]/u.test(x)) return null
    let u; try { u = new URL(x) } catch { return null }
    if (u.protocol !== 'https:' || u.username || u.password || u.port || /^https:\/\/[^/?#]*@/i.test(x) || !u.hostname.includes('.')) return null
    return { href: u.href, host: u.hostname, ours: OURS.includes(u.hostname), key: KEY.test(u.href.slice(u.origin.length).replace(/([?&#][\w-]*=)/g, w => w.toLowerCase())) }
}

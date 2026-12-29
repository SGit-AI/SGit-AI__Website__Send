/* app/large.js, with its comments: website/assets/app/large.js of github.com/SGit-AI/SGit-AI__Website__Send */

export const MB = 1024 * 1024
export const MOST          = 100 * MB          // the most that the page sends, from any device (the size the server is asked to cap at)
export const PHONE_SENDS   = 40 * MB           // above this a phone may run out of memory while it encrypts
export const PHONE_OPENS   = 50 * MB           // above this a phone may run out of memory while it opens

export function device(nav = globalThis.navigator, media = q => globalThis.matchMedia?.(q)?.matches) {
    const gb = Number(nav?.deviceMemory)
    if (gb > 0) return { phone: gb <= 4, why: 'memory' }
    const touchOnly = !!media('(pointer: coarse)') && !media('(any-pointer: fine)')
    if (touchOnly) return { phone: true, why: 'pointer' }
    const s = globalThis.screen, side = Math.min(s?.width || Infinity, s?.height || Infinity)
    return { phone: side < 600, why: 'screen' }
}

export const sizeSaid = n => n >= MB ? `${n >= 10 * MB ? Math.ceil(n / MB) : (n / MB).toFixed(1).replace(/\.0$/, '')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`

export function beforeSending(size, d = device()) {
    if (size > MOST) return { refuse: `This file is ${sizeSaid(size)}. Send takes files of up to ${sizeSaid(MOST)} for now.`, warn: null }
    const warn = []
    if (d.phone && size > PHONE_SENDS) warn.push(`This file is ${sizeSaid(size)}. A phone may run out of memory to send more than ${sizeSaid(PHONE_SENDS)}. You can try, or send it from a computer.`)
    if (size > PHONE_OPENS) warn.push(`On a phone it may not open: more than ${sizeSaid(PHONE_OPENS)} can be too much for one. Tell them to open it on a computer if they can.`)
    return { refuse: null, warn: warn.join(' ') || null }
}

export function beforeOpening(size, d = device()) {
    return d.phone && size > PHONE_OPENS ? `This file is ${sizeSaid(size)}. A phone may run out of memory to open more than ${sizeSaid(PHONE_OPENS)}. You can try, or open this link on a computer.` : null
}

export const outOfMemory = e => e instanceof RangeError || /out of memory|allocation failed|array buffer allocation|QuotaExceeded/i.test(`${e?.name} ${e?.message}`)

export const memorySays = sending => `This browser ran out of memory for a file this large. Close other tabs and try again, or ${sending ? 'send it from a computer' : 'open this link on a computer'}.`

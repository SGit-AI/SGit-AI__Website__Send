/* large.js (Issues__Send #18): how large a file this browser can send or open, and what the page says about it.

Measured on 29 December 2026 with API v0.1.5, in Chromium shaped as a Pixel 7 with its processor slowed four times: the
page's highest memory was about 380 MB to send 40 MB, and about 375 MB to open 50 MB. AES-GCM in the browser encrypts
and opens in one go, and that holds four to five times the file. No real phone was tried yet, and Safari on an iPhone is
another engine. Above these sizes the page warns and lets the person go on: it never refuses for a guess about the device.

The device: the memory that the browser tells, when it tells it (Chrome and Edge, in GB, rounded and capped at 8); else
a touch screen with no mouse, and a small screen. When in doubt it counts as a phone, so the worst it does is warn. */

export const MB = 1024 * 1024
export const MOST          = 100 * MB          // the most that the page sends, from any device (the size the server is asked to cap at)
export const PHONE_SENDS   = 40 * MB           // above this a phone may run out of memory while it encrypts
export const PHONE_OPENS   = 50 * MB           // above this a phone may run out of memory while it opens

/** { phone, why }: why is 'memory', 'pointer' or 'screen', for the tests and the notes. nav and media: for the tests. */
export function device(nav = globalThis.navigator, media = q => globalThis.matchMedia?.(q)?.matches) {
    const gb = Number(nav?.deviceMemory)
    if (gb > 0) return { phone: gb <= 4, why: 'memory' }
    const touchOnly = !!media('(pointer: coarse)') && !media('(any-pointer: fine)')
    if (touchOnly) return { phone: true, why: 'pointer' }
    const s = globalThis.screen, side = Math.min(s?.width || Infinity, s?.height || Infinity)
    return { phone: side < 600, why: 'screen' }
}

/** A size as a person says it: 7 MB, 1.5 MB, 120 KB. Above 10 MB rounded up, so a file just over a limit never reads as the limit. */
export const sizeSaid = n => n >= MB ? `${n >= 10 * MB ? Math.ceil(n / MB) : (n / MB).toFixed(1).replace(/\.0$/, '')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`

/**
 * Before sending a file of size bytes: { refuse, warn }, each a sentence or null. Only MOST refuses; the rest warns and the
 * person goes on. The warning for opening comes from any device, because a file sent from a computer may be opened on a phone.
 */
export function beforeSending(size, d = device()) {
    if (size > MOST) return { refuse: `This file is ${sizeSaid(size)}. Send takes files of up to ${sizeSaid(MOST)} for now.`, warn: null }
    const warn = []
    if (d.phone && size > PHONE_SENDS) warn.push(`This file is ${sizeSaid(size)}. A phone may run out of memory to send more than ${sizeSaid(PHONE_SENDS)}. You can try, or send it from a computer.`)
    if (size > PHONE_OPENS) warn.push(`On a phone it may not open: more than ${sizeSaid(PHONE_OPENS)} can be too much for one. Tell them to open it on a computer if they can.`)
    return { refuse: null, warn: warn.join(' ') || null }
}

/** Before opening (downloading) a payload of size bytes, on this device: a sentence, or null. The person can go on. */
export function beforeOpening(size, d = device()) {
    return d.phone && size > PHONE_OPENS ? `This file is ${sizeSaid(size)}. A phone may run out of memory to open more than ${sizeSaid(PHONE_OPENS)}. You can try, or open this link on a computer.` : null
}

/** Whether an error is the browser running out of memory (a buffer it could not make). */
export const outOfMemory = e => e instanceof RangeError || /out of memory|allocation failed|array buffer allocation|QuotaExceeded/i.test(`${e?.name} ${e?.message}`)

/** What the page says then, with the way out. sending: true while sending, false while opening. */
export const memorySays = sending => `This browser ran out of memory for a file this large. Close other tabs and try again, or ${sending ? 'send it from a computer' : 'open this link on a computer'}.`

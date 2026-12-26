/* 4.js: the Workbench. It locks the words in the box with AES-256-GCM of this browser's Web Crypto, shows the bytes, and opens
 * them again. A demonstration: it is not the format of the product, whose code is the pinned release of api.send.sgit.ai.
 * It makes no request and stores nothing. The counts of requests come from the browser's own list of what this page loaded. */
const $ = id => document.getElementById(id), root = document.documentElement
const box = $('w-words'), dump = $('w-dump'), result = $('w-result'), damage = $('w-damage')
const IV = 12, TAG = 16
let key, used, sent, words = '', hurt = -1, latest = 0

const hex = b => b.toString(16).padStart(2, '0')
const put = (id, text) => { const e = $(id); if (e.textContent !== String(text)) e.textContent = text }     // a status that says the same is not read out again
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e }

async function newKey() {
    const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
    const raw = [...new Uint8Array(await crypto.subtle.exportKey('raw', made))].map(hex).join('')
    key = made
    put('w-key', raw.match(/.{8}/g).join(' '))
}

/** Lock what is in the box: a new IV each time, then the locked words and their tag, as Web Crypto returns them. */
async function lock() {
    const mine = ++latest, text = box.value, now = key, iv = crypto.getRandomValues(new Uint8Array(IV))
    const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, now, new TextEncoder().encode(text)))
    if (mine !== latest) return                       // somebody typed on: a later lock is on its way
    sent = new Uint8Array(IV + locked.length); sent.set(iv); sent.set(locked, IV)
    words = text; used = now; hurt = -1
    damage.setAttribute('aria-pressed', 'false')
    await show()
}

/** Open the bytes on the right with the key on the left, and say what really happened. */
async function open() {
    const mine = latest
    let said
    try {
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sent.slice(0, IV) }, used, sent.slice(IV))
        said = new TextDecoder().decode(plain) === new TextDecoder().decode(new TextEncoder().encode(words)) ? 'Opened again with this key: the same words.' : 'Opened, but the words are not the same.'
    } catch (e) {
        said = `One byte is changed, so your browser refuses to open it (${e.name}).`
    }
    if (mine === latest) { put('w-result', said); result.classList.toggle('w-bad', hurt >= 0) }
}

function columns() {
    const probe = make('span', 'w-byte', '00'); dump.append(probe)
    const one = probe.getBoundingClientRect().width || 24; probe.remove()
    const fits = (dump.clientWidth - 4 * one) / one
    return fits >= 16 ? 16 : fits >= 8 ? 8 : 4
}

async function show() {
    const wide = columns(), rows = []
    for (let at = 0; at < sent.length; at += wide) {
        const row = make('div', 'w-row'); row.append(make('span', 'w-at', at.toString(16).padStart(4, '0')))
        for (let i = at; i < Math.min(at + wide, sent.length); i++)
            row.append(make('span', 'w-byte ' + (i < IV ? 'w-iv' : i >= sent.length - TAG ? 'w-tag' : 'w-ct') + (i === hurt ? ' w-hurt' : ''), hex(sent[i])))
        rows.push(row)
    }
    dump.replaceChildren(...rows)
    put('w-n-words', sent.length - IV - TAG); put('w-n-all', sent.length)
    await open()
}

async function hurtOne() {
    if (hurt >= 0) { sent[hurt] ^= 1; hurt = -1 }
    else { hurt = IV + Math.floor(Math.random() * Math.min(sent.length - IV, 24)); sent[hurt] ^= 1 }
    damage.setAttribute('aria-pressed', String(hurt >= 0))
    await show()
}

/** What the browser itself lists as loaded for this page: up to the end of loading, and after it. */
function count() {
    const end = performance.getEntriesByType('navigation')[0]?.loadEventStart || Infinity, all = performance.getEntriesByType('resource')
    const later = all.filter(r => r.startTime > end).length
    put('w-n-loaded', all.length - later); put('w-n-later', later)
}

/* One key, one thing to do. Never while somebody types, never together with Ctrl, Alt or Cmd, and off when they are switched off. */
const keys = $('w-keys-on'), marked = new Map([...document.querySelectorAll('[data-key]')].map(e => [e.dataset.key, e]))
let on = true
const typing = e => !!e && (e.isContentEditable || e.matches('textarea, select, input'))
document.addEventListener('keydown', e => {
    if (!on || e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape' && e.target === box) return box.blur()
    if (typing(e.target) || (e.shiftKey && e.key !== '?')) return
    const it = marked.get(e.key.toLowerCase())
    if (!it) return
    e.preventDefault()
    if (it.matches('a[href], button')) it.click()
    else { it.focus(); it.scrollIntoView({ block: 'center' }) }
})
keys.addEventListener('click', () => {
    on = !on
    keys.setAttribute('aria-checked', String(on)); root.classList.toggle('w-keys', on)
})
root.classList.add('w-keys')

if (globalThis.crypto?.subtle) {
    await newKey(); await lock()
    root.classList.add('w-live'); put('w-state', 'Live')
    box.readOnly = false; box.addEventListener('input', lock)
    $('w-new').addEventListener('click', async () => { await newKey(); await lock() })
    damage.addEventListener('click', hurtOne)
    let was = columns()
    new ResizeObserver(() => { const now = columns(); if (now !== was) { was = now; show() } }).observe(dump)
} else put('w-state', 'This browser has no Web Crypto here, so this is a recorded example')

if (document.readyState === 'complete') count(); else addEventListener('load', () => setTimeout(count))
new PerformanceObserver(count).observe({ type: 'resource' })

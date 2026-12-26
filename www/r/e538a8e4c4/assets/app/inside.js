/* inside.js: Send in the browser of another app, as LinkedIn has one (Issues__Send #430). nav.js loads it only there. Such a browser is made by the app, and it does what the app built:
 * a file that a page saves may go nowhere, with no error; Google refuses its sign-in in it; and a key that is made there stays in that app. A page cannot ask whether saving works, so
 * this file says it before the press, in one line, and shows the picture again after "Save", to hold a finger on. The name of the browser is used only to know that it is one of these. */
const root = document.documentElement, ua = navigator.userAgent
const app = /LinkedInApp/.test(ua) ? 'LinkedIn' : /Instagram/.test(ua) ? 'Instagram' : /FBA[NV]/.test(ua) ? 'Facebook' : 'another app', real = /iP(hone|ad|od)/.test(ua) ? 'Safari' : 'your browser'
const el = (tag, set = {}, ...inside) => { const e = Object.assign(document.createElement(tag), set); e.append(...inside); return e }
const address = () => {
    const says = el('span', { role: 'status' }), b = el('button', { type: 'button', className: 'btn secondary', textContent: 'Copy the address' })
    const by = () => { const a = el('span', { className: 'inside-address', textContent: location.href }); says.replaceChildren(` Select the address, copy it, and paste it in ${real}: `, a, location.pathname === '/open/' && location.hash.length > 1 ? ' This address can hold the key, and then whoever sees it can open the file.' : ''); getSelection()?.selectAllChildren(a) }          // no clipboard here, none that writes text, or it was refused (#440)
    b.addEventListener('click', () => new Promise(ok => ok(navigator.clipboard.writeText(location.href))).then(() => { says.textContent = ` Copied. Paste it in ${real}.` }, by))          // "Copied" only after a write that worked
    return el('p', {}, b, says)
}
const how = `Look for three dots, an arrow or a compass in the corner of this window, and choose "Open in browser". Or copy the address, and paste it in ${real}.`

const line = el('details', { className: 'inside-app', id: 'inside-app' }, el('summary', { textContent: `You are inside ${app}. Better in ${real}` }),
    el('p', { textContent: 'Here a picture or a file may not be saved, Google does not let you sign in, and a key that you make stays in this app. The app can also see what is on this page.' }), el('p', { textContent: how }), address())
document.head.append(el('link', { rel: 'stylesheet', href: '/r/e538a8e4c4/assets/inside.css' })); const place = el('aside'); place.setAttribute('aria-label', 'Inside another app'); place.append(line); document.querySelector('main')?.before(place)
root.dataset.insideName = app

/** The two places that save a file, saveAs() of ui.js and secret.mjs, say so with this event. The save goes on as always, and after it stands what to do when nothing came.
 *  Only that one file is held, until the box is closed. */
document.addEventListener('saved', e => show(e.detail.blob, e.detail.name))

let open = null
function show(blob, name) {
    open?.()
    const picture = blob.type.startsWith('image/'), url = picture && URL.createObjectURL(blob), box = el('dialog', { className: 'inside-save', id: 'inside-save' }), close = el('button', { type: 'button', className: 'btn', textContent: 'Close' })
    box.setAttribute('aria-labelledby', 'inside-title')
    box.append(el('h2', { id: 'inside-title', textContent: picture ? 'Did the picture arrive?' : 'Did the file arrive?' }),
        el('p', { textContent: picture ? `Inside ${app} it may not be saved, and then nothing says so. If you do not find it, hold your finger on this picture, and save it from there.` : `Inside ${app} it may not be saved, and then nothing says so. Look for ${name} on your phone before you close this page.` }))
    if (name === 'a-file-for-you.png') box.append(el('p', { id: 'inside-as-file', textContent: 'A file is inside this picture. Send it as a document or a file, not as a photo: a photo is made smaller, and then the file is gone.' }))
    if (picture) box.append(el('img', { src: url, alt: 'The picture that you saved' }))
    else box.append(el('p', { textContent: `Is it not there? Then open Send in ${real}, and do it again there.` }), address())
    box.append(el('p', {}, close)); document.body.append(box)
    open = () => { open = null; box.close(); box.remove(); if (url) URL.revokeObjectURL(url) }
    close.addEventListener('click', () => open?.()); box.addEventListener('cancel', e => { e.preventDefault(); open?.() })
    box.showModal()
}

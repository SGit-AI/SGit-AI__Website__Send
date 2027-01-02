/* your-key.mjs: "This is your key. Give it away." on the home page (Issues__Send #1063, the place and the look by cl-1.send.design, #1102). The page works without it: the large button is a link to Keys.
 *
 * The key is the one of the persona of this tab, or the one that first-persona.mjs holds in the memory of the page. A look keeps nothing: the press keeps the persona, and then gives its picture away. The picture is
 * drawn before the press, because a browser opens its sharing menu, or lets a page copy, only right after one. When the key could not be kept, nothing is given: whoever had it would write to nobody.
 *
 *   #your-key, and in it: k-pic an <img>, k-name a field, k-give the large button (an <a>), k-got a button, k-no a button, k-says a line with role=status. k-beside: hidden, until it does something
 * It starts when the place comes near the screen. Nothing is sent to us, and nothing is counted. */
import { status, saveAs } from './ui.js'
import { DECLINED, mayOffer, oldHere, leave, anew, used, seen, named } from './first-persona.mjs'
import { fits } from '../secret/name-rule.mjs'

const LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? '', at = id => document.getElementById(id)
const un = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const WORDS = 'This is my key for SGit Send. Give this picture to send.sgit.ai, and you can send me things that only I can open. Send me yours back.'
let who = null, made = null, drawing = null, round = 0, busy = false          // who: { id, name, card }, id null while it is in memory only. made: the picture of just that card, or null
const says = (text, kind = '') => status(at('k-says'), text, kind)

/** Whose key it is now: the persona of this tab, with its card, or the one in memory. null: none here. */
async function whose() {
    const A = await import('./accounts.mjs'), a = A.current()
    if (a) {          // read past keystore.js, for which reading a key is using it (first-persona.mjs NEW): a look is not
        const api = await import('./api.js'); await api.rebind(); (await import('./keystore.js')).reopen()          // another tab may have started this persona since this page was loaded: else a key would be made outside of it, and given (cl-1.send.qa, #848)
        const all = (await (await import('./identity-store.mjs')).keysIn(a.keys)).filter(k => !k.until), half = k => !k.before && !(k.signingKey && k.card), last = all.sort((x, y) => String(y.created).localeCompare(String(x.created)))[0]
        if (!last || a.drive && all.some(half)) return { a, last }          // a look makes no key. Half of one, as "Start" on /login/ leaves it, is completed as Keys does it; but not when the other half may lie in their Google Drive
        if (!half(last) && last.card && last.name === a.name) return { id: a.id, name: last.name, card: un(last.card) }
        const send = await api.loadApi(), k = await (await import('./swap.js')).mine(send); return { id: a.id, name: k.name, card: un(k.card) }
    }
    const f = globalThis.sendFirst; return f?.pending && f.card() ? { id: null, name: f.name(), card: f.card() } : null
}
async function draw() {
    const mine = ++round; made = null; const next = await whose(); if (mine !== round) return
    who = next?.card ? next : null; if (!who) return none(next?.last || !next && await oldHere())
    const [{ makePicture }, kc] = await Promise.all([import('./paper.js'), import('../secret/key-card.mjs')]), { compare } = await kc.readCard(who.card)
    const plain = who.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40)
    const p = await makePicture({ which: 'drawKeyCard', bytes: kc.toStrip(kc.CARD, who.card), name: who.name, compare, filename: `public-key${plain && '-of-' + plain}.png`, image: true }); if (mine !== round) return
    made = p; const img = at('k-pic'), old = img.src; img.src = p.canvas.src; img.alt = p.canvas.alt; img.removeAttribute('aria-label'); if (old.startsWith('blob:')) URL.revokeObjectURL(old)
    const field = at('k-name'); if (document.activeElement !== field) field.value = who.name
    const go = at('k-give'); go.textContent = `Give the key of ${who.name}`; go.setAttribute('role', 'button'); at('k-no').hidden = false; at('your-key').dataset.state = 'ready'; words(); if (held && who.id) seen()
}
const redraw = () => drawing = draw().catch(e => { made = null; says(e.message, 'error') })
/** No key to give here: 'waiting', the one in memory is not made yet; 'none', the person said no, and the large button makes another; 'link', the large button leads to Keys. there: a key of theirs is on Keys, so the words of the page
 *  are true; without one they ask to make it. */
function none(there = false) {
    let no = false; try { no = !!localStorage.getItem(DECLINED) } catch { /* no storage */ }
    const state = no ? 'none' : mayOffer() && !there ? 'waiting' : 'link', give = at('k-give'); at('your-key').dataset.state = state; at('k-no').hidden = true; if (state === 'link') give.removeAttribute('role'); else give.setAttribute('role', 'button')          // a press before the key is there waits for it
    if (state === 'waiting' || there) return words(); at('your-key').querySelector('h2').textContent = 'Your key: make it, and give it away'; give.textContent = 'Make my key'
}
/** The words of the page, as they were before a no: they are true again. */
let first = null
function words() { const h = at('your-key').querySelector('h2'); if (first && h.textContent !== first[0]) h.textContent = first[0]; if (first && at('your-key').dataset.state !== 'ready') at('k-give').textContent = first[1] }

/** The persona is kept before its key is given to anybody. Gives false when it is another one by now, as after a change in another tab: then the picture is drawn again, and it wants a new press. */
async function kept() {
    const A = await import('./accounts.mjs')
    if (!who.id) { const a = globalThis.sendFirst?.pending ? await globalThis.sendFirst.keep() : A.current(); if (!a) throw new Error('This browser did not keep your key, so it was not given to anybody. A private window can be the reason.'); const is = await whose(); if (is?.card?.length !== who.card.length || is.card.some((x, i) => x !== who.card[i])) return false; who = { ...who, id: a.id }; return true }
    return A.current()?.id === who.id
}
async function give(e) {
    const state = at('your-key').dataset.state; if (state === 'link') return          // it goes to Keys
    e.preventDefault(); if (state === 'none') { anew(); return location.reload() } if (busy) return; busy = true
    try {
        if (!made || other()) {          // pressed before the key was there, or right after a letter of the name: never the picture of before
            says('One moment. Your key is being drawn…'); if (!who) await Promise.race([new Promise(ok => document.addEventListener('send-first', ok, { once: true })), new Promise(ok => setTimeout(ok, 10000))])
            await rename(); await drawing; if (!made) return location.assign(at('k-give').href); says('')
        }
        const file = made.file, ok = kept().then(yes => { used(); return yes }), changed = async () => { await redraw(); says(who ? 'You are somebody else here by now. This is that key: press once more to give it.' : '') }
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
            if (!await ok) return await changed()
            try { await navigator.share({ files: [file], text: WORDS }); says('Shared. We cannot see whether it arrived. When they send you theirs, give it to Send here.', 'ok') }
            catch (x) { says(x.name === 'AbortError' ? '' : x.name === 'NotAllowedError' ? 'Your key is ready. Press once more to share it.' : 'Your browser did not share it, so the picture is saved. Send it from your chat.'); if (!['AbortError', 'NotAllowedError'].includes(x.name)) save(file) }
            return
        }
        if (navigator.clipboard?.write && globalThis.ClipboardItem) {
            let other = false          // the copy is asked for in the press itself, and gets the picture once the key is kept
            try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': ok.then(yes => { if (yes) return file; other = true; throw new Error('another') }) })]); return says('The picture is copied. Paste it in your chat. We cannot see whether it was sent.', 'ok') }
            catch { const yes = await ok; if (other || !yes) return await changed() }          // when it was not kept, ok throws, and says why
        } else if (!await ok) return await changed()
        save(file); says('The picture was not copied, so it is saved. Attach it in your chat.', 'ok')
    } catch (x) { says(x.message, 'error') } finally { busy = false }
}
const save = file => saveAs(file, file.name, 'image/png')

/** Another name: in memory, or of the persona that is kept. An empty field leaves the name as it is. */
let typed = 0
const other = () => { const n = fits(at('k-name').value); return !!who && !!n && n !== who.name }
async function rename() {
    clearTimeout(typed); if (!other()) return
    const name = fits(at('k-name').value); made = null; says('')
    if (!who.id) await globalThis.sendFirst?.rename(name)
    else { const A = await import('./accounts.mjs'); if (A.current()?.id === who.id) { A.rename(who.id, name); await (await import('./api.js')).rebind(); globalThis.sendBar?.(name); named() } }
    await redraw()
}

/** The picture is an image like any other, so the browser's own menu copies, saves or shares it, and it can be dragged out. No page hears of that, only of the press before it: a finger or a mouse that goes down on the picture counts, as not each
 *  phone tells of its menu. From then on "Not here" asks (cl-2.security.semgrep). out: the menu, a drag or a copy. Then a key that is in memory only is kept too: somebody can have it in a moment. */
let held = false
function hold(out) { if (!made) return; held = true; if (who?.id) seen(); else if (out) kept().then(seen, () => {}) }

/** "Not here": as in the line of the other pages (first-persona.mjs leave). */
async function no() {
    if (!who || !await leave()) return
    round++; who = made = drawing = null; held = false; const img = at('k-pic'); if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src); img.removeAttribute('src'); img.alt = ''; at('k-name').value = ''; none(); says('Deleted. No key is kept here.', 'ok')
}

/** Their key, as a picture: read here, and answered in the box that sends. */
function got() {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' })
    input.addEventListener('change', async () => {
        const f = input.files[0]; if (!f) return; says('Looking at the picture, in this browser…')
        try {
            const found = await (await import('./picture.js')).look(f)
            if (!['card', 'answer'].includes(found.kind)) return says('This is not the picture of a key. If it is something that you got from Send, open it with "Open what I got".', 'error')
            const { leaveNote } = await import('../secret/pass-on.mjs'); if (leaveNote(btoa(String.fromCharCode(...found.card)), found.kind)) return location.assign(`${LANG}/send/`)
            says('Your browser keeps no notes, so this page cannot pass the picture on. Give it to the page that sends.', 'error')
        } catch (e) { says(e.message, 'error') }
    }); input.click()
}

function start() {
    first = [at('your-key').querySelector('h2')?.textContent, at('k-give').textContent]
    at('k-give').addEventListener('click', give); at('k-give').addEventListener('keydown', e => { if (e.key === ' ' && at('k-give').getAttribute('role') === 'button') { e.preventDefault(); at('k-give').click() } })
    at('k-name').addEventListener('input', () => { clearTimeout(typed); typed = setTimeout(() => rename().catch(e => says(e.message, 'error')), 500) }); at('k-name').addEventListener('change', () => rename().catch(e => says(e.message, 'error')))
    at('k-got').addEventListener('click', got); at('k-no').addEventListener('click', () => no().catch(e => says(e.message, 'error'))); if (at('k-beside')) at('k-beside').hidden = true
    const pic = at('k-pic'); pic.addEventListener('pointerdown', () => hold(false)); for (const e of ['contextmenu', 'dragstart']) pic.addEventListener(e, () => hold(true)); document.addEventListener('copy', () => { if (getSelection()?.containsNode(pic, true)) hold(true) })
    document.addEventListener('send-first', redraw); redraw()          // the key in memory comes when the page has been quiet: drawn when it is there
}
const place = at('your-key')
if (place) new IntersectionObserver((seen, o) => { if (seen.some(x => x.isIntersecting)) { o.disconnect(); start() } }, { rootMargin: '600px' }).observe(place)

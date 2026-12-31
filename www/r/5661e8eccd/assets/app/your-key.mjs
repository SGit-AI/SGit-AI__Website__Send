/* app/your-key.mjs, with its comments: website/assets/app/your-key.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { status, saveAs, sure } from './ui.js'
import { DECLINED, mayOffer, oldHere } from './first-persona.mjs'
import { fits } from '../secret/name-rule.mjs'

const LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? '', at = id => document.getElementById(id)
const un = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const WORDS = 'This is my key for SGit Send. Give this picture to send.sgit.ai, and you can send me things that only I can open. Send me yours back.'
let who = null, made = null, drawing = null, round = 0, busy = false
const says = (text, kind = '') => status(at('k-says'), text, kind)

async function whose() {
    const A = await import('./accounts.mjs'), a = A.current()
    if (a) {
        const api = await import('./api.js'); await api.rebind(); (await import('./keystore.js')).reopen()
        const all = (await (await import('./identity-store.mjs')).keysIn(a.keys)).filter(k => !k.until), half = k => !k.before && !(k.signingKey && k.card), last = all.sort((x, y) => String(y.created).localeCompare(String(x.created)))[0]
        if (!last || a.drive && all.some(half)) return { a, last }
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
    const go = at('k-give'); go.textContent = `Give the key of ${who.name}`; go.setAttribute('role', 'button'); at('k-no').hidden = false; at('your-key').dataset.state = 'ready'; words()
}
const redraw = () => drawing = draw().catch(e => { made = null; says(e.message, 'error') })
function none(there = false) {
    let no = false; try { no = !!localStorage.getItem(DECLINED) } catch { /* no storage */ }
    const state = no ? 'none' : mayOffer() && !there ? 'waiting' : 'link', give = at('k-give'); at('your-key').dataset.state = state; at('k-no').hidden = true; if (state === 'link') give.removeAttribute('role'); else give.setAttribute('role', 'button')
    if (state === 'waiting' || there) return words(); at('your-key').querySelector('h2').textContent = 'Your key: make it, and give it away'; give.textContent = 'Make my key'
}
let first = null
function words() { const h = at('your-key').querySelector('h2'); if (first && h.textContent !== first[0]) h.textContent = first[0]; if (first && at('your-key').dataset.state !== 'ready') at('k-give').textContent = first[1] }

async function kept() {
    const A = await import('./accounts.mjs')
    if (!who.id) { const a = globalThis.sendFirst?.pending ? await globalThis.sendFirst.keep() : A.current(); if (!a) throw new Error('This browser did not keep your key, so it was not given to anybody. A private window can be the reason.'); const is = await whose(); if (is?.card?.length !== who.card.length || is.card.some((x, i) => x !== who.card[i])) return false; who = { ...who, id: a.id }; return true }
    return A.current()?.id === who.id
}
async function give(e) {
    const state = at('your-key').dataset.state; if (state === 'link') return
    e.preventDefault(); if (state === 'none') return anew(); if (busy) return; busy = true
    try {
        if (!made || other()) {
            says('One moment. Your key is being drawn…'); if (!who) await Promise.race([new Promise(ok => document.addEventListener('send-first', ok, { once: true })), new Promise(ok => setTimeout(ok, 10000))])
            await rename(); await drawing; if (!made) return location.assign(at('k-give').href); says('')
        }
        const file = made.file, ok = kept(), changed = async () => { await redraw(); says(who ? 'You are somebody else here by now. This is that key: press once more to give it.' : '') }
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
            if (!await ok) return await changed()
            try { await navigator.share({ files: [file], text: WORDS }); says('Shared. We cannot see whether it arrived. When they send you theirs, give it to Send here.', 'ok') }
            catch (x) { says(x.name === 'AbortError' ? '' : x.name === 'NotAllowedError' ? 'Your key is ready. Press once more to share it.' : 'Your browser did not share it, so the picture is saved. Send it from your chat.'); if (!['AbortError', 'NotAllowedError'].includes(x.name)) save(file) }
            return
        }
        if (navigator.clipboard?.write && globalThis.ClipboardItem) {
            let other = false
            try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': ok.then(yes => { if (yes) return file; other = true; throw new Error('another') }) })]); return says('The picture is copied. Paste it in your chat. We cannot see whether it was sent.', 'ok') }
            catch { const yes = await ok; if (other || !yes) return await changed() }
        } else if (!await ok) return await changed()
        save(file); says('The picture was not copied, so it is saved. Attach it in your chat.', 'ok')
    } catch (x) { says(x.message, 'error') } finally { busy = false }
}
const save = file => saveAs(file, file.name, 'image/png')

let typed = 0
const other = () => { const n = fits(at('k-name').value); return !!who && !!n && n !== who.name }
async function rename() {
    clearTimeout(typed); if (!other()) return
    const name = fits(at('k-name').value); made = null; says('')
    if (!who.id) await globalThis.sendFirst?.rename(name)
    else { const A = await import('./accounts.mjs'); if (A.current()?.id === who.id) { A.rename(who.id, name); await (await import('./api.js')).rebind(); globalThis.sendBar?.(name) } }
    await redraw()
}

async function anew() { const A = await import('./accounts.mjs'); try { localStorage.removeItem(DECLINED); if (localStorage.getItem(A.ACCOUNTS) === '[]') localStorage.removeItem(A.ACCOUNTS) } catch { /* no storage */ } location.reload() }

async function no() {
    if (!who) return
    const A = await import('./accounts.mjs'), a = A.current()
    if (a) {
        const S = await import('./identity-store.mjs'), more = a.drive || a.ends === 'tab' || A.names(localStorage, a.id).some(k => !k.endsWith('/' + A.LOOK)) || (await S.contactsIn(a.keys)).length || (await S.keysIn(a.keys)).length > 1
        if (more) return location.assign(`${LANG}/login/`)
        if (!sure('Delete this key from this browser? If you gave it to somebody, what they send you with it opens nowhere any more.')) return
        A.end(a.id); try { localStorage.setItem(DECLINED, '1') } catch { /* then for this page */ } globalThis.sendBar?.(null)
    } else globalThis.sendFirst?.decline()
    round++; who = made = drawing = null; const img = at('k-pic'); if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src); img.removeAttribute('src'); img.alt = ''; at('k-name').value = ''; none(); says('Deleted. No key is kept here.', 'ok')
}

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
    document.addEventListener('send-first', redraw); redraw()
}
const place = at('your-key')
if (place) new IntersectionObserver((seen, o) => { if (seen.some(x => x.isIntersecting)) { o.disconnect(); start() } }, { rootMargin: '600px' }).observe(place)

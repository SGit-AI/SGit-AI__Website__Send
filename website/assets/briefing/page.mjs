/* page.mjs: /briefing/ (Issues__Send #857). /open/, the box that sends and Messages show this page in a sandboxed frame, with an origin of its own, and hand the bytes of a
 * picture over (in-frame.mjs). The page can reach no server and no storage. read.mjs checks the picture, view.mjs shows it. */
import { read, BriefingError } from './read.mjs'
import { signerOf, numberOf } from './signers.mjs'
import { show } from './view.mjs'
import { TAKE, HERE, REPLY } from './words.mjs'
import { LINK } from './links.mjs'

// In the language of the browser or of the page around it, as in ../secret/start.mjs
let lang = /[?&]lang=(\w\w)\b/.exec(location.search)?.[1] ?? document.documentElement.dataset.personaLang
try { lang ??= localStorage['send.sgit.ai.lang'] } catch { /* no storage */ }
lang = (lang || navigator.language).slice(0, 2)
if (/^\w\w$/.test(lang) && document.querySelector(`[data-lang][lang="${lang}"]`)) import(`/assets/lang/${lang}/${document.body.dataset.page.slice(1, -1)}.mjs`).catch(() => {})

const $ = id => document.getElementById(id), says = $('b-says'), framed = window !== window.top
let round = 0
async function open(bytes, give = null, put = null) {
    const mine = ++round; says.classList.remove('error'); says.textContent = 'Checking the picture, in this browser…'; $('b-view').hidden = true
    try {
        const got = await read(bytes), name = signerOf(got.key), number = name ? '' : await numberOf(got.key); if (mine !== round) return
        await show($('b-view'), got, { name, number, give, put, leave: framed ? url => window.parent.postMessage({ what: LINK, url }, location.origin) : null }); if (mine !== round) return
        says.textContent = ''; $('b-door').hidden = true; $('b-view').hidden = false;          // the page around it puts the focus on this frame
    } catch (e) { if (mine !== round) return; says.classList.add('error'); says.textContent = e instanceof BriefingError ? e.message : 'This picture could not be shown.' }
}
// Only in a frame, and only from the page of ours around it. By itself this page opens nothing: there it would have the origin of the site, with its storage
if (framed) {
    document.documentElement.classList.add('b-framed'); $('b-door').hidden = true
    addEventListener('message', e => { if (e.source === window.parent && e.origin === location.origin && e.data?.what === TAKE && e.data.bytes instanceof ArrayBuffer && !(e.data.reply === true && e.data.words === true)) { if (['night', 'day'].includes(e.data.theme)) document.documentElement.dataset.theme = e.data.theme          // it cannot read the choice that this browser keeps
        const out = reply => window.parent.postMessage({ what: REPLY, reply }, location.origin); open(new Uint8Array(e.data.bytes), e.data.reply === true ? out : null, e.data.words === true ? out : null) } })
    window.parent.postMessage(HERE, location.origin)
}

/* briefing/page.mjs, with its comments: website/assets/briefing/page.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { read, BriefingError } from './read.mjs'
import { signerOf, numberOf } from './signers.mjs'
import { show } from './view.mjs'
import { TAKE, HERE, REPLY } from './words.mjs'
import { LINK } from './links.mjs'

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
        says.textContent = ''; $('b-door').hidden = true; $('b-view').hidden = false;
    } catch (e) { if (mine !== round) return; says.classList.add('error'); says.textContent = e instanceof BriefingError ? e.message : 'This picture could not be shown.' }
}
if (framed) {
    document.documentElement.classList.add('b-framed'); $('b-door').hidden = true
    addEventListener('message', e => { if (e.source === window.parent && e.origin === location.origin && e.data?.what === TAKE && e.data.bytes instanceof ArrayBuffer && !(e.data.reply === true && e.data.words === true)) { if (['night', 'day'].includes(e.data.theme)) document.documentElement.dataset.theme = e.data.theme
        const out = reply => window.parent.postMessage({ what: REPLY, reply }, location.origin); open(new Uint8Array(e.data.bytes), e.data.reply === true ? out : null, e.data.words === true ? out : null) } })
    window.parent.postMessage(HERE, location.origin)
}

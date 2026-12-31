/* app/clip.js, with its comments: website/assets/app/clip.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { onlyAddress, ADDRESS_SAYS } from '../secret/given.mjs'
export async function copied() {
    const files = []; let text = '', html = '', address = ''
    for (const it of await navigator.clipboard.read()) {
        const type = it.types.find(x => x.startsWith('image/'))
        if (type) files.push(new File([await it.getType(type)], 'pasted.' + type.split('/')[1], { type }))
        else {
            const read = async t => it.types.includes(t) ? (await it.getType(t)).text() : ''
            text += await read('text/plain'); html += await read('text/html').catch(() => ''); address += await read('text/uri-list').catch(() => '')
        }
    }
    return { files, text: files.length ? '' : text.trim(), address: !files.length && onlyAddress(html, text || address) }
}
const ours = text => { try { const u = new URL(text); return u.origin === location.origin && u.pathname === '/open/' && !!u.hash } catch { return false } }
export const NONE = 'There is no picture in what you copied. Take a screenshot of the picture, and choose the screenshot here. Or hold your finger on the picture and choose Copy, and press Paste once more.'
export const REFUSED = 'This browser did not let the page read what you copied. Take a screenshot of the picture, or save it, and choose that here.'

export async function paste(on) {
    let got; try { got = await copied() } catch { return on.current() && on.say(REFUSED) }
    if (!on.current()) return
    const sealed = got.text.replace(/\s+/g, '')
    if (got.files.length) on.files(got.files)
    else if (/^s\.[\w-]{40,}$/.test(sealed)) on.sealed(sealed)
    else if (ours(got.text)) on.link(got.text)
    else on.say(got.address ? ADDRESS_SAYS : NONE)
}

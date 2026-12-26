/* clip.js: what somebody copied, for "Paste picture" where people open one (Issues__Send #448). A phone has no Ctrl and V. It loads with the press, reads only then, and once.
 * paste(on): on.files(files) gets the pictures. Without one, on.sealed(text) gets our encrypted text and on.link(link) a link of ours. on.say(sentence) says what is wrong.
 * on.current() is false when something else was given in the meantime: then nothing happens. */
async function copied() {
    const files = []; let text = ''
    for (const it of await navigator.clipboard.read()) {
        const type = it.types.find(x => x.startsWith('image/'))
        if (type) files.push(new File([await it.getType(type)], 'pasted.' + type.split('/')[1], { type }))
        else if (it.types.includes('text/plain')) text += await (await it.getType('text/plain')).text()
    }
    return { files, text: files.length ? '' : text.trim() }
}
/** A link of ours to /open/ with something after the #. Not URL.canParse: a phone from before 2024 does not have it. */
const ours = text => { try { const u = new URL(text); return u.origin === location.origin && u.pathname === '/open/' && !!u.hash } catch { return false } }
const NONE = 'There is no picture in what you copied. In the chat, hold your finger on the picture and choose Copy. Then press Paste once more. Or save the picture there, and choose the saved one here.'
const REFUSED = 'This browser did not let the page read what you copied. Save the picture in the chat, and choose the saved one here.'

export async function paste(on) {
    let got; try { got = await copied() } catch { return on.current() && on.say(REFUSED) }
    if (!on.current()) return
    const sealed = got.text.replace(/\s+/g, '')
    if (got.files.length) on.files(got.files)
    else if (/^s\.[\w-]{40,}$/.test(sealed)) on.sealed(sealed)
    else if (ours(got.text)) on.link(got.text)
    else on.say(NONE)
}

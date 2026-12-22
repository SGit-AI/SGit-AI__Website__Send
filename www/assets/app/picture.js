/* picture.js: one picture that is given to the home page or to /send/ is looked at first (issues 209 and 222).
 *
 * Nothing is uploaded and nothing is kept here: the picture is read in this browser. When it is one of ours the person
 * goes on to /secret/, and gives the picture once more there. These pages have no strict policy, and /send/ keeps keys in the
 * browser, so they open no secret, and hand nothing over: whether the picture is ours is all that it takes from the reader. */
const IMAGE = /\.(png|jpe?g|webp|gif|heic|heif|avif|svg|tiff?|bmp)$/i
export const isPicture = file => file.type ? file.type.startsWith('image/') : IMAGE.test(file.name || '')

/** What the reader could not do, in words. Everything else it says means that it found nothing of ours. */
const UNSURE = {
    EDAMAGED: 'There is a code in this picture, but we could not read it.',
    ENEWER: 'This picture was made with a newer version of our page. Load this page again, and try once more.',
    ETWO: 'There is more than one secret in this picture. Choose the one picture that was sent to you.',
    EMORE: 'There is more than one code in this picture. If one is ours, choose the one picture that was sent to you.',
    ESLOW: 'It took too long to look for a secret in this picture.',
    ELARGE: 'This picture is too large for us to look for a secret in it.',
    EKIND: 'We cannot look for a secret in this kind of picture.',
    EBROKEN: 'This picture is not complete, so we could not look for a secret in it.',
}

/** { ours: true }, or { ours: false, text } with a sentence for the person. It never throws. */
export async function look(file) {
    try {
        const [{ loadPicture }, { readPicture }] = await Promise.all([import('../secret/picture.mjs'), import('../secret/kinds/index.mjs')])
        const picture = await loadPicture(file)
        try { await readPicture(picture) } finally { picture.close() }
        return { ours: true }
    } catch (e) {
        return { ours: false, text: UNSURE[e.code] || (/^E/.test(e.code || '') ? 'This is not one of our pictures: we found no secret in it.' : 'We could not look for a secret in this picture.') }
    }
}

export const OURS = 'This is one of our pictures, with a secret in it. It opens on a page of its own, which keeps nothing. Give it the picture once more there: this page did not keep it, and does not pass it on.'
export const TO_SECRET = ['Go to the page that opens it', () => { location.href = '/secret/#again' }]

/** Asks in `box` what to do with a picture. actions: [label, what to do]. The first is the main button. */
export function ask(box, text, actions) {
    const p = document.createElement('p'), row = document.createElement('p')
    p.textContent = text
    row.className = 'row-actions'
    actions.forEach(([label, act], i) => {
        const b = document.createElement('button')
        b.type = 'button'; b.className = i ? 'btn secondary' : 'btn'; b.textContent = label
        b.addEventListener('click', act)
        row.append(b)
    })
    box.replaceChildren(p, ...(actions.length ? [row] : []))
}

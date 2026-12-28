/* example.js: /open/?example=<name>, a link of /examples/ (Issues__Send #493). It gets the picture, from the site or from the public vault with the examples, and gives it to the page as if
 * somebody had chosen it. A picture that is not the one on our list is not opened: whoever can write to the vault cannot change what this page shows. */
import { status } from './ui.js'
import { filesIn } from '../secret/given.mjs'
import { KEY, SUMS, MESSAGES, CLOSED } from './example-list.js'
/** A card of another page, whole in the site: the one at the end of /learn/letters/ (#571). */
const CARDS = { letters: '/assets/letters/open-this-one.webp' }

async function whole(id, send, endpoint) {
    await send.vault.ready(); const vault = await send.vault.openReadOnly(send.vault.client({ endpoint }), KEY), bytes = await send.vault.readFile(vault, '/', `${id}.png`)
    if ([...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('') !== SUMS[id]) throw new Error('another picture')
    return [new File([bytes], 'example.png', { type: 'image/png' })]
}
export async function example({ send, endpoint, line, open }) {
    const id = new URLSearchParams(location.search).get('example'), message = [...MESSAGES, ...CLOSED].includes(id) ? `/assets/examples/${id}.webp` : Object.hasOwn(CARDS, id) && CARDS[id]; if (!message && !Object.hasOwn(SUMS, id)) return status(line, 'There is no example with that name. They are all on the page Examples.', 'error')
    status(line, 'Getting the example…')
    try { const files = await (message ? filesIn({ files: [], images: [location.origin + message] }) : whole(id, send, endpoint)); if (!files.length) throw new Error('nothing came'); open(files) } catch { status(line, 'The example did not come. Load the page again.', 'error') }
}

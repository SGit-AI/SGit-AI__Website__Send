/* vault-files.js: files of a page that are in a public vault, because they are large: /admin/media/ (Issues__Send #501), /examples/ (#493) and /learn/letters/ (#571). The page has the read key and the
 * SHA-256 of each file. Only the file that our list has comes out: whoever can write to the vault cannot change what a page shows or hands out (security, round 127). */
import { ofFile, serverSaidNo } from './ui.js'

const TYPES = { mp4: 'video/mp4', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', zip: 'application/zip', txt: 'text/plain' }
export const typeOf = f => TYPES[f.split('.').at(-1)] ?? 'application/octet-stream'

/** box: the element with data-key and data-sums. Gives file(name): the bytes, once each. Nothing is asked of a server before the first file. */
export function vaultFiles(box) {
    const got = new Map(), folders = new Map(); let vault = null
    const open = () => vault ??= (async () => {
        const { loadApi, settings, DEFAULT_ENDPOINT } = await import('./api.js')          // only after a press: the page needs nothing of the API before
        const send = await loadApi(), { endpoint } = settings(send); await send.vault.ready()
        try { return { read: send.vault.readFile, load: send.vault.ensureLoaded, v: await send.vault.openReadOnly(send.vault.client({ endpoint }), box.dataset.key) } } catch (e) { throw endpoint === DEFAULT_ENDPOINT ? e : new Error(`these files are on ${new URL(DEFAULT_ENDPOINT).host}, and Settings has another server`) }
    })().catch(e => { vault = null; throw e })
    async function right(f, bytes) {
        const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('')
        if (sum !== JSON.parse(box.dataset.sums)[f]) throw new Error('the file in the vault is not the one on our list, so it is not shown')
        return bytes
    }
    /** The list of a folder first, once: two files asked for at the same moment, while it still came, gave "File not found" for the second. */
    const folder = ({ load, v }, dir) => { if (!folders.has(dir)) folders.set(dir, load(v, dir).catch(e => { folders.delete(dir); throw e })); return folders.get(dir) }
    /** What the server says when it refuses is not for a person (#572). whole: these words stand alone, and a page puts none of its own around them. */
    const plain = (e, size) => ofFile(e, size).code === 'ELARGEFILE' ? Object.assign(new Error('This file did not come: the place where large files are kept did not give it. Smaller files still work. Try again later.'), { whole: true }) : serverSaidNo(e) ? new Error('the server did not give it') : e
    async function bytes(f) {
        let size = 0
        try {
            const at = await open(), cut = f.lastIndexOf('/'), dir = '/' + f.slice(0, cut), name = f.slice(cut + 1); await folder(at, dir); size = at.v.listFolder(dir)?.find(x => x.name === name)?.size ?? 0
            return new Blob([await right(f, await at.read(at.v, dir, name))], { type: typeOf(f) })
        } catch (e) { throw plain(e, size) }
    }
    return f => { if (!got.has(f)) got.set(f, bytes(f).catch(e => { got.delete(f); throw e })); return got.get(f) }
}

/* trouble.mjs: a place for files that goes wrong when it is told to, for the tests and for a page that is tried out (Issues__Send #508). It goes around a real place, by default the one in memory.
 *   const { place, o } = trouble({ id: 'far' })      o.signedOut, o.offline, o.never (it never answers), o.slow (milliseconds), o.breaks: { write: 2 } (the second write from now on fails, once) */
import { browserPlace } from '../../website/assets/app/place-browser.mjs'
import { PlaceFault } from '../../website/assets/app/place-fault.mjs'

export function trouble({ id = 'memory', sealed, inner = browserPlace({ db: null, id, sealed }) } = {}) {
    const o = { signedOut: false, offline: false, never: false, slow: 0, breaks: {} }
    async function first(call) {
        if (o.never) await new Promise(() => {})
        if (o.slow) await new Promise(ok => setTimeout(ok, o.slow))
        if (o.signedOut) throw new PlaceFault('ESIGNEDOUT'); if (o.offline) throw new PlaceFault('EOFFLINE')
        if (o.breaks[call] && !--o.breaks[call]) throw new PlaceFault('EOFFLINE')
    }
    const place = { ...inner, can: () => ({ ...inner.can(), write: !o.signedOut }), async * list(a) { await first('list'); yield* inner.list(a) } }
    for (const call of ['room', 'newId', 'write', 'read', 'replace', 'bin', 'remove']) place[call] = async (...a) => { await first(call); return inner[call](...a) }
    return { place, o }
}

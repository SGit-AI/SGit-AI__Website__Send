/* place-fault.mjs: the one error that a place for files gives (Issues__Send #508).
 *   code   ENOTFOUND, ECHANGED, ESIGNEDOUT, EOFFLINE, ENOKEY, EROOM, ETOOLARGE, ECANNOT, EABORT, EBUSY (after: seconds to wait, when the place says it), EDAMAGED
 *   words  a sentence for the person, or ''. The page has its own for each code */
export class PlaceFault extends Error {
    constructor(code, words = '', more = {}) { super(words || code); this.name = 'PlaceFault'; this.code = code; this.words = words; Object.assign(this, more) }
}
export const no = (code, words, more) => { throw new PlaceFault(code, words, more) }
/** Also a fault of a place that has a class of its own: the code is what counts. */
export const codeOf = e => typeof e?.code === 'string' && /^E[A-Z]+$/.test(e.code) ? e.code : e?.name === 'AbortError' ? 'EABORT' : e?.name === 'QuotaExceededError' ? 'EROOM' : 'ECANNOT'
export const faultOf = e => e instanceof PlaceFault ? e : new PlaceFault(codeOf(e), typeof e?.words === 'string' ? e.words : '', e?.after > 0 ? { after: e.after } : {})

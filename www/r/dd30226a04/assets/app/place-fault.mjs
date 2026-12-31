/* app/place-fault.mjs, with its comments: website/assets/app/place-fault.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export class PlaceFault extends Error {
    constructor(code, words = '', more = {}) { super(words || code); this.name = 'PlaceFault'; this.code = code; this.words = words; Object.assign(this, more) }
}
export const no = (code, words, more) => { throw new PlaceFault(code, words, more) }
export const codeOf = e => typeof e?.code === 'string' && /^E[A-Z]+$/.test(e.code) ? e.code : e?.name === 'AbortError' ? 'EABORT' : e?.name === 'QuotaExceededError' ? 'EROOM' : 'ECANNOT'
export const faultOf = e => e instanceof PlaceFault ? e : new PlaceFault(codeOf(e), typeof e?.words === 'string' ? e.words : '', e?.after > 0 ? { after: e.after } : {})

/* count.js: the steps send.sgit.ai counts (Issues__Send #206). A step is a name and at most one band; never a name of a
 * file, a link, a key, an id or anything a person typed. sg-obs.js refuses free text, and this file keeps the bands
 * coarse. Nothing is sent where sg-obs.js is not loaded (the strict pages), on other hosts, or when it is switched off. */
export const STEPS = ['file.sent', 'share.opened', 'secret.made', 'secret.opened']

/** The size of what was sent, in five bands. */
export function sizeBand(bytes) {
    const mb = 1024 * 1024
    if (!(bytes >= 0)) return 'unknown'
    return bytes < mb ? 'under-1mb' : bytes < 10 * mb ? '1mb-10mb' : bytes < 100 * mb ? '10mb-100mb' : bytes < 1024 * mb ? '100mb-1gb' : 'over-1gb'
}

/** Counts one step. Never throws: counting must not break the page. */
export function count(step, band) {
    try { return STEPS.includes(step) && window.SGObs ? window.SGObs.event(step, band) : false } catch { return false }
}

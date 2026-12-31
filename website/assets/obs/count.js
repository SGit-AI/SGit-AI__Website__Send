// count.js (#206): a step is a name and at most one coarse band; never a file, a link, a key, an id or a person's words
export const STEPS = ['file.sent', 'share.opened', 'secret.made', 'secret.opened', 'secret.read', 'picture.unread', 'next.pressed', 'code.missing']          // secret.read: one of our pictures was read; picture.unread: a picture given to be opened, with nothing of ours found (#574); next.pressed: the one next step of /open/ was pressed, and nothing about what was opened (#606); code.missing: a part of our own code did not load, missing.js (#528)

export function sizeBand(bytes) {
    const mb = 1024 * 1024
    if (!(bytes >= 0)) return 'unknown'
    return bytes < mb ? 'under-1mb' : bytes < 10 * mb ? '1mb-10mb' : bytes < 100 * mb ? '10mb-100mb' : bytes < 1024 * mb ? '100mb-1gb' : 'over-1gb'
}

export function count(step, band) {
    try { return STEPS.includes(step) && window.SGObs ? window.SGObs.event(step, band) : false } catch { return false }
}

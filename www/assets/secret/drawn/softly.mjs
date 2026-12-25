/* softly.mjs: long work in small pieces, so that a page answers a key or a press in between (issue 406). The work is a generator that says `yield` where it can wait.
 *   atOnce(work)            all of it, without a stop
 *   softly(work, goOn)      a stop whenever it has worked for 8 milliseconds. When goOn() says no after a stop, the work is thrown away and the answer is null */
export function atOnce(work) { let r; do r = work.next(); while (!r.done); return r.value }

const waiting = []; let line                              // a timer waits for 4 milliseconds or more each time, and this does not
export function breath() {
    if (!line) { line = new MessageChannel(); line.port1.onmessage = () => waiting.shift()?.() }
    return new Promise(ok => { waiting.push(ok); line.port2.postMessage(0) })
}

export async function softly(work, goOn = () => true, most = 8) {
    for (let since = performance.now(); ;) {
        const r = work.next(); if (r.done) return r.value
        if (performance.now() - since < most) continue
        await breath(); if (!goOn()) return null
        since = performance.now()
    }
}

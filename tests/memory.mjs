/* memory.mjs: a test that takes too much memory is stopped, and is red with a line that says so. Before, it took the whole machine with it: GitHub shut the machine down in the middle, no test
 * was named, and the tests behind it on that machine never ran (run 52952305278, 31 December 2026). Only the processes of node count here, and not the browser. */
import { execFile } from 'node:child_process'
const GB = 1024 ** 3
export const MOST = 3 * GB
/** Looks every second at the process group of a test, and calls tell(how much) once when its node processes hold more than `most`. Gives a function that ends the looking. */
export function watch(group, tell, most = MOST) {
    let busy = false; const off = () => clearInterval(clock)
    const clock = setInterval(() => {
        if (busy) return; busy = true
        execFile('ps', ['-e', '-o', 'pgid=,rss=,comm='], { maxBuffer: 1e8 }, (e, out) => {
            busy = false; if (e || !clock) return
            const held = out.split('\n').map(l => l.trim().split(/\s+/)).filter(([g, , name]) => Number(g) === group && /(^|\/)node/.test(name ?? '')).reduce((n, [, kb]) => n + kb * 1024, 0)
            if (held > most) { off(); tell(`${(held / GB).toFixed(1)} GB`) }
        })
    }, 1000)
    return off
}

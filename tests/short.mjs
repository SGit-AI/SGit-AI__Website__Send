/* short.mjs: two long runs of bytes that differ make a short failure. node:assert writes out the difference of the two, value by value: for two pictures of 200 KB
 * that takes more than ten gigabytes, the machine ends the process, and nobody sees which test was red (cl-1.send.qa, 31 December 2026). What is equal and what is not stays exactly as it was. */
import assert from 'node:assert/strict'
const LONG = 4096, bytes = x => x instanceof Uint8Array && x.length > LONG
for (const how of ['deepEqual', 'deepStrictEqual']) {
    const was = assert[how]
    assert[how] = function (a, b, message) {
        if (!bytes(a) || !bytes(b)) return was.call(this, a, b, message)
        const x = Buffer.from(a.buffer, a.byteOffset, a.length), y = Buffer.from(b.buffer, b.byteOffset, b.length); if (x.equals(y)) return was.call(this, a, b, message)
        if (message instanceof Error) throw message
        let i = 0; while (x[i] === y[i]) i++
        throw new assert.AssertionError({ message: `${message ? message + ': ' : ''}${a.length} and ${b.length} bytes, and they differ from byte ${i} on`, operator: 'the same bytes', stackStartFn: assert[how] })
    }
}

/* ticker-worker.js: the timer of sg-capture's startBackgroundSafeTicker, as a file of this site in place of a worker made from a string (Issues__Send
 * #416, security round 118). A timer in a worker is not slowed down when the tab is hidden, so the drawing of a recording goes on. */
onmessage = e => { const every = Math.max(4, Math.min(1000, Number(e.data) || 33)); setInterval(() => postMessage(0), every) }

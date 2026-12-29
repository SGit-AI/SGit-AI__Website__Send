/* made-up-name.mjs: a made-up name for a persona or a card, from two short lists (Issues__Send #605, #843). Out of swap.js, so that a page
 * that only needs a name loads 200 bytes and not the swap. */
const FIRST = ['Quiet', 'Bright', 'Calm', 'Swift', 'Gentle', 'Brave', 'Clever', 'Merry', 'Steady', 'Sunny', 'Silver', 'Golden', 'Little', 'Kind', 'Lucky', 'Patient']
const SECOND = ['Heron', 'Otter', 'Wren', 'Badger', 'Falcon', 'Lark', 'Hare', 'Robin', 'Finch', 'Puffin', 'Marten', 'Swallow', 'Plover', 'Kestrel', 'Beaver', 'Owl']
const pick = list => list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length]
export const madeUpName = () => `${pick(FIRST)} ${pick(SECOND)}`

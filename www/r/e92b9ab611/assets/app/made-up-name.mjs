/* app/made-up-name.mjs, with its comments: website/assets/app/made-up-name.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const FIRST = ['Quiet', 'Bright', 'Calm', 'Swift', 'Gentle', 'Brave', 'Clever', 'Merry', 'Steady', 'Sunny', 'Silver', 'Golden', 'Little', 'Kind', 'Lucky', 'Patient']
const SECOND = ['Heron', 'Otter', 'Wren', 'Badger', 'Falcon', 'Lark', 'Hare', 'Robin', 'Finch', 'Puffin', 'Marten', 'Swallow', 'Plover', 'Kestrel', 'Beaver', 'Owl']
const pick = list => list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length]
export const madeUpName = () => `${pick(FIRST)} ${pick(SECOND)}`

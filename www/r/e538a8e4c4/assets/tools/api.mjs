/* api.mjs: the one place where the tools load the Send API from. The release is the one that tools/api.json pins, the gate checks
 * each address here, and the browser checks each file against its hash. There is no other release for developers: what is kept in a browser cannot change a tool. */
export * as keys from 'https://api.send.sgit.ai/v0.1.3/send/send-keys.js'
export { randomWords } from 'https://api.send.sgit.ai/v0.1.3/send/send-friendly.js'
export { WORD_COUNT } from 'https://api.send.sgit.ai/v0.1.3/send/send-words.js'

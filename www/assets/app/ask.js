/* ask.js: /use-cases/ask-for-a-secret/. The person's own key, exactly as on /keys/ (mykey.js), with a message to send. The box
 * around it says on which page the other person gives the picture (data-page) and what the message says (data-message). It talks to no server. */
import { loadApi } from './api.js'
import { $ } from './ui.js'
import { myKey } from './mykey.js'

const { page, message } = $('.job').dataset
myKey({ send: await loadApi(), box: $('#my-key'), job: { page, message } })

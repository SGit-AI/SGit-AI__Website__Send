/* app/ask.js, with its comments: website/assets/app/ask.js of github.com/SGit-AI/SGit-AI__Website__Send */
import { loadApi } from './api.js'
import { $ } from './ui.js'
import { myKey } from './mykey.js'

const { page, message } = $('.job').dataset
myKey({ send: await loadApi(), box: $('#my-key'), job: { page, message } })

/* app/personas-in-drive.mjs, with its comments: website/assets/app/personas-in-drive.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { GOOGLE } from './google-config.js'

export const personasInDrive = () => !!GOOGLE.clientId && GOOGLE.identities === true

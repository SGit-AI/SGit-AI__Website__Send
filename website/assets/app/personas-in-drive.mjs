/* personas-in-drive.mjs: may a persona be kept in Google Drive here (Issues__Send #605 piece E)? One switch, identities in google-config.js. */
import { GOOGLE } from './google-config.js'

export const personasInDrive = () => !!GOOGLE.clientId && GOOGLE.identities === true

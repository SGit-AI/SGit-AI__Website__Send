/* personas-in-drive.mjs: may a persona be kept in Google Drive here (Issues__Send #605 piece E)? 'trial' in google-config.js is only in a browser where /login/drive/trial/ switched it on, for Dinis Cruz
 * (29 December 2026). true is everybody; false is off, also there. */
import { GOOGLE } from './google-config.js'

/** The trial of personas in Google Drive, in this browser: a mark that /login/drive/trial/ sets and takes away. It protects nothing, and the page says so: it only keeps the choice away from everybody who was not asked. */
export const TRIAL = 'send.sgit.ai.trial.persona-drive'
export const personasInDrive = () => { if (!GOOGLE.clientId) return false; if (GOOGLE.identities !== 'trial') return GOOGLE.identities === true; try { return localStorage.getItem(TRIAL) === 'yes' } catch { return false } }

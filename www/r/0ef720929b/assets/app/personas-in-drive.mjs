/* app/personas-in-drive.mjs, with its comments: website/assets/app/personas-in-drive.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { GOOGLE } from './google-config.js'

export const TRIAL = 'send.sgit.ai.trial.persona-drive'
export const personasInDrive = () => { if (!GOOGLE.clientId) return false; if (GOOGLE.identities !== 'trial') return GOOGLE.identities === true; try { return localStorage.getItem(TRIAL) === 'yes' } catch { return false } }

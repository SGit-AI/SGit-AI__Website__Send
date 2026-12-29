/* secret/pair-card.mjs, with its comments: website/assets/secret/pair-card.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { drawMessage, messageDrawing, cardAlt } from './message-card.mjs'
import { DRAWINGS } from './drawn/index.mjs'

const BOTH = 'Open both pictures at send.sgit.ai/open/'
const ofKey = drawing => { const [first, ...rest] = DRAWINGS[drawing ?? 0].says; return [first.replace(/ (is|are) the (message|data)\./, ' $1 the key.'), ...rest] }
export function halfWords({ kind, mark, drawing }) {
    if (kind === 'part') return { title: 'Encrypted data', who: `It needs its key: a second picture, pair ${mark}. The two go by two different ways.`, alarm: false, how: BOTH }
    if (kind === 'key') return { title: 'The key', who: `It opens the picture of pair ${mark}, and nothing else. Send it another way than the data.`, alarm: false, how: BOTH, says: ofKey(drawing) }
    return { title: 'Data and key', who: 'Whoever has this picture can open it.', alarm: true }
}
export const drawHalf = (canvas, { kind, mark, bytes, until, artwork }) => drawMessage(canvas, { bytes, opens: 'open', until, artwork, ...halfWords({ kind, mark, drawing: artwork?.drawing }) })
export const keyMood = ({ drawing = 0, mood = 0 } = {}) => { const moods = DRAWINGS[drawing].moods, i = moods.findIndex(m => m.night !== moods[mood].night); return i < 0 ? mood : i }
export const halfDrawing = (canvas, { kind, mark, ...all }) => messageDrawing(canvas, { ...all, opens: 'open', ...halfWords({ kind, mark, drawing: all.artwork?.drawing }) })
export const halfAlt = ({ kind, mark, until, artwork }) => cardAlt({ opens: 'open', until, artwork, ...halfWords({ kind, mark, drawing: artwork?.drawing }) })

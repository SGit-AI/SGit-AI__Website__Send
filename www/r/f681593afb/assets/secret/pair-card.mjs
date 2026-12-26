/* secret/pair-card.mjs, with its comments: website/assets/secret/pair-card.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { drawMessage, messageDrawing, cardAlt } from './message-card.mjs'

export function halfWords({ kind, mark }) {
    if (kind === 'part') return { title: 'Encrypted data', who: `It needs its key: a second picture, pair ${mark}. The two go by two different ways.`, alarm: false }
    if (kind === 'key') return { title: 'The key', who: `It opens the picture of pair ${mark}, and nothing else. Send it another way than the data.`, alarm: false }
    return { title: 'Data and key', who: 'Whoever has this picture can open it.', alarm: true }
}
export const drawHalf = (canvas, { kind, mark, bytes, until, artwork }) => drawMessage(canvas, { bytes, opens: 'open', until, artwork, ...halfWords({ kind, mark }) })
export const halfDrawing = (canvas, { kind, mark, ...all }) => messageDrawing(canvas, { ...all, opens: 'open', ...halfWords({ kind, mark }) })
export const halfAlt = ({ kind, mark, until, artwork }) => cardAlt({ opens: 'open', until, artwork, ...halfWords({ kind, mark }) })

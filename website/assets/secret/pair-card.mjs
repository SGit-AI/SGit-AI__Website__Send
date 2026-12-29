/* pair-card.mjs: what the two pictures of a pair, and the one with everything, say on themselves (Issues__Send #522). One function draws a
 * half, so that the look that Dinis chose (Beacon, #539: one drawing, torn in two, a colour for each part) can take its place without the
 * rest changing. Until then each half is today's card with the words of its part; alarm: a picture that opens alone says so in its colour.
 *
 *   halfWords({ kind: 'part' | 'key' | 'whole', mark })   what the card says, for the picture and for somebody who cannot see it
 *   drawHalf(canvas, { kind, mark, bytes, until, artwork }) */
import { drawMessage, messageDrawing, cardAlt } from './message-card.mjs'
import { DRAWINGS } from './drawn/index.mjs'

const BOTH = 'Open both pictures at send.sgit.ai/open/'
/** The lines of the drawing about where its marks are, said of the key: "The ring is the key." */
const ofKey = drawing => { const [first, ...rest] = DRAWINGS[drawing ?? 0].says; return [first.replace(/ (is|are) the (message|data)\./, ' $1 the key.'), ...rest] }
export function halfWords({ kind, mark, drawing }) {
    if (kind === 'part') return { title: 'Encrypted data', who: `It needs its key: a second picture, pair ${mark}. The two go by two different ways.`, alarm: false, how: BOTH }
    if (kind === 'key') return { title: 'The key', who: `It opens the picture of pair ${mark}, and nothing else. Send it another way than the data.`, alarm: false, how: BOTH, says: ofKey(drawing) }
    return { title: 'Data and key', who: 'Whoever has this picture can open it.', alarm: true }
}
export const drawHalf = (canvas, { kind, mark, bytes, until, artwork }) => drawMessage(canvas, { bytes, opens: 'open', until, artwork, ...halfWords({ kind, mark, drawing: artwork?.drawing }) })
/** The colours of the key: a mood of the same drawing with the other ground, light where the data is dark (Dinis, 26 Dec: a colour scheme for each), until Beacon (#539). */
export const keyMood = ({ drawing = 0, mood = 0 } = {}) => { const moods = DRAWINGS[drawing].moods, i = moods.findIndex(m => m.night !== moods[mood].night); return i < 0 ? mood : i }
/** The same, in pieces for live.mjs (drawn/softly.mjs). all: what live.mjs gives a drawing; its title gives way to the words of the half. */
export const halfDrawing = (canvas, { kind, mark, ...all }) => messageDrawing(canvas, { ...all, opens: 'open', ...halfWords({ kind, mark, drawing: all.artwork?.drawing }) })
export const halfAlt = ({ kind, mark, until, artwork }) => cardAlt({ opens: 'open', until, artwork, ...halfWords({ kind, mark, drawing: artwork?.drawing }) })

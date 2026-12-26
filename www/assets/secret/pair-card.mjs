/* pair-card.mjs: what the two pictures of a pair, and the one with everything, say on themselves (Issues__Send #522). One function draws a
 * half, so that the look that Dinis chose (Beacon, #539: one drawing, torn in two, a colour for each part) can take its place without the
 * rest changing. Until then each half is today's card with the words of its part; alarm: a picture that opens alone says so in its colour.
 *
 *   halfWords({ kind: 'part' | 'key' | 'whole', mark })   what the card says, for the picture and for somebody who cannot see it
 *   drawHalf(canvas, { kind, mark, bytes, until, artwork }) */
import { drawMessage, messageDrawing, cardAlt } from './message-card.mjs'

export function halfWords({ kind, mark }) {
    if (kind === 'part') return { title: 'Encrypted data', who: `It needs its key: a second picture, pair ${mark}. The two go by two different ways.`, alarm: false }
    if (kind === 'key') return { title: 'The key', who: `It opens the picture of pair ${mark}, and nothing else. Send it another way than the data.`, alarm: false }
    return { title: 'Data and key', who: 'Whoever has this picture can open it.', alarm: true }
}
export const drawHalf = (canvas, { kind, mark, bytes, until, artwork }) => drawMessage(canvas, { bytes, opens: 'open', until, artwork, ...halfWords({ kind, mark }) })
/** The same, in pieces for live.mjs (drawn/softly.mjs). all: what live.mjs gives a drawing; its title gives way to the words of the half. */
export const halfDrawing = (canvas, { kind, mark, ...all }) => messageDrawing(canvas, { ...all, opens: 'open', ...halfWords({ kind, mark }) })
export const halfAlt = ({ kind, mark, until, artwork }) => cardAlt({ opens: 'open', until, artwork, ...halfWords({ kind, mark }) })

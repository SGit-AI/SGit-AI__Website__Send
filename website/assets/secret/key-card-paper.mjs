/* key-card-paper.mjs: the pictures of a key card, version 2, and of the answer to one (Issues__Send #410). The same lock as the picture of a
 * public key (papers.mjs), with other words. The card's bytes are key-card.mjs's, after the mark "card." or "answer.". The name on the card is
 * what its owner calls themselves: a page that reads one says "calls themselves" until the two people compared. */
import { drawCard } from './drawn/engine.mjs'
import { KEY_DRAWING } from './drawn/index.mjs'

const cardWords = ({ name, compare }) => ({ title: name, who: 'Here is my key. Send me yours.', how: 'Open this picture at send.sgit.ai', note: compare ? `To compare: ${compare}` : '', mono: true, until: 'It opens nothing. Answer it with your key.' })
const answerWords = () => ({ title: 'An answer, with a key', who: 'For the one who asked. Only their key opens it.', how: 'Drop it on send.sgit.ai, where you asked', note: '', until: 'It is encrypted for one person.' })
/** name: what its owner calls themselves. compare: the text to compare, over both keys. */
export const drawKeyCard = (canvas, { bytes, name, compare }) => drawCard(canvas, { bytes, drawing: KEY_DRAWING, words: cardWords({ name, compare }) })
export const drawAnswer = (canvas, { bytes }) => drawCard(canvas, { bytes, drawing: KEY_DRAWING, words: answerWords() })
/** The same for somebody who cannot see it. */
export const cardAlt = ({ answer = false, name = '', compare = '' }) => { const w = answer ? answerWords() : cardWords({ name, compare }); return `The picture of a key card: a light card with a drawing, ${KEY_DRAWING.alt}. It says: ${w.title}. ${w.who} ${w.how}. ${w.note ? w.note + '. ' : ''}${w.until}` }

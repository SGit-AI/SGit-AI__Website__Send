/* key-card-paper.mjs: the pictures of a key card, version 2, and of the answer to one (Issues__Send #410). The same lock as the picture of a
 * public key (papers.mjs), with other words. The card's bytes are key-card.mjs's, after the mark "card." or "answer.". The name on the card is
 * what its owner calls themselves: a page that reads one says "calls themselves" until the two people compared. */
import { drawCard, own } from './drawn/engine.mjs'
import { KEY_DRAWING, DRAWINGS } from './drawn/index.mjs'
/** The answer is encrypted for one person, so it does not look like a key: the helix in its dark mood, beside the light open lock of a card. */
const ANSWER_DRAWING = DRAWINGS.find(d => d.id === 'helix'), ANSWER_MOOD = 0

/** No number to compare on it (Dinis, issue 649): it was the text of one card, another one than the number that the two compare, and three of three people asked which one counts. */
const cardWords = ({ name }) => ({ ...own({ who: 'Here is my key. Send me yours.', how: 'Open this picture at send.sgit.ai', note: '', until: 'It opens nothing. Answer it with your key.', says: KEY_DRAWING.says }), title: name })
const answerWords = () => own({ title: 'An answer, with a key', who: 'For the one who asked. Only their key opens it.', how: 'Drop it on send.sgit.ai, where you asked', note: '', until: 'It is encrypted for one person.', says: ANSWER_DRAWING.says })
/** name: what its owner calls themselves. */
export const drawKeyCard = (canvas, { bytes, name }) => drawCard(canvas, { bytes, drawing: KEY_DRAWING, words: cardWords({ name }) })
export const drawAnswer = (canvas, { bytes }) => drawCard(canvas, { bytes, drawing: ANSWER_DRAWING, mood: ANSWER_MOOD, words: answerWords() })
/** The same for somebody who cannot see it. */
export const cardAlt = ({ answer = false, name = '' }) => { const w = answer ? answerWords() : cardWords({ name }); return `${answer ? `The picture of an answer to a key card: a dark card with a drawing, ${ANSWER_DRAWING.alt}` : `The picture of a key card: a light card with a drawing, ${KEY_DRAWING.alt}`}. It says: ${w.title}. ${w.who} ${w.how}. ${w.note ? w.note + '. ' : ''}${w.until}` }

/* secret/key-card-paper.mjs, with its comments: website/assets/secret/key-card-paper.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { drawCard } from './drawn/engine.mjs'
import { KEY_DRAWING, DRAWINGS } from './drawn/index.mjs'
const ANSWER_DRAWING = DRAWINGS.find(d => d.id === 'helix'), ANSWER_MOOD = 0

const cardWords = ({ name, compare }) => ({ title: name, who: 'Here is my key. Send me yours.', how: 'Open this picture at send.sgit.ai', note: compare ? `To compare: ${compare}` : '', mono: true, until: 'It opens nothing. Answer it with your key.' })
const answerWords = () => ({ title: 'An answer, with a key', who: 'For the one who asked. Only their key opens it.', how: 'Drop it on send.sgit.ai, where you asked', note: '', until: 'It is encrypted for one person.' })
export const drawKeyCard = (canvas, { bytes, name, compare }) => drawCard(canvas, { bytes, drawing: KEY_DRAWING, words: cardWords({ name, compare }) })
export const drawAnswer = (canvas, { bytes }) => drawCard(canvas, { bytes, drawing: ANSWER_DRAWING, mood: ANSWER_MOOD, words: answerWords() })
export const cardAlt = ({ answer = false, name = '', compare = '' }) => { const w = answer ? answerWords() : cardWords({ name, compare }); return `${answer ? `The picture of an answer to a key card: a dark card with a drawing, ${ANSWER_DRAWING.alt}` : `The picture of a key card: a light card with a drawing, ${KEY_DRAWING.alt}`}. It says: ${w.title}. ${w.who} ${w.how}. ${w.note ? w.note + '. ' : ''}${w.until}` }

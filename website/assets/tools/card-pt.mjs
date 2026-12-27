/* card-pt.mjs: a card in Portuguese of Portugal, for the card creator (Issues__Send #554). The words that stand on the picture, the occasions, and the line to send with it.
 * The next language is a file like this one, and a line in LANGUAGES of cards.mjs. */
import { drawing } from '../secret/drawn/engine.mjs'
import { DRAWINGS } from '../secret/drawn/index.mjs'

export const TITLE = 'Uma mensagem para ti', FILE = 'um-cartao-para-ti.png'
export const EVENTS = [
    ['Ano Novo', 'Feliz Ano Novo!', 'liftoff', 0, 'Que o ano novo te traga coisas boas.'],
    ['Aniversário', 'Feliz aniversário!', 'balloon', 0, 'Que tenhas um dia lindo, e come uma fatia de bolo por mim.'],
    ['Parabéns', 'Parabéns!', 'blossom', 0, 'Conseguiste! Estou muito feliz por ti.'],
    ['Agradecer', 'Um grande obrigado!', 'monarch', 0, 'Um grande obrigado. Foi muito importante para mim.'],
    ['Boa sorte', 'Boa sorte!', 'alpine', 0, 'Vai correr bem. Estou a pensar em ti.'],
    ['As minhas palavras', TITLE, 'saturn', 0, ''],
]
export const line = title => `${title} Há uma mensagem dentro desta imagem. Guarda-a, e abre-a aqui: https://send.sgit.ai/open/`
export const WORDS = { who: 'Quem tiver esta imagem consegue lê-la.', how: 'Abre esta imagem em send.sgit.ai/open/', note: 'Não sabes quem te enviou isto? Liga primeiro a essa pessoa.', until: 'Não tem data de fim. Beta.' }
/** Beside the four colours: where the message starts in each drawing. A drawing that is not here keeps its own words. */
export const SAYS = {
    saturn: ['O anel é a mensagem. Começa atrás do planeta,', 'como os ponteiros do relógio, de dentro para fora.'],
    monarch: ['As asas são a mensagem. Primeiro a direita,', 'campo a campo, do corpo para a borda.'],
    alpine: ['O lago é a mensagem. Começa ao longe,', 'cada linha da esquerda para a direita.'],
    liftoff: ['A nuvem é a mensagem. Começa debaixo do', 'foguetão, cada linha da esquerda para a direita.'],
    blossom: ['As pétalas são a mensagem. Começa em cima, como', 'os ponteiros do relógio, cada uma do centro para fora.'],
    helix: ['As fitas são a mensagem. Começa em cima, à', 'esquerda, parte a parte, uma fita e depois a outra.'],
    balloon: ['O balão é a mensagem. Gomo a gomo, a partir', 'da esquerda, cada um de cima para baixo.'],
}
const art = what => { const d = DRAWINGS[what.artwork?.drawing ?? 0]; return { ...d, says: SAYS[d.id] ?? d.says } }
/** What live.mjs needs to make this card. took: gets the sealed message, for "Try it". Only the words are other ones: the drawing and the message in it are the same as on every card, so every reader of ours opens it. */
export const card = (title, took) => ({
    id: `pt ${title}`, name: FILE, until: WORDS.until, mark: sealed => { took(sealed); return sealed },
    drawing: (canvas, what) => drawing(canvas, { bytes: what.bytes, words: { ...WORDS, title, alarm: true }, drawing: art(what), mood: what.artwork?.mood }),
    alt: what => `The picture to send: a card with a drawing, ${art(what).alt}. It says, in Portuguese: ${title} ${WORDS.who} ${art(what).says.join(' ')} ${WORDS.how}. ${WORDS.note} ${WORDS.until}`,
})

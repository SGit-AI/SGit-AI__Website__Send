/* card-lang.mjs: a card in another language, for the card creator (Issues__Send #554). The words that stand on the picture, the occasions and the line to send with it are in website/lang/<language>/card.json,
 * and tools/lang.py makes lang/<language>/card.mjs of it. Only the words are other ones: the drawing and the message in it are the same as on every card, so every reader of ours opens it. */
import { drawing } from '../secret/drawn/engine.mjs'
import { DRAWINGS } from '../secret/drawn/index.mjs'

/** english: the occasions of the card creator, for the drawing and the colours of each. back: the three of "Make one back" (#1103). */
export async function cardsIn(code, english, back = false) {
    const { default: card } = await import(`/assets/lang/${code}/card.mjs`), { words, says } = card
    const art = what => { const at = what.artwork?.drawing ?? 0, d = DRAWINGS[at] ?? at; return { ...d, says: says[d.id] ?? d.says } }          // a drawing that is not there keeps its own words
    return {
        TITLE: card.title, EVENTS: card[back ? 'back' : 'occasions'].map((o, i) => [o.name, o.title, english[i][2], english[i][3], o.text, o.word]), HOW: [card.under, card.alone], line: title => card.line.replace('{}', () => title),
        /** What live.mjs needs to make this card. took: gets the sealed message, for "Try it". */
        card: (title, took, person) => ({
            id: `${code} ${title}${person ? ' ' + person.print : ''}`, name: card.file, until: words.until, mark: sealed => { took(sealed); return sealed },
            drawing: (canvas, what) => drawing(canvas, { bytes: what.bytes, words: { ...words, title, alarm: !person, ...person && { who: card.answer.who, note: card.answer.note.replace('{}', person.print), mono: true } }, drawing: art(what), mood: what.artwork?.mood }),
            alt: what => `The picture to send: a card with a drawing, ${art(what).alt}. It says, in ${card.english}: ${title} ${person ? card.answer.who : words.who} ${art(what).says.join(' ')} ${words.how}. ${person ? card.answer.note.replace('{}', person.print) : words.note} ${words.until}`,
        }),
    }
}

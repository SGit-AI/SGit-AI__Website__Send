/* tools/card-lang.mjs, with its comments: website/assets/tools/card-lang.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { drawing } from '../secret/drawn/engine.mjs'
import { DRAWINGS } from '../secret/drawn/index.mjs'

export async function cardsIn(code, english, back = false) {
    const { default: card } = await import(`/assets/lang/${code}/card.mjs`), { words, says } = card
    const art = what => { const at = what.artwork?.drawing ?? 0, d = DRAWINGS[at] ?? at; return { ...d, says: says[d.id] ?? d.says } }
    return {
        TITLE: card.title, EVENTS: card[back ? 'back' : 'occasions'].map((o, i) => [o.name, o.title, english[i][2], english[i][3], o.text, o.word]), HOW: [card.under, card.alone], line: title => card.line.replace('{}', () => title),
        card: (title, took, person) => ({
            id: `${code} ${title}${person ? ' ' + person.print : ''}`, name: card.file, until: words.until, mark: sealed => { took(sealed); return sealed },
            drawing: (canvas, what) => drawing(canvas, { bytes: what.bytes, words: { ...words, title, alarm: !person, ...person && { who: card.answer.who, note: card.answer.note.replace('{}', person.print), mono: true } }, drawing: art(what), mood: what.artwork?.mood }),
            alt: what => `The picture to send: a card with a drawing, ${art(what).alt}. It says, in ${card.english}: ${title} ${person ? card.answer.who : words.who} ${art(what).says.join(' ')} ${words.how}. ${person ? card.answer.note.replace('{}', person.print) : words.note} ${words.until}`,
        }),
    }
}

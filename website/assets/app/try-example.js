/* try-example.js: three made-up files for somebody who has none at hand, in the box that sends (Issues__Send #605). It loads with the press on one of them, and send.js gives the file to the
 * function that a chosen file goes through, so an example goes the whole way of a real one. Everything is made here, in the browser, and nothing comes from another host:
 *   card    a birthday card, with the balloon of the card creator. Its cloth is plain, and it holds no message: a real card is one of our own pictures, which the box opens and does not send
 *   photo   the made-up harbour of /examples/: only the picture, cut out of the look of it there
 *   text    a few lines of Markdown, in the language of the page
 * The names stay in English in every language: the name of a file is never translated (#598). */
import { forFriend } from './ui.js'
import { brush } from '../secret/drawn/engine.mjs'
import { rowsOf } from '../secret/drawn/marks.mjs'
import balloon from '../secret/drawn/balloon.mjs'

const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height })
const jpeg = (c, name) => new Promise((ok, no) => c.toBlob(b => b ? ok(new File([b], name, { type: 'image/jpeg' })) : no(new Error('no picture')), 'image/jpeg', .75))

function card() {
    const c = canvas(800, 900), ctx = c.getContext('2d'), mood = balloon.moods[0], b = brush(ctx, mood); ctx.scale(.5, .5)          // the plan is 1600 wide, as in the drawing
    ctx.fillStyle = b.ground; ctx.fillRect(0, 0, 1600, 1800); balloon.under(b)
    const each = 8          // the pieces of cloth between two seams. Bands go around in three colours, where a real card has its marks
    balloon.patches.forEach((p, i) => { const [r] = rowsOf([p], 9999), edge = s => b.steps(12, t => r.at(t, s)); b.path([...edge(0), ...edge(1).reverse()], mood.colours[1 + (Math.floor(i / each) + i % each) % 3]) })
    balloon.over(b); ctx.textAlign = 'center'
    const line = (text, y, size, font, colour) => { do ctx.font = `700 ${size}px ${font}`; while (ctx.measureText(text).width > 1400 && --size > 20); ctx.fillStyle = colour; ctx.fillText(text, 800, y) }
    line(forFriend('Happy birthday!'), 220, 150, 'Georgia, "Times New Roman", "DejaVu Serif", serif', mood.colours[0])
    line(forFriend('A made-up card, to try Send with'), 1752, 46, 'system-ui, sans-serif', mood.strong)
    return jpeg(c, 'example-card.jpg')
}
async function photo() {
    const i = new Image(); i.src = '/assets/examples/photo.webp'; await i.decode()
    const [x, y, w, h] = [14, 14, 612, 404], c = canvas(w, h); c.getContext('2d').drawImage(i, x, y, w, h, 0, 0, w, h); return jpeg(c, 'example-photo.jpg')          // without its round corners and the line below it
}
const TEXT = [['# ', 'A picnic by the lake'], [], ['', 'We meet on Saturday at noon, by the old boat house.'], [], ['- ', 'Bread and cheese'], ['- ', 'A blanket for everybody'], ['- ', 'Something to drink'], [], ['', 'This is an example. Everything in it is made up.']]
const text = () => new File([TEXT.map(([sign = '', words = '']) => sign + forFriend(words)).join('\n') + '\n'], 'example-text.md', { type: 'text/markdown' })

const ALL = { card, photo, text }
export const example = async id => ALL[id]()

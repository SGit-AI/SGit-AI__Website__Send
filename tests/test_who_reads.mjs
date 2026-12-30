/* test_who_reads.mjs: what the pages say about who can read a picture (Issues__Send #522, #222). One picture with its key is the first choice since v0.2.46, so the
 * chat that carries it can read it. The pages that say how a secret or a file travels say that; and "the chat cannot read it" stands only where a thing goes to somebody's key.
 * Reads the pages that the build wrote: build first.
 *   node --test tests/test_who_reads.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const www = path.join(import.meta.dirname, '../www'), dated = /^(r|articles|versions|admin|storyboards|about\/(corrections|brief|debriefs))\//
const files = readdirSync(www, { recursive: true }).filter(f => /(^|\/)index\.(html|md)$/.test(f) && !dated.test(f)), read = f => readFileSync(path.join(www, f), 'utf8').replace(/&#x27;|&#39;/g, "'")
const TRUE = "Whoever gets the picture can read it. So can the chat or e-mail service that carries it, unless the chat is end-to-end encrypted, and so can whoever has its backups. To keep it from them, send two pictures in two different chats, or encrypt it for one person with their key."
/** Here everything is encrypted for somebody's key, so the service that carries the picture cannot read it. */
const KEY = ['use-cases/for-one-person', 'use-cases/ask-for-a-secret', 'use-cases/between-agents', 'keys/access-card']
const TRAVELS = ['', 'send', 'learn', 'learn/security', 'for/handing-over-logins'].map(p => path.join(p, 'index.html'))

test('the pages that say how a picture travels say that the chat can read it too, and what keeps it from the chat, in both languages', () => {
    for (const f of TRAVELS) {
        assert.ok(read(f).includes(TRUE), f)
        const theirs = read(path.join('pt', f)), whole = words().filter(([en]) => en.includes(TRUE)).map(([, to]) => to)
        assert.ok(whole.some(w => theirs.includes(w)), `pt/${f}`)
    }
})
test('"the chat cannot read it" stands only where everything goes to one person\'s key', () => {
    for (const f of files) if (/service that carries (the picture|it) keeps it encrypted, and cannot read it/.test(read(f))) assert.ok(KEY.includes(path.dirname(f).replace(/^pt\//, '')), `${f}: with one picture and its key, the chat can read it`)
})
test('no page tells somebody to say six words for what they send: old pictures with words still open, and that is all', () => {
    for (const f of files) assert.doesNotMatch(read(f), /say the (words that open it|passphrase)|the words that open it on a call|A file inside a picture asks for six words/i, f)
})
function words() { const dir = path.join(import.meta.dirname, '../website/lang/pt'); return readdirSync(dir).filter(f => f.endsWith('.json')).flatMap(f => Object.entries(JSON.parse(readFileSync(path.join(dir, f), 'utf8')))) }
test('the drawings of a picture for one key say that only their key opens it, and none says "whoever has this" (Issues__Send #950)', () => {
    for (const page of ['use-cases/for-one-person', 'use-cases/ask-for-a-secret', 'use-cases/between-agents', 'use-cases/brief-a-board']) for (const lang of ['', 'pt/']) {
        const f = `${lang}${page}/index.html`, html = read(f); assert.ok(!html.includes('Whoever has this can read it.'), `${f}: a drawing says whoever has it can read it`)
        if (!lang) assert.ok(html.includes('For one person. Only their key opens it.'), `${f}: the drawing says who opens it`)
    }
})

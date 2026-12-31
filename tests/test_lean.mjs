/* test_lean.mjs: the code that travels is the code of the repository without its comments, and nothing else is gone (tools/versions.py, lean; Issues__Send #845). The build takes them out line by line, in Python.
 * This reads every file from its first letter to its last, in another way, and compares what is left. A text, a pattern or a template that looks like a comment has to be there still.
 *   node --test tests/test_lean.mjs          www/ has to be built */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { CODE } from './code.mjs'

const ROOT = path.resolve(import.meta.dirname, '..'), FROM = path.join(ROOT, 'website/assets')
/** The code without comments and without the spaces between its parts: a list of parts. A text, a pattern and a piece of a template are each one part. */
function pieces(s) {
    const out = [], open = []; let i = 0
    const text = q => { let j = i + 1; while (s[j] !== q) { if (s[j] === '\\') j++; j++ } out.push(s.slice(i, i = j + 1)) }
    const template = () => { let j = i; for (;;) { if (s[j] === '\\') { j += 2; continue } if (s[j] === '`') { out.push('`' + s.slice(i, j) + '`'); i = j + 1; return } if (s[j] === '$' && s[j + 1] === '{') { out.push('`' + s.slice(i, j) + '${'); i = j + 2; open.push('template'); return } if (j >= s.length) throw new Error('a template with no end'); j++ } }
    const value = () => { const w = out.at(-1); return w !== undefined && /[\w$)\]}'"`]$/.test(w) && !/^(?:return|typeof|case|in|of|await|do|else|void|yield|delete|throw|new)$/.test(w) }          // after a value / divides, else it begins a pattern
    while (i < s.length) {
        const c = s[i], two = s.slice(i, i + 2), word = /^[\w$]+/.exec(s.slice(i, i + 200))
        if (/\s/.test(c)) i++
        else if (two === '//') { while (i < s.length && s[i] !== '\n') i++ }
        else if (two === '/*') i = s.indexOf('*/', i + 2) + 2
        else if (c === '"' || c === "'") text(c)
        else if (c === '`') { i++; template() }
        else if (c === '/' && !value()) { let j = i + 1, set = false; while (s[j] !== '/' || set) { if (s[j] === '\\') j++; else if (s[j] === '[') set = true; else if (s[j] === ']') set = false; if (j > s.length || s[j] === '\n') throw new Error(`a pattern with no end: ${s.slice(i, i + 60)}`); j++ } out.push(s.slice(i, i = j + 1)) }
        else if (word) { out.push(word[0]); i += word[0].length }
        else { out.push(c); i++; if (c === '{') open.push('block'); else if (c === '}' && open.pop() === 'template') { out.pop(); template() } }
    }
    return out
}
const here = t => t.replace(/\/r\/[0-9a-f]{10}\/assets\//g, '/assets/'), files = readdirSync(FROM, { recursive: true }).filter(f => /\.m?js$/.test(f) && existsSync(path.join(CODE, f)))

test('every file: without its comments it is the same, part by part', () => {
    assert.ok(files.length > 200, `${files.length} files`); let less = 0
    for (const f of files) { const a = readFileSync(path.join(FROM, f), 'utf8'), b = here(readFileSync(path.join(CODE, f), 'utf8')), x = pieces(a), y = pieces(b), at = x.findIndex((p, i) => p !== y[i]); less += a.length - b.length; assert.ok(at < 0 && x.length === y.length, `${f}: ${x.slice(at - 6, at + 6).join(' ')}  became  ${y.slice(at - 6, at + 6).join(' ')}`) }
    assert.ok(less > 300000, `${less} letters of comments stay at home`)
})
test('what looks like a comment and is none stays, and in a doubt the comment stays too', () => {
    const lean = t => execFileSync('python3', ['-c', 'import sys; sys.path.insert(0, "tools"); import versions; sys.stdout.write(versions.lean(sys.stdin.read(), "x.js"))'], { cwd: ROOT, input: t, encoding: 'utf8' }).split('\n').slice(1).join('\n')
    for (const [from, to] of [
        ['a() // one', 'a()'], ["say('a // b') // two", "say('a // b')"], ['say("it\'s // b") // three', 'say("it\'s // b")'], ['const u = `x // ${y} // z` // four', 'const u = `x // ${y} // z`'], ["go('https://a.example/') // five", "go('https://a.example/')"],
        ["const t = `one\n  // two\n  three // four`\nb() // five", "const t = `one\n  // two\n  three // four`\nb()"], ["x.replace(/'/g, '') // a quote in a pattern: in doubt", "x.replace(/'/g, '') // a quote in a pattern: in doubt"], ['x.replace(/[ // ]/g, 1)', 'x.replace(/[ // ]/g, 1)'], ['a() /* b // c */ + 1', 'a() /* b // c */ + 1'], ['`${a ? `b // c` : 1} // d`', '`${a ? `b // c` : 1} // d`']
    ]) { assert.equal(lean(from), to); assert.deepEqual(pieces(to), pieces(from)) }
})

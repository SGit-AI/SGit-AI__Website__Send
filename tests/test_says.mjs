/* test_says.mjs: what is inside says what it is (Issues__Send #538), assets/secret/says.mjs, in Node with no browser. Each refusal with a text made for it,
 * a good vault key, an unknown kind, a newer version, markup in a name, too large, and that nothing comes back that the table does not list.
 * The writer, writeSays: every good example written and read back gives the same fields, and what the reader refuses the writer refuses with the same word.
 * The template SAYS: sealed and opened with the pinned Send API, a page of today shows it as a plain secret, and offers nothing for it.
 * Every credential here is made up and opens nothing: its secret says so in words.
 *
 *   node --test tests/test_says.mjs
 *
 * says.mjs takes the parser of vault credentials from the pinned Send API, at /api/v0.1.3/ as a page loads it. Here that address is the copy of the release in
 * website/static/api/, which the gate checks byte for byte. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..'), pin = JSON.parse(await readFile(path.join(ROOT, 'tools/api.json'), 'utf8'))
const API = `/api/${pin.release}/`, COPY = pathToFileURL(path.join(ROOT, 'website/static/api', pin.release) + '/').href
registerHooks({ resolve: (spec, context, next) => next(spec.startsWith(API) ? COPY + spec.slice(API.length) : spec, context) })
const { readSays, writeSays, SaysError, KINDS, WHY, SAYS_BYTES } = await import(path.join(ROOT, 'website/assets/secret/says.mjs'))
const { SAYS, TEMPLATES, CARD, shownAs } = await import(path.join(ROOT, 'website/assets/secret/templates.mjs'))
const { seal, open } = await import(API + 'send/send-secret.js')

const PREFIX = ['sgit', 'private', 'vault', ''].join('_'), KEY24 = 'madeupnotarealkeyatall00'     // 24 letters and digits, as randomPassphrase makes; the prefix is put together, so that the gate's leak scan sees no key
const CREDENTIAL = PREFIX + KEY24 + ':' + 'fakevault01'
const READ = 'a'.repeat(64) + ':' + 'fakevault02'                                                 // a bare read key: 64 hex digits, all the same
const SERVER = 'https://send.example.test'                                                       // a made-up server, in a name that no machine has
const say = o => JSON.stringify(o), vault = (more = {}) => say({ schema: 'sgit.vault-key/1', key: CREDENTIAL, server: SERVER, ...more })
const refused = (text, why) => assert.deepEqual(readSays(text), { known: false, why }, text)

test('a good vault key is read, with its name, and a read key too', () => {
    const r = readSays(vault({ name: 'The Ferncombe drafts' }))
    assert.deepEqual(r, { known: true, schema: 'sgit.vault-key/1', kind: 'sgit.vault-key', version: 1, fields: { key: CREDENTIAL, server: SERVER, name: 'The Ferncombe drafts' } })
    assert.ok(Object.isFrozen(r) && Object.isFrozen(r.fields))
    assert.deepEqual(readSays(vault()).fields, { key: CREDENTIAL, server: SERVER }, 'the name can be left out')
    assert.deepEqual(readSays(say({ schema: 'sgit.vault-key/1', key: READ, server: SERVER })).fields, { key: READ, server: SERVER })
    assert.deepEqual(readSays(say({ schema: 'sgit.vault-key/1', name: 'Fields in another order', key: CREDENTIAL, server: SERVER })).fields, { key: CREDENTIAL, server: SERVER, name: 'Fields in another order' })
})

test('what comes back has no field that the table does not list, whatever the text holds', () => {
    for (const text of [vault(), vault({ name: 'A' })]) {
        const r = readSays(text)
        assert.deepEqual(Object.keys(r).sort(), ['fields', 'kind', 'known', 'schema', 'version'])
        for (const k of Object.keys(r.fields)) assert.ok(Object.hasOwn(KINDS[r.schema].fields, k), k)
    }
    refused(vault({ label: 'Open now', href: 'https://example.invalid/' }), WHY.unknownField)
    refused(vault({ html: '<b>x</b>' }), WHY.unknownField)
    for (const r of [readSays('{'), readSays(vault({ extra: 1 })), readSays(say({ schema: 'other.kind/1' }))]) assert.deepEqual(Object.keys(r).sort(), ['known', 'why'])
    assert.ok(Object.values(WHY).includes(readSays(vault({ x: 1 })).why), 'the reason is one of the module\'s own words')
})

test('a field twice is refused, though JSON.parse would keep the last one', () => {
    const text = `{"schema":"sgit.vault-key/1","key":${say(CREDENTIAL)},"server":${say(SERVER)},"key":${say(READ)}}`
    assert.equal(JSON.parse(text).key, READ, 'JSON.parse alone sees nothing wrong')
    refused(text, WHY.twice)
    refused(`{"schema":"sgit.vault-key/1","schema":"sgit.vault-key/1","key":${say(CREDENTIAL)},"server":${say(SERVER)}}`, WHY.twice)
    refused(`{"schema":"sgit.vault-key/1","key":${say(CREDENTIAL)},"server":${say(SERVER)},"\\u006eame":"A","name":"B"}`, WHY.twice)       // the same key, written another way
    assert.equal(readSays(vault({ name: 'key' })).known, true, 'a value that is the name of a field is not a key')
    assert.equal(readSays(vault({ name: 'say "key": twice' })).known, true, 'nor is a quote inside a value')
})

test('an unknown field is refused', () => refused(vault({ colour: 'blue' }), WHY.unknownField))

test('a missing field is refused: the credential, or the schema', () => {
    refused(say({ schema: 'sgit.vault-key/1' }), WHY.missingField)
    refused(say({ schema: 'sgit.vault-key/1', name: 'No key' }), WHY.missingField)
    refused(say({ key: CREDENTIAL, server: SERVER }), WHY.noSchema)
    refused(say({ schema: 'sgit.vault-key/1', key: CREDENTIAL }), WHY.missingField)          // the server is needed too (#536)
    refused(say({ schema: 'sgit.vault-key/1', key: CREDENTIAL, name: 'No server', note: 'A note' }), WHY.missingField)
})

test('the schema comes first, as name/version', () => {
    refused(say({ key: CREDENTIAL, server: SERVER, schema: 'sgit.vault-key/1' }), WHY.noSchema)
    for (const s of ['sgit.vault-key', 'sgit.vault-key/', 'sgit.vault-key/01', 'sgit.vault-key/1.0', 'SGIT.vault-key/1', 'sgit.vault-key/v1', '/1', 'sgit..vault/1', 'sgit.vault-key/12345', 1, null, ['sgit.vault-key/1']])
        refused(say({ schema: s, key: CREDENTIAL, server: SERVER }), WHY.noSchema)
})

test('a wrong type is refused', () => {
    for (const v of [42, true, null, ['x'], { a: 1 }]) {
        refused(vault({ name: v }), WHY.wrongType)
        refused(say({ schema: 'sgit.vault-key/1', key: v, server: SERVER }), WHY.wrongType)
    }
})

test('a value over its limit is refused, and one at the limit is read', () => {
    assert.equal(readSays(vault({ name: 'n'.repeat(40) })).known, true)
    refused(vault({ name: 'n'.repeat(41) }), WHY.tooLong)
    refused(say({ schema: 'sgit.vault-key/1', key: 'sgit_private_vault_' + 'x'.repeat(300) + ':fakevault01', server: SERVER }), WHY.tooLong)
    refused(vault({ name: 'é'.repeat(33) }), WHY.badValue)        // 33 UTF-16 units, and 66 bytes: over the 64 bytes of a name
})

test('a credential that the Send API does not read as a vault key is refused', () => {
    for (const c of ['', 'no colon here', ':fakevault01', 'made-up:UPPER', 'made-up:abc', ' ' + CREDENTIAL, CREDENTIAL + ' ', 'made-up:' + 'x'.repeat(25)])
        refused(say({ schema: 'sgit.vault-key/1', key: c, server: SERVER }), WHY.badValue)
})

test('a whole text over the size limit is refused before it is parsed', () => {
    refused('x'.repeat(SAYS_BYTES + 1), WHY.tooLarge)
    refused('x'.repeat(SAYS_BYTES), WHY.notJson)                  // at the limit it is parsed, and is not JSON
    refused(say({ schema: 'sgit.vault-key/1', key: CREDENTIAL, server: SERVER, name: 'é'.repeat(800) }), WHY.tooLarge)       // bytes, not characters: 800 of them are 1,600 bytes
    refused('{"schema":' + '['.repeat(SAYS_BYTES), WHY.tooLarge)
})

test('control, line, direction and invisible characters are refused, raw or escaped', () => {
    for (const c of ['\u0000', '\u0007', '\t', '\n', '\u007f', '\u0085', '\u00ad', '\u061c', '\u200b', '\u200d', '\u200e', '\u200f', '\u2028', '\u2029', '\u202a', '\u202e', '\u2060', '\u2066', '\u2069', '\ufeff']) {
        const raw = `{"schema":"sgit.vault-key/1","key":${say(CREDENTIAL)},"server":${say(SERVER)},"name":"A${c}B"}`
        refused(raw, WHY.character)
        const escaped = `{"schema":"sgit.vault-key/1","key":${say(CREDENTIAL)},"server":${say(SERVER)},"name":"A\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}B"}`
        const r = readSays(escaped)
        assert.equal(r.known, false, escaped)
        assert.ok([WHY.character, WHY.notWritten].includes(r.why), escaped)
    }
    refused(vault({ name: 'A\u0007B' }), WHY.character)            // as JSON.stringify writes it: the escape is the written form, so the value itself is looked at
    refused(vault({ name: 'files \u202egpj.exe' }), WHY.character)
})

test('a name that is not in form NFC is refused', () => {
    assert.equal(readSays(vault({ name: 'Caf\u00e9' })).known, true)
    refused(vault({ name: 'Cafe\u0301' }), WHY.notNfc)
})

test('markup in a name is kept as plain text, as card names are: never parsed, never HTML', () => {
    const name = '<img src=x onerror=alert(1)>'
    const r = readSays(vault({ name }))
    assert.equal(r.known, true)
    assert.equal(r.fields.name, name, 'the same characters, to be shown with textContent')
    assert.equal(typeof r.fields.name, 'string')
})

test('an unknown kind and a newer version are not read, and say which', () => {
    refused(say({ schema: 'sgit.login/1', site: 'https://example.invalid/', user: 'made-up', password: 'not-a-real-one' }), WHY.unknown)
    refused(say({ schema: 'sgit.vault-key/2', key: CREDENTIAL, server: SERVER, opens: 'https://example.invalid/' }), WHY.newer)
    refused(say({ schema: 'sgit.vault-key/2' }), WHY.newer)
    refused(say({ schema: 'sgit.vault-key/1000', key: CREDENTIAL, server: SERVER }), WHY.newer)
})

test('what is not one object as JSON.stringify writes it is not read', () => {
    for (const t of ['', 'a plain secret, as people send today', 'null', '[]', `[${vault()}]`, '"sgit.vault-key/1"', '42', vault() + vault(), '{"schema":"sgit.vault-key/1",}'])
        assert.ok([WHY.notJson].includes(readSays(t).why), t)
    refused(' ' + vault(), WHY.notWritten)
    refused(vault().replace(':', ': '), WHY.notWritten)
    refused(vault().replace('"schema"', '"\\u0073chema"'), WHY.notWritten)
    refused(`{"schema":"sgit.vault-key\\/1","key":${say(CREDENTIAL)},"server":${say(SERVER)}}`, WHY.notWritten)
    for (const v of [undefined, 42, null, {}, Buffer.from(vault())]) refused(v, WHY.notText)
})

test('a key such as __proto__ or constructor is an unknown field, and changes nothing', () => {
    refused(`{"schema":"sgit.vault-key/1","key":${say(CREDENTIAL)},"server":${say(SERVER)},"__proto__":{"name":"x"}}`, WHY.unknownField)
    refused(vault({ constructor: 'x' }), WHY.unknownField)
    assert.equal({}.name, undefined)
})

test('the table has one kind, and its rules are frozen', () => {
    assert.deepEqual(Object.keys(KINDS), ['sgit.vault-key/1'])
    assert.ok(Object.isFrozen(KINDS) && Object.isFrozen(KINDS['sgit.vault-key/1'].fields) && Object.isFrozen(KINDS['sgit.vault-key/1'].fields.name))
})

// ---------- the writer ----------
const written = (schema, fields, why) => assert.throws(() => writeSays(schema, fields), e => e instanceof SaysError && e.why === why, `${String(schema)} ${why}`)
const V = 'sgit.vault-key/1'
/** Good fields, each written and read back. */
const GOOD = [
    { key: CREDENTIAL, server: SERVER },
    { key: CREDENTIAL, server: SERVER, name: 'The Ferncombe drafts' },
    { name: 'Name first, written second', key: CREDENTIAL, server: SERVER },
    { key: READ, server: SERVER },
    { key: CREDENTIAL, server: SERVER, name: 'n'.repeat(40) },
    { key: CREDENTIAL, server: SERVER, name: 'Caf\u00e9' },
    { key: CREDENTIAL, server: SERVER, name: '<img src=x onerror=alert(1)>' },
    { key: CREDENTIAL, server: SERVER, name: 'a "quote" and a \\ backslash' },
    { key: CREDENTIAL, server: SERVER, name: 'key' },
    { key: CREDENTIAL, server: SERVER, name: 'The Ferncombe drafts', note: 'Made-up people only' },
    { key: READ, server: 'https://send.example.test:8443', note: 'Thanks \u2764\uFE0F for the drafts' },
    { key: CREDENTIAL, server: SERVER, note: '<b>bold</b> & <script>x</script>' },
]
/** What the reader refuses, as schema and fields: the writer has to refuse each one with the same word. */
const BAD = [
    [V, { key: CREDENTIAL, server: SERVER, colour: 'blue' }, WHY.unknownField],
    [V, { key: CREDENTIAL, server: SERVER, label: 'Open now', href: 'https://example.invalid/' }, WHY.unknownField],
    [V, JSON.parse(`{"key":${say(CREDENTIAL)},"server":${say(SERVER)},"__proto__":{"name":"x"}}`), WHY.unknownField],
    [V, { key: CREDENTIAL, server: SERVER, constructor: 'x' }, WHY.unknownField],
    [V, {}, WHY.missingField],
    [V, { name: 'No key' }, WHY.missingField],
    ...[42, true, null, ['x'], { a: 1 }].flatMap(v => [[V, { key: CREDENTIAL, server: SERVER, name: v }, WHY.wrongType], [V, { key: v, server: SERVER }, WHY.wrongType]]),
    [V, { key: CREDENTIAL, server: SERVER, name: 'n'.repeat(41) }, WHY.tooLong],
    [V, { key: 'sgit_private_vault_' + 'x'.repeat(300) + ':fakevault01', server: SERVER }, WHY.tooLong],
    [V, { key: CREDENTIAL, server: SERVER, name: '\u00e9'.repeat(33) }, WHY.badValue],
    ...['', 'no colon here', ':fakevault01', 'made-up:UPPER', ' ' + CREDENTIAL, CREDENTIAL + ' '].map(c => [V, { key: c, server: SERVER }, WHY.badValue]),
    [V, { key: CREDENTIAL, server: SERVER, name: '\u00e9'.repeat(800) }, WHY.tooLarge],
    ...['\u0000', '\u0007', '\t', '\n', '\u0085', '\u00ad', '\u200b', '\u200e', '\u2028', '\u202e', '\u2066', '\ufeff'].map(c => [V, { key: CREDENTIAL, server: SERVER, name: `A${c}B` }, WHY.character]),
    [V, { key: CREDENTIAL, server: SERVER, name: 'Cafe\u0301' }, WHY.notNfc],
    ['sgit.login/1', { site: 'https://example.invalid/', user: 'made-up', password: 'not-a-real-one' }, WHY.unknown],
    ['sgit.vault-key/2', { key: CREDENTIAL, server: SERVER }, WHY.newer],
    ...['sgit.vault-key', 'sgit.vault-key/01', 'SGIT.vault-key/1', 'sgit.vault-key/v1', '', 1, null, ['sgit.vault-key/1']].map(s => [s, { key: CREDENTIAL, server: SERVER }, WHY.noSchema]),
]

test('every good example, written and read back, gives the same fields, and the text is as JSON.stringify writes it', () => {
    for (const fields of GOOD) {
        const text = writeSays(V, fields), r = readSays(text)
        assert.equal(typeof text, 'string')
        assert.equal(r.known, true, text)
        assert.deepEqual({ ...r.fields }, fields, text)
        assert.ok(text.startsWith('{"schema":"sgit.vault-key/1",'), text)
        assert.equal(JSON.stringify(JSON.parse(text)), text)
        assert.equal(writeSays(V, { ...r.fields }), text, 'read and written again: the same text')
    }
})

test('the writer puts the fields in the order of the table, whatever order they come in', () => {
    const one = writeSays(V, { name: 'A', key: CREDENTIAL, server: SERVER }), two = writeSays(V, { key: CREDENTIAL, server: SERVER, name: 'A' })
    assert.equal(one, two)
    assert.equal(one, say({ schema: V, key: CREDENTIAL, server: SERVER, name: 'A' }))
})

test('what the reader refuses, the writer refuses too, with the same word', () => {
    for (const [schema, fields, why] of BAD) {
        refused(say({ schema, ...fields }), why)              // the reader, on the text that a careless writer would make
        written(schema, fields, why)
    }
})

test('the writer refuses what JSON would leave out or cannot write, and fields that are not one object', () => {
    for (const v of [undefined, () => 'x', Symbol('x')]) { written(V, { key: CREDENTIAL, server: SERVER, name: v }, WHY.wrongType); written(V, { key: v, server: SERVER }, WHY.wrongType) }
    written(V, { key: CREDENTIAL, server: SERVER, name: 10n }, WHY.wrongType)
    for (const schema of [V, 'sgit.vault-key/2']) written(schema, { schema: V, key: CREDENTIAL, server: SERVER }, WHY.unknownField)          // the schema is never a field, though the reader would see only one
    for (const f of [null, undefined, 'credential', 42, [CREDENTIAL]]) written(V, f, WHY.notJson)
    assert.equal(writeSays(V, Object.assign(Object.create({ name: 'from the prototype' }), { key: CREDENTIAL, server: SERVER })), say({ schema: V, key: CREDENTIAL, server: SERVER }), 'only its own fields are taken')
})

test('the writer does not mend a value: it refuses, and says nothing of the value', () => {
    try { writeSays(V, { key: CREDENTIAL, server: SERVER, name: 'Cafe\u0301' }); assert.fail('written') } catch (e) {
        assert.ok(e instanceof SaysError); assert.equal(e.why, WHY.notNfc)
        assert.ok(!e.message.includes(CREDENTIAL) && !e.message.includes('Cafe'), e.message)
    }
    try { writeSays(V, { key: 'made-up:' + 'x'.repeat(25), server: SERVER }) } catch (e) { assert.ok(!e.message.includes('made-up'), e.message) }
})

test('the writer changes nothing that it is given, and every field of the table can be written', () => {
    const fields = Object.freeze({ key: CREDENTIAL, server: SERVER, name: 'Frozen' })
    writeSays(V, fields)
    for (const [schema, row] of Object.entries(KINDS)) for (const k of Object.keys(row.fields)) assert.ok(GOOD.some(g => Object.hasOwn(g, k)) && schema === V, `${schema} ${k} has a good example`)
})

// ---------- the template, on the pages of today ----------
test('the template SAYS is a template name that the Send API seals, and is not one of the choices for a secret', async () => {
    assert.match(SAYS.id, /^[a-z0-9-]{1,32}$/)
    assert.ok(Object.isFrozen(SAYS))
    assert.ok(!TEMPLATES.some(t => t.id === SAYS.id), 'not on the form of /secret/: nothing offers it yet')
    assert.notEqual(CARD.id, SAYS.id)
    assert.equal(SAYS.title, TEMPLATES[0].title, 'the picture says what a plain secret says, and nothing about the kind')
    assert.ok(!/-[a-hj-km-np-z2-9]{4}$/.test(SAYS.id), 'not read as the mark of a pair')
    assert.ok((SAYS.id + '-abcd').length <= 32, 'with the mark of a pair it is still a template name')
})

test('a vault key sealed with the template SAYS opens with the pinned Send API, and /secret/ of today shows it as a plain secret', async () => {
    const text = writeSays(V, { key: CREDENTIAL, server: SERVER, name: 'The Ferncombe drafts' })
    for (const how of [{ opens: 'open' }, { opens: 'passphrase', passphrase: 'maple otter lemon ridge cobalt wind' }]) {
        const got = await open(await seal({ text, template: SAYS.id, ...how, endsAt: null }), how)
        assert.equal(got.template, SAYS.id)
        assert.equal(got.text, text, 'the text comes out as it went in')
        assert.deepEqual({ ...readSays(got.text).fields }, { key: CREDENTIAL, server: SERVER, name: 'The Ferncombe drafts' })
        assert.equal(shownAs(got.template), TEMPLATES[0], 'drawn as the plain template: its label, no steps, and the text itself')
        assert.deepEqual(shownAs(got.template).steps, [])
    }
    assert.equal(shownAs(SAYS.id + '-abcd'), TEMPLATES[0], 'from a pair as well')
    assert.equal(shownAs('gmail'), TEMPLATES[1], 'a template that it knows is still its own')
    assert.equal(shownAs('card'), CARD)
})

test('no page treats the template SAYS by its name in a way of its own: /secret/ and /open/ name other templates only, and only the card of a vault key and /secret/ take SAYS (step 4a)', async () => {
    const named = new Set()
    for (const file of ['website/assets/secret/secret.mjs', 'website/assets/app/open.js']) {
        const code = await readFile(path.join(ROOT, file), 'utf8')
        for (const m of code.matchAll(/template\s*[!=]==\s*'([a-z0-9-]*)'/g)) named.add(m[1])
        for (const m of code.matchAll(/\[((?:\s*'[a-z0-9-]+'\s*,?)+)\]\.includes\(got\??\.template\)/g)) for (const n of m[1].matchAll(/'([a-z0-9-]+)'/g)) named.add(n[1])
        assert.ok(code.includes('shownAs') || !file.endsWith('secret.mjs'), '/secret/ draws with shownAs')
    }
    for (const n of ['signed', 'file', 'access-key']) assert.ok(named.has(n), `the scan finds ${n}`)
    assert.ok(!named.has(SAYS.id), [...named].join(' '))
    const takers = []
    for (const dir of ['website/assets', 'website/pages']) for (const f of await files(path.join(ROOT, dir))) {
        if (f.endsWith(path.join('secret', 'templates.mjs'))) continue
        if (/\bSAYS\b[^\n]*\bfrom\s+['"][^'"]*templates\.mjs['"]|import\s*\{[^}]*\bSAYS\b/.test(await readFile(f, 'utf8'))) takers.push(path.relative(ROOT, f))
    }
    assert.deepEqual(takers.sort(), ['website/assets/secret/secret.mjs', 'website/assets/secret/vault-card.mjs'], 'step 4a: the card of a vault key, and /secret/ to know when to load it')
    const card = await readFile(path.join(ROOT, 'website/assets/secret/vault-card.mjs'), 'utf8')
    assert.match(card, /import \{ readSays \} from '\.\/says\.mjs'/, 'the card takes a vault key only as says.mjs reads it')
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|\.href\b|location\b|localStorage|sessionStorage|indexedDB|cookie/.test(card), 'the card writes text only, makes no link, and keeps nothing')
})

async function files(dir) {
    const { readdir } = await import('node:fs/promises')
    const out = []
    for (const e of await readdir(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name)
        if (e.isDirectory()) { if (e.name !== 'vendor') out.push(...await files(p)) } else if (/\.(mjs|js|md|html)$/.test(e.name)) out.push(p)
    }
    return out
}

test('characters that nobody sees are refused: tags, variation selectors, private use, lone surrogates (cl-1.security.semgrep)', () => {
    for (const c of ['\u{E0041}', '\uFE0F', '\u{E0001}', '\uE000', '\u{F0000}', '\u180B', '\u3164', '\u2064']) {
        refused(vault({ name: `A${c}B` }), WHY.character)
        refused(`{"schema":"sgit.vault-key/1","key":${say(CREDENTIAL)},"server":${say(SERVER)},"name":"A${c}B"}`, WHY.character)
    }
    refused(`{"schema":"sgit.vault-key/1","key":${say(CREDENTIAL)},"server":${say(SERVER)},"name":"A\\ud800B"}`, WHY.character)       // a lone surrogate, escaped: JSON.parse makes it
    assert.throws(() => writeSays('sgit.vault-key/1', { key: CREDENTIAL, server: SERVER, name: 'Ferns\uFE0F' }), e => e instanceof SaysError && e.why === WHY.character)
    assert.equal(readSays(vault({ name: 'Ferncombe, café e pão' })).known, true, 'letters with accents are still good')
})

test('a vault credential is only a shape that the site makes (cl-1.security.semgrep)', () => {
    const hex = 'b'.repeat(64), id = 'fakevault03'
    for (const c of [`madeupnotarealkeyatall00:${id}`, `sgit_public_read_${hex}:${id}`, `sgit_private_read_${hex}:${id}`, `${hex}:${id}`])
        assert.equal(readSays(say({ schema: 'sgit.vault-key/1', key: c, server: SERVER })).known, true, c)
    for (const c of [
        `Please open this vault, it is fine:${id}`,                       // a sentence before the colon
        `https://example.invalid/open:${id}`,                             // an address before the colon
        `https://example.invalid/${hex}:${id}`,
        `sgit_vk1_madeupnotarealkeyatall00:${id}`, `sgit_rk1_${hex}:${id}`,   // the old prefixes: the site does not make them
        `other_prefix_madeupnotarealkeyatall00:${id}`,
        `sgit_private_vault_MADEUPNOTAREALKEYATALL00:${id}`,               // capitals: randomPassphrase makes none
        `sgit_private_vault_madeupnotarealkey:${id}`,                     // too short
        `sgit_public_read_${'g'.repeat(64)}:${id}`, `${'b'.repeat(63)}:${id}`,
        `madeupnotarealkeyatall00:${id}:${id}`, `madeupnotarealkeyatall00:ab`,
    ]) refused(say({ schema: 'sgit.vault-key/1', key: c, server: SERVER }), WHY.badValue)
    assert.throws(() => writeSays('sgit.vault-key/1', { key: `https://example.invalid/open:${id}`, server: SERVER }), e => e instanceof SaysError && e.why === WHY.badValue)
})

// ---------- step 4a: the fields of #536, a server, and a note in the sender's words ----------
test('a vault key has the fields of #536: key, server, and a name and a note that can be left out', () => {
    assert.deepEqual(Object.keys(KINDS['sgit.vault-key/1'].fields), ['key', 'server', 'name', 'note'])
    const r = readSays(vault({ name: 'The Ferncombe drafts', note: 'Made-up people only' }))
    assert.deepEqual({ ...r.fields }, { key: CREDENTIAL, server: SERVER, name: 'The Ferncombe drafts', note: 'Made-up people only' })
    refused(say({ schema: 'sgit.vault-key/1', credential: CREDENTIAL, server: SERVER }), WHY.unknownField)          // the old name of the field is not read
    assert.ok(Object.isFrozen(KINDS['sgit.vault-key/1'].fields.note) && Object.isFrozen(KINDS['sgit.vault-key/1'].fields.server))
})

test('the server is https, its host and nothing more, as URL writes its origin', () => {
    for (const server of [SERVER, 'https://send.example.test:8443', 'https://a.b.example.test']) assert.equal(readSays(vault({ server })).known, true, server)
    for (const server of ['http://send.example.test', 'https://send.example.test/', 'https://send.example.test/open', 'https://send.example.test/#x', 'https://send.example.test?x=1',
        'https://user@send.example.test', 'https://SEND.example.test', 'https://send.example.test:443', 'javascript:alert(1)', 'data:text/html,x', 'send.example.test', '//send.example.test',
        'https://exämple.test', 'https://send.example.test ', ' https://send.example.test', 'ftp://send.example.test', ''])
        refused(vault({ server }), WHY.badValue)
    refused(vault({ server: 'https://' + 'a'.repeat(100) + '.test' }), WHY.tooLong)
    refused(vault({ server: 'https://send.example.test\u200b' }), WHY.character)
    refused(vault({ server: 'https://send.example.test\uFE0F' }), WHY.character)
})

test('a note is free text: an emoji stays whole, and every other character that nobody sees is still refused', () => {
    const heart = '\u2764\uFE0F', family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}', scotland = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}', thumb = '\u{1F44D}\u{1F3FD}', fire = '\u2764\uFE0F\u200D\u{1F525}'
    for (const e of [heart, family, scotland, thumb, fire, '\u263A\uFE0E']) {
        const note = `Thanks ${e} for the drafts`, r = readSays(vault({ note }))
        assert.equal(r.known, true, JSON.stringify(note)); assert.equal(r.fields.note, note)
        assert.equal(readSays(writeSays(V, { key: CREDENTIAL, server: SERVER, note })).fields.note, note, 'written and read back')
        if (e !== thumb) refused(vault({ name: `Ferns ${e}` }), WHY.character)          // a name keeps the strict rule: a selector, a joiner or a tag is refused there
    }
    for (const c of ['\uFE0F', '\uFE0E', '\u200D', '\u{E0067}', '\u{E007F}'])
        for (const note of [`A${c}B`, `${c}`, `A ${c}`, `\u{1F468}${c === '\u200D' ? '' : '\u200D'}${c}B`]) refused(vault({ note }), WHY.character)
    refused(vault({ note: '\u{1F468}\u200D' }), WHY.character)                       // a joiner at the end: not between two
    refused(vault({ note: '\u200D\u{1F468}' }), WHY.character)                       // nor at the start
    refused(vault({ note: '\u{1F3F4}\u{E0067}\u{E0062}' }), WHY.character)          // tags with no cancel tag after them
    refused(vault({ note: 'A\u{E0067}\u{E007F}' }), WHY.character)                   // tags that do not follow the black flag
    for (const c of ['\u0000', '\n', '\u00ad', '\u200b', '\u200e', '\u202e', '\u2066', '\ufeff', '\uE000', '\u3164', '\u2028']) refused(vault({ note: `A${c}B` }), WHY.character)
    refused(vault({ note: 'Cafe\u0301' }), WHY.notNfc)
    refused(vault({ note: 'n'.repeat(201) }), WHY.tooLong)
    assert.equal(readSays(vault({ note: 'n'.repeat(200) })).known, true)
    for (const note of ['', '   ']) refused(vault({ note }), WHY.badValue)
    assert.throws(() => writeSays(V, { key: CREDENTIAL, server: SERVER, note: 'A\uFE0FB' }), e => e instanceof SaysError && e.why === WHY.character)
})

test('markup in a note or a name is kept as the same characters, to be shown as text', () => {
    const note = '<img src=x onerror=alert(1)> & <a href="https://example.test">here</a>', name = '<b>Ferns</b>'
    const r = readSays(vault({ name, note }))
    assert.equal(r.known, true); assert.equal(r.fields.note, note); assert.equal(r.fields.name, name)
})

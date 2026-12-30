/* test_keyscan_pieces.mjs: the tripwire cuts a text into pieces, so that a piece that stands in a hundred versions of a page is read once (tools/keyscan.py pieces, tools/check.py clean).
 * That is only right while no key is cut. So here keys of each kind, written in each way that keyscan.py knows, are put at random places between real pages, and wherever the whole text gives an
 * alarm, some piece has to give one too. The keys are made here, at run time.
 *   node --test tests/test_keyscan_pieces.mjs */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..'), key = (type, more) => { const { privateKey: k } = generateKeyPairSync(type, more); return { pem: k.export({ type: 'pkcs8', format: 'pem' }), jwk: k.export({ format: 'jwk' }) } }
const KEYS = { rsa: key('rsa', { modulusLength: 2048 }), ec: key('ec', { namedCurve: 'P-256' }), ed: key('ed25519') }
const PY = String.raw`
import base64, binascii, gzip, html, json, random, sys
from pathlib import Path
ROOT, given = Path(sys.argv[1]), json.load(sys.stdin); sys.path.insert(0, str(ROOT / 'tools'))
import check, keyscan
seed = given['seed']; random.seed(seed); gate = check.Gate(); allow = set()
if given.get('cut'): import re; keyscan.CUT = re.compile(given['cut'].encode())
def whole(name, data): return {w for l, why, ch in keyscan.layers(data, name) for w in ([why] if l is None else gate.in_layer(l, ch, allow))}
def lines(t, n): return [t[i:i + n] for i in range(0, len(t), n)]
def forms(k):
    pem, jwk = k['pem'], k['jwk']; der = base64.b64decode(''.join(pem.split('\n')[1:-2])); b = base64.b64encode(der).decode(); rows = pem.strip().split('\n'); hexed = der.hex()
    out = {'pem': pem, 'pem on one line of JSON': json.dumps({'k': pem}), 'pem in quotes': '\n'.join('> ' + r for r in rows), 'pem in a comment': '\n'.join('// ' + r for r in rows), 'pem in a list': '\n'.join('   * ' + r for r in rows), 'pem put together': ' +\n'.join(json.dumps(r + '\n') for r in rows),
        'quotes in JSON': json.dumps('Look:\n' + '\n'.join('> ' + r for r in rows)), 'base64': b, 'base64 in lines': '\n'.join(lines(b, 64)), 'base64 with prefixes': '\n'.join('# ' + r for r in lines(b, 76)), 'base64url': b.replace('+', '-').replace('/', '_').rstrip('='), 'base64 twice': base64.b64encode(pem.encode()).decode(),
        'base64 as strings': ', '.join(json.dumps(r) for r in lines(b, 40)), 'escaped': ''.join('\\x%02x' % c for c in der), 'unicode': ''.join('\\u%04x' % ord(c) for c in pem), 'percent': ''.join('%%%02X' % c for c in pem.encode()), 'entities': ''.join('&#%d;' % ord(c) for c in pem), 'named': html.escape(pem).replace('/', '&sol;').replace('+', '&plus;'),
        'hex': hexed, 'hex with 0x': ', '.join('0x' + h for h in lines(hexed, 2)), 'hex with colons': ':'.join(lines(hexed, 2)), 'hex in lines': '\n'.join(lines(hexed, 32)), 'decimal': '[' + ', '.join(str(c) for c in der) + ']', 'gzip in base64': base64.b64encode(gzip.compress(pem.encode())).decode(),
        'jwk': json.dumps(jwk), 'jwk over lines': json.dumps(jwk, indent=4), 'jwk in code': '{ ' + ', '.join(f"{a}: '{v}'" for a, v in jwk.items()) + ' }', 'jwk in YAML': '\n'.join(f'{a}: {v}' for a, v in jwk.items()), 'cut': pem[:300], 'd alone': '"d": "' + jwk['d'] + '"'}
    if 'p' in jwk:
        n = lambda v: base64.urlsafe_b64decode(v + '=' * (-len(v) % 4)); p, q = n(jwk['p']).rjust(256, b'\0'), n(jwk['q']).rjust(256, b'\0'); body = b'\1' + p + q; body += binascii.crc_hqx(body, 0xffff).to_bytes(2, 'big'); short = base64.urlsafe_b64encode(body).decode().rstrip('=')
        out |= {'short': 'private.' + short, 'short in lines': 'private.' + '\n'.join(lines(short, 64)), 'short in an address': 'https://x.example/#private.' + short}
    return out
things = {f'{n}, {f}': t for n, k in given['keys'].items() for f, t in forms(k).items()} | {'a token': 'ghp_' + 'aB3' * 12, 'a vault': 'sgit_private_read_' + 'a1' * 20 + ':abcd1234', 'a key of a service': 'sk-ant-' + 'aB3-' * 8}
# Every pattern of keyscan.py and of TRIPWIRE, by itself: no match in a text may have one of the signs of a cut inside it, wherever the cuts fall. These are the ones that need not hold to it, and why.
if given.get('patterns'):
    import re
    FREE = {'CUT': 'it is the cut', 'NO_TEXT': 'finds what is no text', 'READABLE': 'asks only if there are forty readable letters', 'PREFIXED': 'finds lines with a prefix; a piece takes the prefix off one line too', 'PREFIXED_ONE': 'the same',
        **{n: 'needs a byte that no text has' for n in ('PNG', 'ANYWHERE', 'RSA', 'PKCS8')}}
    signs = re.compile(rb'[<()\[\]!?~]'); all_ = {n: p for n, p in vars(keyscan).items() if isinstance(p, re.Pattern)} | {f'TRIPWIRE {w}': re.compile(p.encode()) for p, w in check.TRIPWIRE} | {k: re.compile(v.encode()) for k, v in given.get('more', {}).items()}
    samples = [t.encode() for t in things.values()] + [(ROOT / p).read_bytes() for p in given['pages']] + [s.replace('~', '').encode() for s in ('sgit_v~k1_abcdefgh12:ab12', 'AK~IA' + 'A1' * 8, 's~k-or-v1-' + 'a1' * 20, 's~k-' + 'aB3' * 12, 'xo~xb-1234567890-ab', '"tok~en" : "' + 'aB3' * 9 + '"', 'privateExpo~nent: 0x' + 'a1' * 30, 'PuTTY-User-K~ey-File-3: x', '---- BEGIN SS~H2 ENCRYPTED PRIVATE KEY ----')] + [b'M12-3h4v5', b'https://x.example/?token=ab12']
    over, never = {}, []
    for name, p in all_.items():
        hits = [m[0] for s in samples if not keyscan.NO_TEXT.search(s) for m in p.finditer(s)]
        if name in FREE: continue
        if not hits: never.append(name)
        bad = [h for h in hits if signs.search(h)]
        if bad: over[name] = bad[0][:60].decode('latin-1')
    print(json.dumps({'over': over, 'never': never, 'free': sorted(set(FREE) - set(all_)), 'patterns': len(all_)})); sys.exit()
pages = [(p, (ROOT / p).read_text(encoding='utf-8')) for p in given['pages']]; said = quiet = 0; missed = []; seen = {}
for name, thing in things.items():
    for _ in range(given['times']):
        page, text = random.choice(pages); at = random.randrange(len(text)); around = [text[max(0, at - 700):at], text[at:at + 700]]
        if random.random() < .5: around[0] = around[0][:around[0].rfind(random.choice('<()[]!?~\n ')) + 1]          # right after a place where it is cut, and right before one
        if random.random() < .3: around[1] = random.choice('<()[]!?~') + around[1]
        data = (around[0] + thing + around[1]).encode(); alarm = whole(page, data); fine = gate.clean(data, page, allow)
        if alarm: said += 1; seen[name] = seen.get(name, 0) + 1; fine and missed.append(name)
        else: quiet += 1
none = [n for n in things if n not in seen]; clean = sum(gate.clean(t.encode(), p, allow) for p, t in pages); parts = [b''.join(keyscan.pieces(t.encode())) == t.encode() and len(keyscan.pieces(t.encode())) for p, t in pages]
print(json.dumps({'said': said, 'quiet': quiet, 'missed': sorted(set(missed)), 'none': none, 'clean': clean, 'parts': parts, 'kinds': len(things)}))
`
const PAGES = ['website/pages/send/index.html', 'website/pages/use/rest-api/index.md', 'website/assets/app/send.js', 'website/lang/pt/keys-device.json', 'website/assets/product.css', 'website/pages/keys/index.html'], seed = Number(process.env.SEED) || Math.floor(Math.random() * 1e9)
const run = more => { const r = spawnSync('python3', ['-B', '-c', PY, root], { input: JSON.stringify({ keys: KEYS, pages: PAGES, seed, times: 6, ...more }), encoding: 'utf8', maxBuffer: 1e7 }); assert.equal(r.status, 0, r.stderr.slice(-1500)); return JSON.parse(r.stdout) }

test('wherever the whole text gives an alarm, a piece gives one too: every kind of key, in every way of writing it, at random places in real pages', () => {
    const r = run({}); assert.deepEqual(r.missed, [], `SEED=${seed}`); assert.ok(r.said > r.kinds * 5, JSON.stringify(r)); assert.deepEqual(r.none, [], 'the whole text finds each of them, so the comparison means something')
    assert.equal(r.clean, PAGES.length, 'the pages themselves are clean'); assert.ok(r.parts.every(n => n > 2), `and they are cut, with nothing lost: ${r.parts}`)
})
test('no pattern of keyscan.py or of TRIPWIRE goes over a sign of a cut, each is tried on something that it finds, and a new one that does is seen the day it is added (security, 30 December 2026)', () => {
    const r = run({ patterns: true }); assert.deepEqual(r.over, {}); assert.deepEqual(r.never, [], 'a new pattern needs an example in samples, or this test says nothing about it'); assert.deepEqual(r.free, []); assert.ok(r.patterns > 25, String(r.patterns))
    const more = run({ patterns: true, more: { 'a link with a token': 'private\\.|x\\.example/\\?token=[a-z0-9]+', 'one with no example': 'zzz[0-9]{9}' } }); assert.deepEqual([Object.keys(more.over), more.never], [['a link with a token'], ['one with no example']])
})
test('this test sees a wrong cut: at a sign that stands inside keys, some are missed', () => assert.ok(run({ cut: '[\\s\\S]{200}[^/+,"\\n]*[/+,"\\n]' }).missed.length > 3))

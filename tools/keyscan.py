"""keyscan.py: finds private keys in the bytes of any file, with the standard library only. check.py uses it for the gate.

It reads bytes and skips no file. layers() takes off what lies over a key: UTF-16, escapes (\\u002d, %2D, &#45;), string literals that
stand beside each other, base64, hex, lists of numbers, gzip and zip. private_keys() then looks for the key itself: RSA in PKCS#8 or
PKCS#1 by its structure, any other kind in PKCS#8, PEM, a JWK in JSON, JavaScript or YAML, p with q alone, and our own short form.

It is a guard against accidents, and not against somebody who wants to hide a key. In general it cannot find a key that
  - a program puts together: string concatenation, pieces under different names, a text that runs backwards, any cipher
  - is written in a way that is not in the list above, for example base32, base85, or brotli with an ending that says nothing
  - is drawn: in the pixels of a JPEG, a GIF or a WebP, in the shapes of an SVG, or as a photo of a text
"""
import base64
import binascii
import hashlib
import html
import io
import re
import zipfile
import zlib

import rsakey

DEEP, SMALL = 6, 8 << 20                       # layers over each other, and bytes that an archive may unpack to
PNG = re.compile(rb'\A\x89PNG|\x89PNG\r\n\x1a\n[\0]{3}\x0dIHDR')                       # at the start, or whole and in the middle of something
ANYWHERE = re.compile(rb'(7z)\xbc\xaf\x27\x1c[\0]|(Rar)!\x1a\x07[\0\x01]|\xfd7z(XZ)[\0]{2}')
AT_START = {b'BZh': 'bzip2', b'\x28\xb5\x2f\xfd': 'zstd', b'\x04\x22\x4d\x18': 'lz4', b'LZIP': 'lzip', b'\x1f\x9d': 'compress', b'\x1f\xa0': 'compress', b'\x5d\0\0': 'lzma', b'MSCF': 'cab',
            b'!<arch>\n': 'ar', b'%PDF-': 'PDF', b'\xfe\xed\xfe\xed': 'Java key store'}
ENDINGS = ('.7z', '.rar', '.xz', '.bz2', '.zst', '.lz4', '.lzma', '.z', '.br', '.tar', '.cab', '.pdf', '.p12', '.pfx', '.jks', '.keystore', '.kdbx')

B64 = re.compile(rb'[A-Za-z0-9+/_=\s-]{60,}')
HEX = re.compile(rb'(?:(?:0x[0-9a-fA-F]{1,2}|[0-9a-fA-F]{2})(?:[\s:,;"\'%+-]|\\x){0,8}){40,}')
DECIMAL = re.compile(rb'(?:\d{1,3}[\s,;]{1,12}){40,}')
READABLE = re.compile(rb'[\t\n\r -~]{40}')
ESCAPE = re.compile(rb'\\+(?:u\{0*([0-9a-fA-F]{1,6})\}|u([0-9a-fA-F]{4})|U0{4}([0-9a-fA-F]{4}))|\\+x([0-9a-fA-F]{2})|%([0-9a-fA-F]{2})|\\+([nrt])|\\+(\r?\n|[/"\'`\\-])')
BESIDE = re.compile(rb'["\'`]\s*[+,.\\]?\s*["\'`](?!\w+["\'`]\s*:)')      # 'one' + 'two', and one string literal under the other
PREFIX = re.compile(rb'^[ \t]*(?://+|[#*>;|+-]+)[ \t]?', re.M)            # a comment, a quote or a diff, before three lines or more
PREFIXED = re.compile(rb'(?:^[ \t]*(?://|[#*>;|+-])[^\n]*(?:\n|\Z)){3,}', re.M)
PREFIXED_ONE = re.compile(rb'(?:^[ \t]*(?://|[#*>;|+-])[^\n]*(?:\n|\Z)){1,}', re.M)
NO_TEXT = re.compile(rb'[\0-\x08\x0b\x0c\x0e-\x1f]')                                       # a byte that a text does not have. RSA, PKCS8 and our short form begin with one
CUT = re.compile(rb'[\s\S]{200}[^<()\[\]!?~]*[<()\[\]!?~]')                               # up to a character that no pattern in this file can go over, and that no change takes away

PEM = re.compile(rb'-----BEGIN ([A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?(?:-----[A-Za-z0-9+/=\s]+-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----)?')
SHORT = re.compile(rb'\bprivate\.[A-Za-z0-9_-]{40,}')
OTHERS = re.compile(rb'openssh-key-v1\0|\x30[\s\S]{1,2}\x02\x01\x01\x04[\x1c-\x42]|PuTTY-User-Key-File-\d|----[- ]BEGIN SSH2 ENCRYPTED PRIVATE KEY'
                    rb'|\b(?:privateExponent|prime[12])["\']?\s*[:=]\s*["\']?(?:[0-9a-fA-F]{2}:\s*){8}|\b(?:privateExponent|prime[12])["\']?\s*[:=]\s*["\']?(?:0x)?[0-9a-fA-F]{40,}')
RSA = re.compile(rb'\x02\x01[\0\x01]\x02(?:\x81[\x80-\xff]|\x82[\x01-\x08].)', re.S)        # the version, and then the modulus
PKCS8 = re.compile(rb'\x02\x01[\0\x01]\x30[\x05-\x7f]\x06[\x03-\x0b][\x2a\x2b\x60]')       # the version, and then an algorithm
FIELD = re.compile(rb'(?<![\w$-])["\'`]?([dpqDPQ])["\'`]?\s*[:=>]\s*(?:[>|][+-]?\s+)?["\'`]?([\w+/-]{40,})')
DRAWING = re.compile(rb'[MmLlHhVvCcSsQqTtAaZz\d-]+')                                       # the d of an SVG path


def _b64(run):
    """What a run of base64 says, from each of the four places where it can start, because a word may stand before it."""
    run = re.sub(rb'[\s=]', b'', run).translate(bytes.maketrans(b'-_', b'+/'))
    for i in range(4):
        part = run[i:]; more = len(part) % 4
        yield binascii.a2b_base64(part + b'=' * (4 - more) if more > 1 else part[:len(part) - more])


def _unescape(m):
    code = m[1] or m[2] or m[3] or m[4] or m[5]
    if code: n = int(code, 16); return bytes([n]) if n < 256 else b' '
    return {b'n': b'\n', b'r': b'\r', b't': b'\t'}[m[6]] if m[6] else b'' if m[7].endswith(b'\n') else m[7]


def _archives(data, name):
    """(what is inside, or None and why not) for each archive in some bytes. name is None for bytes that we changed on the way: one
    that does not open there is only a broken copy."""
    packed = ANYWHERE.search(data)
    kind = packed and packed[packed.lastindex].decode() or next((k for mark, k in AT_START.items() if data.startswith(mark)), None)
    if data[257:262] == b'ustar': kind = 'tar'
    if re.match(rb'\x30\x82..\x02\x01\x03\x30', data, re.S): kind = 'PKCS#12'
    if kind or (name or '').lower().endswith(ENDINGS): yield None, f'an archive that we do not look into ({kind or name.rsplit(".", 1)[1]})'
    if data.startswith(b'PK\3\4') or b'PK\5\6' in data:
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                if sum(i.file_size for i in z.infolist()) > SMALL or len(z.infolist()) > 2000: yield None, 'a zip that is too large to look into'
                else:
                    for i in z.infolist(): yield z.read(i), ''
        except Exception:
            if name is not None: yield None, 'a zip that we cannot open'
    for m in re.finditer(rb'\x1f\x8b\x08', data):
        try: yield _inflate(data[m.start():], 31), ''
        except OverflowError: yield None, 'a gzip that is too large to look into'
        except (zlib.error, ValueError):
            if not m.start() and name is not None: yield None, 'a gzip that we cannot open'
    for bits in (15, -15):                                                                  # deflate with no mark of its own
        try: inside = _inflate(data, bits)
        except (OverflowError, ValueError, zlib.error): continue
        if len(inside) > 40: yield inside, ''


def _inflate(data, bits):
    z = zlib.decompressobj(bits); out = z.decompress(data, SMALL + 1)
    if len(out) > SMALL: raise OverflowError
    if not z.eof: raise ValueError('cut')
    if bits == 31 and z.unused_data.startswith(b'\x1f\x8b\x08'): out += _inflate(z.unused_data, bits)
    return out


def pieces(data):
    """A text, cut where no key can be cut, or None for what is no text. Each pattern here, and each change of layers(), stays between two of the characters of CUT: a key in the text is whole in one piece.
    So a text of which each piece is clean is clean, and a piece that stands in a hundred versions of a page is read once. A new pattern has to keep to that, or CUT has to change:
    tests/test_keyscan_pieces.mjs puts keys of every kind between real pages, and compares with the whole text."""
    if NO_TEXT.search(data): return None
    out, at = [], 0
    for m in CUT.finditer(data): out.append(data[at:m.end()]); at = m.end()
    return out + [data[at:]]


def layers(data, name='', deep=0, seen=None, one=False):
    """(bytes, why not, changed) for the data itself and for all that lies under it. Bytes are None where we could not look. changed:
    not as they stand in the file, but with escapes taken out or string literals put together. one: a single line with a prefix is
    enough to take it off, for a piece, because the other lines can be in the next one."""
    seen = set() if seen is None else seen
    mark = hashlib.sha256(data).digest()
    if mark in seen: return
    seen.add(mark); yield data, '', name is None
    under, changed = [], []
    for inside, why in _archives(data, name):
        if inside is None: yield None, why, False
        elif deep >= DEEP: yield None, 'an archive in too many others', False
        else: under.append(inside)
    if deep < DEEP:
        bare = data.replace(b'\0', b'') if b'\0' in data else data                          # UTF-16, in both orders
        if bare != data: changed.append(bare)
        if READABLE.search(bare):
            for change in (lambda t: ESCAPE.sub(_unescape, t), lambda t: html.unescape(t.decode('latin-1')).encode('latin-1', 'replace') if b'&' in t else t, lambda t: BESIDE.sub(b'', t)):
                other = change(bare)
                if other != bare: changed.append(other)
            plain = (PREFIXED_ONE if one else PREFIXED).sub(lambda m: PREFIX.sub(b'', m[0]), bare)
            for text in {bare, plain}:
                for m in B64.finditer(text):
                    for out in _b64(m[0]):
                        if READABLE.search(out.replace(b'\0', b'')) or re.match(rb'PK|\x1f\x8b|\x78[\x01\x5e\x9c\xda]', out) or ANYWHERE.search(out): under.append(out)
                        else: yield out, '', name is None                                                 # bytes, with nothing more under them
                for m in HEX.finditer(text):
                    digits = re.sub(rb'0x([0-9a-fA-F])(?![0-9a-fA-F])', rb'0\1', m[0]); digits = re.sub(rb'0x|[^0-9a-fA-F]', b'', digits)
                    under += [binascii.unhexlify(d[:len(d) & ~1]) for d in (digits, digits[1:])]
                for m in DECIMAL.finditer(text):
                    numbers = [int(n) for n in re.findall(rb'\d+', m[0])]
                    if max(numbers) < 256: under.append(bytes(numbers))
    for inside in under: yield from layers(inside, name and '', deep + 1, seen, one)
    for other in changed: yield from layers(other, None, deep + 1, seen, one)


def _numbers(value):
    """The numbers that a text can mean: base64url, hex, or decimal."""
    out = [int.from_bytes(next(_b64(value)), 'big')]
    if re.fullmatch(rb'(0x)?[0-9a-fA-F]+', value): out.append(int(value, 16))
    if value.isdigit() and len(value) < 3000: out.append(int(value))
    return out


def _der(data, at):
    """The numbers of an RSA key from its version on: (n, e, d, p, q). A key that is cut gives ValueError."""
    out = []
    while len(out) < 6:
        if data[at] != 2: raise ValueError('not a number')
        n = data[at + 1]; at += 2
        if n & 0x80: k = n & 0x7f; n = int.from_bytes(data[at:at + k], 'big'); at += k
        if at + n > len(data): raise ValueError('cut')
        out.append(int.from_bytes(data[at:at + n], 'big')); at += n
    return out[1:]


def _pair(data):
    """p and q in the bytes of our short form, or None. The checksum alone is right by chance once in 65,536 times."""
    if len(data) < 515 or data[0] != 1 or binascii.crc_hqx(data[:515], 0xffff): return None
    p, q = int.from_bytes(data[1:257], 'big'), int.from_bytes(data[257:513], 'big')
    return (p, q) if p > 1 and q > 1 and pow(2, p - 1, p) == 1 == pow(2, q - 1, q) else None


def private_keys(data, accepted=(), changed=False):
    """The fingerprint of each private key in one layer of bytes, or some words where the key is cut or of another kind.
    In changed bytes the first line of a PEM block needs something after it: programs and tests put such a line together too."""
    return {k for k in _private_keys(data, accepted, changed) if k not in accepted}


def _private_keys(data, accepted, changed):
    for m in [*PEM.finditer(data), *SHORT.finditer(data)]:
        if changed and m.re is PEM and not re.search(rb'[A-Za-z0-9+/]{30}', data[m.start():m.end() + 400]): continue
        try: yield rsakey.fingerprint_of(m[0].decode('ascii'))
        except ValueError: yield 'that we cannot read'
    for m in OTHERS.finditer(data): yield 'of another kind'
    for m in RSA.finditer(data):
        try:
            n, e, d, p, q = _der(data, m.start())
            yield rsakey.fingerprint(n, e) if n == p * q else 'that we cannot read'
        except (IndexError, ValueError): yield 'that we cannot read'
    for m in PKCS8.finditer(data):
        if not RSA.search(data, m.end(), m.end() + 90): yield 'of another kind'
    for m in re.finditer(rb'\x01', data) if len(data) >= 515 else ():
        pair = _pair(data[m.start():m.start() + 515])
        if pair: yield rsakey.fingerprint(pair[0] * pair[1])
    # The fields of a JWK. The two primes that stand near each other name the key, and then d has to belong to them.
    found = [(m.start(), m[1].lower(), m[2]) for m in FIELD.finditer(data) if (m[2].isdigit() or not DRAWING.fullmatch(m[2])) and (m[1] in b'dD' or len(m[2]) >= 80)]
    primes = [(at, name, n) for at, name, value in found if name != b'd' for n in _numbers(value)]
    whole = [(rsakey.fingerprint(p * q), a, b, p) for a, x, p in primes if x == b'p' for b, y, q in primes if y == b'q' and abs(a - b) < 6000]
    named = set()
    for print_, a, b, p in whole:
        for at, name, value in found:
            if at in (a, b) or (name == b'd' and min(abs(at - a), abs(at - b)) < 6000 and any(n * rsakey.E % (p - 1) == 1 for n in _numbers(value))): named.add((at, print_))
    for at, name, value in found:
        prints = {f for where, f in named if where == at}
        if not prints & set(accepted): yield prints.pop() if len(prints) == 1 else 'that we cannot read'

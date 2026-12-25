#!/usr/bin/env python3
"""words.py: we say "encrypted", and not "locked" (issue 386). Dinis, 24 December 2026: "For a lot of our audience the concept is of 'Encrypted' or 'Secure' are much better".

  python3 tools/words.py            looks at everything that people read, and names each place with an old word. check.py runs it
  python3 tools/words.py --fix      changes what the rules below know, in the sources. Then run the generators and build.py again

Names in the code stay (lock.js, #locked-text, `agent.py lock`), and so do dated pages. A drawing of a lock may be called a lock: see KEEP."""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WHERE = ('website/pages', 'website/parts', 'website/data', 'website/assets/app', 'website/assets/secret', 'website/assets/tools', 'website/assets/designs', 'website/static', 'website/assets/app.webmanifest', 'website/site.json', 'tools/groups', 'tools/use-cases', 'tools/preview.mjs', 'tools/home-pictures.mjs')
DATED = re.compile(r'/articles/|/corrections/|versions\.json$|findings\.json$|static/(storyboards|articles)|/kinds/(jsqr|qr)|/vendor/')
OLD = re.compile(r'(?i)(?<![\w#$/.\-])(un|pad)?lock(s|ed|ing)?(?![\w$/\-]|\.\w|\()')
# What a drawing shows, and a lock that is really one: these words stay.
KEEP = re.compile(r'(?i)open lock that smiles|gives an open lock to|opens the lock|closed lock|and a lock\b|a lock in front|a large padlock|the lock is the key|body of the lock|it is the lock\b|a lock that is open|passkey-unlocked|the drawing of (the|an) open lock|name: \'Open lock\'')

RULES = [(re.compile(a), b) for a, b in [
    (r'\bLock it and make the picture\b', 'Make the picture'),
    (r'\b([Hh]elp)(,| and) not a lock\b', r'\1\2 not a guarantee'),
    (r'\bencrypted file, locked in your browser\b', 'encrypted file or password'), (r'\bgo with another lock\b', 'go with another way to open it'),
    (r'picture with the open lock, or for the public key as text', 'picture of the public key, or for the same as text'), (r'\b([Tt])he picture with (the|their) open lock\b', r'\1he picture with \2 public key'),
    (r'\b([Tt]heir|[Yy]our|[Mm]y|[Ii]ts) open lock\b', r'\1 public key'),
    (r'\b[Aa]n open lock\b', lambda m: ('A' if m[0][0] == 'A' else 'a') + ' public key'), (r'\b([Tt])he open lock\b', r'\1he public key'), (r'Give this to anybody\. It locks\.', 'Give this to anybody. It can only encrypt.'),
    (r'\blocks and unlocks\b', 'encrypts and decrypts'), (r'\bWhat locks and unlocks\b', 'What encrypts and decrypts'),
    (r'\b(an?|no|No) unlocked copy\b', lambda m: ('an' if m[1] in ('a', 'an') else m[1]) + ' unencrypted copy'),
    (r'\bFetch and unlock\b', 'Fetch and open'), (r'\bunlocked by a passkey\b', 'opened with a passkey'),
    (r'\bopen or lock\b', 'open or encrypt'), (r'\b([Tt])o lock and open\b', r'\1o encrypt and open'),
    (r'\bpassphrase or (with )?no lock\b', 'passphrase, or for whoever has it'), (r'\bsecret with no lock\b', 'secret with no passphrase'),
    (r'\bchanges that touch locking\b', 'changes that touch encryption'), (r'\btouches locking\b', 'touches encryption'),
    (r'\bpublic key for locking\b', 'public key for encryption'), (r'\bLock it first\b', 'Encrypt it first'),
    (r'\b([Aa]) locked\b', r'\1n encrypted'), (r'\b([Aa]) lock\b', r'\1 key'), (r'\btheir own lock\b', 'their own key'), (r'\byou give the lock\b', 'you give the public key'),
    (r'\bunlock(s|ed|ing)?\b', lambda m: 'open' + (m[1] or '')), (r'\bUnlock(s|ed|ing)?\b', lambda m: 'Open' + (m[1] or '')),
    (r'\block(s|ed|ing)?\b', lambda m: 'encrypt' + (m[1] or '')), (r'\bLock(s|ed|ing)?\b', lambda m: 'Encrypt' + (m[1] or '')), (r'\bLOCKED\b', 'ENCRYPTED')]]

def spans(path, text):
    """The parts of a file that people read, as (start, end)."""
    if path.endswith(('.js', '.mjs', '.py')): yield from strings(path, text); return
    if path.endswith('.json'):
        for m in re.finditer(r'"((?:[^"\\]|\\.)*)"(\s*:)?', text):
            if ' ' in m[1] and not m[2]: yield m.span(1)
        return
    code = re.compile(r'<!--.*?-->|<script\b(?! type="application/ld).*?</script>|<style\b.*?</style>|<pre\b.*?</pre>|```.*?```|<code[^>]*>.*?</code>|<svg\b(?![^>]*aria-label).*?</svg>', re.S)
    at = 0; holes = [m.span() for m in code.finditer(text)] + [(len(text), len(text))]
    for a, b in sorted(holes):
        if a < at: continue
        for m in re.finditer(r'<[^>]*>|[^<]+|<', text[at:a]):
            s = at + m.start()
            if not m[0].startswith('<') or len(m[0]) == 1:
                for p in re.finditer(r'`[^`\n]*`|[^`]+|`', m[0]):
                    if p[0][0] == '`' and not re.fullmatch(r'`[A-Z][^`#]* [^`#]*`', p[0]): continue       # a button is `Copy the text`, and code is `#id` or `python3 ...`
                    yield s + p.start(), s + p.end()
            else:
                for q in re.finditer(r'\b(?:alt|title|placeholder|aria-label|content|data-message|data-file|data-secret|description)="([^"]*)"', m[0]): yield s + q.start(1), s + q.end(1)
        at = b

def strings(path, text):
    """String literals with a space in them. Not the code in ${...}, not comments."""
    i, n, stack, py = 0, len(text), [], path.endswith('.py')
    def literal(i, quote):
        a = i
        while i < n:
            if text[i] == '\\': i += 2; continue
            if quote == '`' and text.startswith('${', i):
                yield a, i; depth, i = 1, i + 2
                while i < n and depth:
                    c = text[i]
                    if c in '\'"`':
                        for x in literal(i + 1, c):
                            if x[0] == 'end': i = x[1]
                            else: yield x
                        continue
                    depth += (c == '{') - (c == '}'); i += 1
                a = i; continue
            if text.startswith(quote, i): yield a, i; yield 'end', i + len(quote); return
            if quote in '\'"' and text[i] == '\n': yield 'end', i; return
            i += 1
        yield 'end', n
    while i < n:
        if not py and text.startswith('//', i) and (i == 0 or text[i - 1] in ' \t\n;,})'): i = text.find('\n', i); i = n if i < 0 else i; continue
        if not py and text.startswith('/*', i): i = text.find('*/', i) + 2; i = n if i < 2 else i; continue
        if py and text[i] == '#': i = text.find('\n', i); i = n if i < 0 else i; continue
        if not py and text[i] == '/' and re.search(r'[(,=:\[!&|?{};]\s*$', text[max(0, i - 3):i]):          # a regular expression
            m = re.compile(r'/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n])+/\w*').match(text, i)
            if m: i = m.end(); continue
        q = next((q for q in ('"""', "'", '"', '`') if text.startswith(q, i) and (py or q != '"""') and not (py and q == '`')), None)
        if not q: i += 1; continue
        for x in literal(i + len(q), q):
            if x[0] == 'end': i = x[1]
            elif re.search(r'[A-Za-z][ ,.]|\S ', text[x[0]:x[1]]) or ' ' in text[x[0]:x[1]]: yield x

def built():
    """The pages as they are built, in case a text comes from a place that WHERE does not have."""
    top = os.path.join(ROOT, 'www')
    for d, _, fs in os.walk(top):
        for f in sorted(fs):
            p = os.path.join(d, f)
            if f == 'index.html' and not DATED.search(p) and not re.search(r'/www/(versions|storyboards|admin/debriefs|learn/security/found)/', p): yield p

def files():
    for w in WHERE:
        top = os.path.join(ROOT, w)
        for p in [top] if os.path.isfile(top) else sorted(os.path.join(d, f) for d, _, fs in os.walk(top) for f in fs):
            if p.endswith(('.html', '.md', '.js', '.mjs', '.py', '.json')) and not DATED.search(p): yield p

def old(text, a, b):
    """Each old word between a and b that no exception covers."""
    kept = [m.span() for m in KEEP.finditer(text, max(0, a - 40), min(len(text), b + 40))]
    for m in OLD.finditer(text, a, b):
        if text[m.start() - 1:m.start()] in ('"', "'") and text[m.end():m.end() + 1] == text[m.start() - 1:m.start()]: continue      # one word in quotes is a name in the code
        if any(x <= m.start() and m.end() <= y for x, y in kept) or re.search(r'agent\.(py|mjs)\s+$', text[max(0, m.start() - 14):m.start()]) or re.match(r' (PUBLIC-KEY|my-public-key)', text[m.end():m.end() + 16]): continue
        yield m

def fixed(text, a, b):
    out, at = [], a
    marks = [m.span() for m in old(text, a, b)]
    if not marks: return text[a:b]
    # what stays is hidden from the rules
    piece = text[a:b]; hide = [m.span() for m in OLD.finditer(text, a, b) if m.span() not in marks]; stars = []
    for x, y in reversed(hide): stars.append(text[x:y]); piece = piece[:x - a] + f'\x00{len(stars) - 1}\x00' + piece[y - a:]
    for rule, new in RULES:
        piece = rule.sub(lambda m: (new(m) if callable(new) else m.expand(new)) if OLD.search(m[0]) and not re.search(r'[\w#$/\-.]$', piece_before(piece, m)) and not re.match(r'[\w$/\-(]|\.\w', m.string[m.end():]) else m[0], piece)
    return re.sub('\x00(\\d+)\x00', lambda m: stars[int(m[1])], piece)
def piece_before(piece, m): return m.string[max(0, m.start() - 1):m.start()]

def main(fix):
    left = 0
    for p in files():
        text = open(p, encoding='utf-8').read(); parts = sorted(set(spans(p, text)))
        if fix:
            out, at = [], 0
            for a, b in parts:
                if a < at: continue
                out += [text[at:a], fixed(text, a, b)]; at = b
            new = ''.join(out) + text[at:]
            if new != text: open(p, 'w', encoding='utf-8').write(new)
            text = new; parts = sorted(set(spans(p, text)))
        for a, b in parts:
            for m in old(text, a, b):
                left += 1; print(f'{os.path.relpath(p, ROOT)}:{text.count(chr(10), 0, m.start()) + 1}: "{text[max(a, m.start() - 40):min(b, m.end() + 30)].strip()}"')
    if not left and not fix:
        for p in built():
            text = open(p, encoding='utf-8').read()
            for a, b in spans(p, text):
                for m in old(text, a, b): left += 1; print(f'{os.path.relpath(p, ROOT)}: "{text[max(a, m.start() - 40):min(b, m.end() + 30)].strip()}"')
    print(f'FAIL: {left} old words. We say "encrypted", and not "locked": issue 386' if left else 'we say "encrypted", and not "locked"')
    return 1 if left else 0
if __name__ == '__main__': sys.exit(main('--fix' in sys.argv[1:]))

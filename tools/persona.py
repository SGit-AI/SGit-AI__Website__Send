#!/usr/bin/env python3
"""persona.py: we say "persona", and not "identity" (Issues__Send #665). Dinis, 28 December 2026, 14:29:18Z: "Use persona everywhere".

  python3 tools/persona.py          looks at everything that people read, in English and in Portuguese, and names each place with the old word. check.py runs it
  python3 tools/persona.py --fix    changes it in the sources: the English words, the keys of the Portuguese files with them, and the Portuguese words

It reads what people read as tools/words.py does. What stays: names in the code (identity-file.mjs, #identity-name, data-identity), the names in the storage of a
browser and in a file (send.sgit.ai.accts, the mark "send.sgit.ai identity" and the first line of the file of a persona, which old files have and are read by),
and dated pages: versions.json, the articles, the corrections. "Identidade" in Portuguese goes the same way: "persona" is a word of both languages."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import words
ROOT = words.ROOT
OLD = re.compile(r'(?<![\w#$/.\-])(?:[Aa]n )?[Ii]dentit(?:y|ies)(?![\w$/\-]|\.\w)')
OLD_PT = re.compile(r'(?<![\w#$/.\-])[Ii]dentidades?(?![\w$/\-]|\.\w)')
# Written in every file of a persona, and read by it: these stay as they are, so that a file of today opens tomorrow.
KEEP = re.compile(r'send\.sgit\.ai identity|This file is a Send identity with its private keys\. It is not encrypted\. Whoever has it can read what was sent to this identity and sign as it\.')

def en(s):
    def one(m):
        w = m[0]; art = w[:3] if w[:3] in ('an ', 'An ') else ''; w = w[len(art):]
        new = ('Persona' if w[0] == 'I' else 'persona') + ('s' if w.lower().endswith('ies') else '')
        return (('A ' if art[0] == 'A' else 'a ') if art else '') + new
    return OLD.sub(one, s)
def pt(s): return OLD_PT.sub(lambda m: ('Persona' if m[0][0] == 'I' else 'persona') + ('s' if m[0].endswith('s') else ''), s)

def kept(text, a, b): return [m.span() for m in KEEP.finditer(text, max(0, a - 300), min(len(text), b + 300))]
def old(text, a, b, rule=OLD):
    keep = kept(text, a, b)
    for m in rule.finditer(text, a, b):
        if text[m.start() - 1:m.start()] in ('"', "'") and text[m.end():m.end() + 1] == text[m.start() - 1:m.start()]: continue          # one word in quotes is a name in the code
        if any(x <= m.start() and m.end() <= y for x, y in keep): continue
        yield m
def fixed(text, a, b, change=en, rule=OLD):
    marks = list(old(text, a, b, rule))
    if not marks: return text[a:b]
    out, at = [], a
    for m in marks: out += [text[at:m.start()], change(m[0])]; at = m.end()
    return ''.join(out) + text[at:b]

PT = os.path.join(ROOT, 'website', 'lang', 'pt')
def portuguese(fix):
    """The files of Portuguese: an English sentence as the key, its Portuguese as the value. Both change together, so that they still meet."""
    left = []
    for f in sorted(os.listdir(PT)):
        if not f.endswith('.json'): continue
        p = os.path.join(PT, f); text = open(p, encoding='utf-8').read(); data = json.loads(text)
        def walk(d):
            out = {}
            for k, v in d.items():
                if isinstance(v, dict): out[en(k) if fix else k] = walk(v); continue
                if not isinstance(v, str): out[k] = v; continue
                nk = k if KEEP.search(k) else en(k)
                nv = v if KEEP.search(k) else pt(v)
                if not fix and (nk != k or nv != v): left.append(f'{os.path.relpath(p, ROOT)}: "{k[:70]}"')
                out[nk if fix else k] = nv if fix else v
            return out
        new = walk(data)
        if fix:
            if new != data: open(p, 'w', encoding='utf-8').write(json.dumps(new, ensure_ascii=False, indent=1, sort_keys=list(data) == sorted(data)) + '\n')          # sorted again if it was sorted, else in its own order
    return left

MORE = ('website/assets/nav.js', 'website/assets/feedback')          # read by people too, and not in the list of words.py
def files():
    yield from words.files()
    for w in MORE:
        top = os.path.join(ROOT, w)
        for p in [top] if os.path.isfile(top) else sorted(os.path.join(d, f) for d, _, fs in os.walk(top) for f in fs):
            if p.endswith(('.html', '.md', '.js', '.mjs', '.json')) and not words.DATED.search(p): yield p

def main(fix):
    left = 0
    for p in files():
        if p.startswith(PT): continue
        text = open(p, encoding='utf-8').read(); parts = sorted(set(words.spans(p, text)))
        if fix:
            out, at = [], 0
            for a, b in parts:
                if a < at: continue
                out += [text[at:a], fixed(text, a, b)]; at = b
            new = ''.join(out) + text[at:]
            if new != text: open(p, 'w', encoding='utf-8').write(new)
            text = new; parts = sorted(set(words.spans(p, text)))
        for a, b in parts:
            for rule in (OLD, OLD_PT):
                for m in old(text, a, b, rule):
                    left += 1; print(f'{os.path.relpath(p, ROOT)}:{text.count(chr(10), 0, m.start()) + 1}: "{text[max(a, m.start() - 40):min(b, m.end() + 30)].strip()}"')
    for line in portuguese(fix): left += 1; print(line)
    if not left and not fix:
        for p in words.built():
            text = open(p, encoding='utf-8').read()
            for a, b in words.spans(p, text):
                for rule in (OLD, OLD_PT):
                    for m in old(text, a, b, rule): left += 1; print(f'{os.path.relpath(p, ROOT)}: "{text[max(a, m.start() - 40):min(b, m.end() + 30)].strip()}"')
    print(f'FAIL: {left} old words. We say "persona", and not "identity": Issues__Send #665' if left else 'we say "persona", and not "identity"')
    return 1 if left else 0
if __name__ == '__main__': sys.exit(main('--fix' in sys.argv[1:]))

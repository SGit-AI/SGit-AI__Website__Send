#!/usr/bin/env python3
"""lang.py: the words of the site in other languages (Issues__Send #554, #581). They stand in website/lang/<language>/, in small files of JSON: the English sentence, and the other one.
No word of a translation stands in code. The build makes from them what a browser gets: one module for each page, with the words of that page only.

  python3 tools/lang.py missing pt > new.json     only the sentences with no Portuguese yet, or whose English has changed, under the file where they belong. Build the site first
  python3 tools/lang.py add pt new.json           puts the answers of new.json into those files, sorted
  python3 tools/lang.py unused pt                 the sentences that no page has any more; with --remove they go

A translator reads website/lang/<language>/terms.json first, and then new.json. Nothing else has to be read. A new language is a folder: settings.json, card.json, and the files that `missing` fills.
{} stands for what changes, for example a name or a number; {1} and {2} give them another order; {!} is a name that a sender gave, which stays as it is."""
import fnmatch, html, json, re, sys
from html.parser import HTMLParser
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
MOST = 12 * 1024                                                # of one file, in bytes: a translator never reads more than that for one sentence
OTHER = {'settings', 'card', 'terms'}                           # files of a language that are not lists of sentences

DAYS, MONTHS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(), 'January February March April May June July August September October November December'.split()
def read(f): return json.loads(f.read_text(encoding='utf-8'))
def show(data): return json.dumps(data, ensure_ascii=False, indent=1) + '\n'
def folder(root): return root / 'website' / 'lang'
def languages(root=ROOT): return sorted(f.parent.name for f in folder(root).glob('*/settings.json'))
def files(code, root=ROOT): return {f.stem: read(f) for f in sorted((folder(root) / code).glob('*.json')) if f.stem not in OTHER}
def pages(root=ROOT): return read(folder(root) / 'pages.json')['pages']
def of(names, have): return [f for f in have if any(fnmatch.fnmatchcase(f, n) for n in names)]
def slug(url): return url.strip('/').replace('/', '-') or 'home'

# --- what the build makes --------------------------------------------------------------------------------------------

def links(root=ROOT):
    """The link to each language, for <!-- languages --> in a page."""
    return ''.join(f'<a href="?lang={c}" data-lang lang="{c}" hreflang="{c}">{html.escape(read(folder(root) / c / "settings.json")["name"])}</a>' for c in languages(root))

def write(out, root=ROOT):
    """assets/lang/<language>/<page>.mjs, and card.mjs for the card creator. A module, because /secret/ may ask no server for anything, not even for its own words."""
    made, value = '/* Made by tools/lang.py from website/lang/{}/. Do not edit. */\n', lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    cards = []
    for c in languages(root):
        at, have, settings = out / 'assets' / 'lang' / c, files(c, root), read(folder(root) / c / 'settings.json'); at.mkdir(parents=True, exist_ok=True)
        for url, names in pages(root).items():
            words = {en: to for f in of(names, have) for en, to in have[f].items()}
            (at / f'{slug(url)}.mjs').write_text(made.format(c) + f"import {{ speak }} from '../say.mjs'\nspeak({value(settings)}, {value(words)})\n", encoding='utf-8')
        card = folder(root) / c / 'card.json'
        if card.exists(): (at / 'card.mjs').write_text(made.format(c) + f'export default {value({**read(card), "english": settings["english"]})}\n', encoding='utf-8'); cards.append([c, settings['name']])
    (out / 'assets' / 'lang' / 'cards.mjs').write_text(f'/* Made by tools/lang.py: the languages that a card can have, besides English. */\nexport const CARDS = {value(cards)}\n', encoding='utf-8')

def problems(root=ROOT):
    """A sentence for everything that is wrong with the files."""
    out, places = [], lambda s: len(re.findall(r'\{[\d!]?\}', s))
    for c in languages(root):
        s = read(folder(root) / c / 'settings.json')
        if list(s['days']) != DAYS or list(s['months']) != MONTHS: out.append(f'{c}/settings.json: days and months are the seven days and the twelve months in English, in their order')          # say.mjs makes a pattern of them
        out += [f'{c}/{f}.json: "{en[:60]}" stands nowhere on the site any more: python3 tools/lang.py unused {c} --remove' for f, gone in (unused(c, root) if (root / 'www').exists() else {}).items() for en in gone]
        have, seen, used = files(c, root), {}, set()
        for url, names in pages(root).items():
            used |= set(of(names, have)); out += [f'pages.json, {url}: {n} is no file of {c}' for n in names if not of([n], have)]
        out += [f'{c}/{f}.json: no page in pages.json names it' for f in have if f not in used]
        for f in (folder(root) / c).glob('*.json'):
            if f.stat().st_size > MOST: out.append(f'{c}/{f.name} has {f.stat().st_size:,} bytes, and {MOST:,} is the most: cut it in two by what the sentences are about, and name both in website/lang/pages.json')
        for f, words in have.items():
            if list(words) != sorted(words): out.append(f'{c}/{f}.json is not sorted: python3 tools/lang.py add {c}, with nothing after it')
            for en, to in words.items():
                if en in seen: out.append(f'{c}: "{en[:60]}" is in {seen[en]}.json and in {f}.json')
                seen[en] = f
                if places(to) != places(en): out.append(f'{c}/{f}.json: "{en[:60]}" does not have the same places for what changes')
                if len(re.findall(r'\{\}', en)) > 3: out.append(f'{c}/{f}.json: "{en[:60]}" has more than three places: a long text could keep the browser busy with it')
                if '<' in to or '\u2014' in to: out.append(f'{c}/{f}.json: "{en[:60]}" has a < or a long dash')
    return [f'lang: {x}' for x in out]

# --- what a translator needs -------------------------------------------------------------------------------------------

tidy = lambda s: re.sub(r'\s+', ' ', s).strip()

class Texts(HTMLParser):
    """The texts of a page as assets/lang/say.mjs sees them: each text by itself, and four attributes. What a sender writes is left out (THEIRS in say.mjs), and what stands there without JavaScript, because then no word changes."""
    VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
    def __init__(self, theirs):
        super().__init__(convert_charrefs=True); self.theirs = {x.strip() for x in theirs.split(',')}; self.at, self.out, self.held = [], [], ''
    def leave(self, tag, a): return tag == 'noscript' or tag in self.theirs or a.get('translate') == 'no' or f"#{a.get('id')}" in self.theirs or any(f'.{c}' in self.theirs for c in (a.get('class') or '').split()) or 'data-lang' in a
    def flush(self): self.out.append(tidy(self.held)); self.held = ''
    def handle_starttag(self, tag, attrs):
        self.flush(); a = dict(attrs); skip = bool(self.at and self.at[-1][1]) or self.leave(tag, a) or tag == 'head'
        if not skip: self.out += [tidy(a[k]) for k in ('aria-label', 'placeholder', 'title', 'alt') if a.get(k)]
        if tag == 'title': skip = False
        if tag not in self.VOID: self.at.append((tag, skip))
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID and self.at: self.at.pop()
    def handle_endtag(self, tag):
        self.flush()
        while self.at and self.at.pop()[0] != tag: pass
    def handle_data(self, data):
        if self.at and not self.at[-1][1]: self.held += data

def said(url, root=ROOT):
    """The texts of a page that stand in its HTML, as the build made it."""
    t = Texts(re.search(r"const THEIRS = '([^']+)'", (root / 'website/assets/lang/say.mjs').read_text(encoding='utf-8'))[1])
    t.feed((root / 'www' / url.strip('/') / 'index.html').read_text(encoding='utf-8')); t.close(); return list(dict.fromkeys(x for x in t.out if x))

def modules_of(url, root=ROOT):
    """The code of a page: every module that it can load, also after a press."""
    seen, todo = {}, [m[1] for m in re.finditer(r'<script[^>]*\bsrc="(?:/r/[0-9a-f]+)?/assets/([^"]+)"', (root / 'www' / url.strip('/') / 'index.html').read_text(encoding='utf-8'))]
    base = root / 'website' / 'assets'
    while todo:
        f = (base / todo.pop()).resolve()
        if f in seen or not f.exists() or 'lang' in f.relative_to(base).parts: continue
        seen[f] = text = f.read_text(encoding='utf-8')
        for m in re.finditer(r'''(?:from|import)\s*\(?\s*['"`]([^'"`]+)['"`]''', text):
            if m[1].startswith('.'): todo.append((f.parent / m[1]).resolve().relative_to(base).as_posix() if base in (f.parent / m[1]).resolve().parents else '')
            elif m[1].startswith('/assets/'): todo.append(m[1][8:])
    return seen

def literals(text):
    """The strings of a module, without its comments: 'one', "two" and `three ${x}`, where what is put in becomes {}."""
    out, i, n, depth = [], 0, len(text), []
    while i < n:
        c = text[i]
        if text.startswith('//', i) and text[i - 1:i] != ':' : i = (text.find('\n', i) + 1 or n); continue
        if text.startswith('/*', i): i = (text.find('*/', i) + 2 or n); continue
        if c == '/' and re.search(r'(?:[(,=:!&|?{};\n]|=>|return)\s*$', text[max(0, i - 12):i]):          # a pattern: its quotes are none
            m = re.match(r'/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n\[])+/[a-z]*', text[i:])
            if m: i += m.end(); continue
        if c in '\'"':
            m = re.match(r"'(?:\\.|[^'\\\n])*'" if c == "'" else r'"(?:\\.|[^"\\\n])*"', text[i:])
            if m: out.append(plain(m[0][1:-1])); i += m.end(); continue
        if c == '`' or c == '}' and depth and depth[-1][1] == 0:
            if c == '`': got, i = '', i + 1
            else: got, i = depth.pop()[0] + '{}', i + 1
            while i < n and text[i] != '`' and not text.startswith('${', i): got += text[i:i + 2] if text[i] == '\\' else text[i]; i += 2 if text[i] == '\\' else 1
            if text.startswith('${', i): depth.append([got, 0]); i += 2
            else: out.append(plain(got)); i += 1
            continue
        if depth: depth[-1][1] += {'{': 1, '}': -1}.get(c, 0)
        i += 1
    return out

plain = lambda s: tidy(re.sub(r'\\n', ' ', re.sub(r'\\u\{?([0-9a-fA-F]{4,6})\}?', lambda m: chr(int(m[1], 16)), s)).replace("\\'", "'").replace('\\"', '"').replace('\\`', '`'))
def form(en): return re.compile(re.escape(en).replace(r'\{\}', '(.+?)') + '$')

def pattern(words):
    """Is this text in the list? As say.mjs does it: whole, or a sentence with {} in it. What stands in a {} is a name, a number, or a sentence of the list too: '{}, {}' alone says nothing about two sentences."""
    whole, forms = set(words), sorted((w for w in words if '{}' in w), key=len, reverse=True); forms = [form(w) for w in forms]
    def listed(t, deep=0):
        if t in whole: return True
        m = next((m for f in forms if (m := f.match(t))), None)
        return bool(m) and all(len(x.split()) < 4 or deep < 2 and listed(x, deep + 1) for x in m.groups())
    return listed

def names(root=ROOT): return set(read(folder(root) / 'pages.json')['same'])
def same(t, known): return t in known or not re.search(r'[A-Za-z]{2}', t) or bool(re.fullmatch(r'(https?://)?[\w.-]+\.(ai|com|org)(/\S*)?', t))

def missing(code, root=ROOT, code_too=False):
    """{ file: { English: '' } }: the sentences in the HTML of the pages that the list does not have. code_too: also strings of their code that look like a sentence, and may never be seen there."""
    have, names_of, known, found = files(code, root), pages(root), names(root), {}
    listed = pattern([en for w in have.values() for en in w])
    for url in names_of:
        texts = said(url, root) if not code_too else [s for t in modules_of(url, root).values() for s in literals(t) if re.match(r"[A-Z][A-Za-z']* .*[a-z]", s)]
        for t in texts:
            if not listed(t) and not same(t, known): found.setdefault(t, []).append(url)
    out, room = {}, {f: (folder(root) / code / f'{f}.json').stat().st_size for f in have}
    for t, urls in found.items():
        fits = [f for f in have if all(f in of(names_of[u], have) for u in urls)]; best = [f for f in fits if not any(f in of(n, have) for u, n in names_of.items() if u not in urls)]
        f = min(best or fits or have, key=room.get, default='words'); room[f] = room.get(f, 0) + 3 * len(t); out.setdefault(f, {})[t] = ''
    return out

#   sentences that open.js and secret.mjs make of many small pieces, so that no file has them as they are
MADE = re.compile(r'^\{\}, encrypted\. It can be opened|^This secret ended on|Our page opens this link for anyone|Our page opens these two pictures|^Plain, |^\{\} · view · |^\d [A-Z]|^\{\}, (QR|plain)')

def unused(code, root=ROOT):
    """The sentences that stand nowhere in the site any more: they are gone, or their English has changed."""
    at = [f for d in ('pages', 'parts', 'assets') for f in (root / 'website' / d).rglob('*') if f.suffix in ('.html', '.js', '.mjs', '.json')] + [root / 'website/site.json', *(root / 'tools').glob('*.py'), *(root / 'www' / u.strip('/') / 'index.html' for u in pages(root))]
    clean = lambda s: tidy(re.sub(r'\\([\'"`])', r'\1', s).replace('&#8230;', '…').replace('&amp;', '&').replace('<wbr>', '')); all_ = clean('\n'.join(f.read_text(encoding='utf-8') for f in at if f.name != 'lang.py'))
    def put(x):          # "This ${what} is encrypted": most of its runs of three words are there. The names of kinds of files are made of two words
        w = x.split(' '); runs = [' '.join(w[i:i + 3]) for i in range(len(w) - 2)]
        return bool(re.fullmatch(r'\w+ (picture|movie|sound|table)', x)) or bool(runs) and sum(r in all_ for r in runs) / len(runs) > .6
    code_ = [form(s) for s in {s for f in at if f.suffix in ('.js', '.mjs') and 'vendor' not in f.parts for s in literals(f.read_text(encoding='utf-8')) if '{}' in s} if len(re.findall(r'[A-Za-z]{2,}', s)) > 3]          # `This ${noun} is encrypted`
    gone = lambda en: not MADE.search(en) and not any(f.match(en) for f in code_) and any(x not in all_ and not put(x) for x in (clean(p) for p in en.split('{}')) if re.search('[A-Za-z]{3}', x))
    return {f: g for f, w in files(code, root).items() if (g := [en for en in w if gone(en)])}

def add(code, new, root=ROOT):
    """Puts { file: { English: answer } } into the files, sorted. What has no answer yet waits. Gives (how many, how many wait)."""
    have, n, waits = files(code, root), 0, 0
    for f, words in new.items():
        if f in OTHER or not re.fullmatch(r'[a-z][a-z-]*', f): raise SystemExit(f'{f} is no name for a file of sentences')
        for en, to in words.items():
            if not to.strip(): waits += 1; continue
            for other in have.values(): other.pop(en, None)
            have.setdefault(f, {})[en] = to; n += 1
    for f, words in have.items(): (folder(root) / code / f'{f}.json').write_text(show(dict(sorted(words.items()))), encoding='utf-8')
    return n, waits

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) < 2 or args[0] not in ('missing', 'add', 'unused') or args[1] not in languages(): sys.exit(__doc__)
    what, code = args[:2]
    if what == 'missing':
        got = missing(code, code_too='--code' in sys.argv); print(show(got), end='')
        print(f'{sum(map(len, got.values()))} without {code}' + ('' if '--code' in sys.argv else ', in the pages as they load. With --code: also strings of their code that may be a sentence, to look through'), file=sys.stderr)
    if what == 'add':
        n, waits = add(code, json.loads(Path(args[2]).read_text(encoding='utf-8')) if len(args) > 2 else {}); wrong = [p for p in problems() if p.startswith('lang: ' + code) or 'pages.json' in p]
        print('\n'.join([f'{n} added, {waits} with no answer yet', *wrong])); sys.exit(1 if wrong else 0)
    if what == 'unused':
        got = unused(code); print(show(got), end='')
        if '--remove' in sys.argv:
            for f, gone in got.items(): at = folder(ROOT) / code / f'{f}.json'; at.write_text(show({en: to for en, to in read(at).items() if en not in gone}), encoding='utf-8')

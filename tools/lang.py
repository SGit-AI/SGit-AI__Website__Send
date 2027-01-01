#!/usr/bin/env python3
"""lang.py: the words of the site in other languages (Issues__Send #554, #581). They stand in website/lang/<language>/, in small files of JSON: the English sentence, and the other one.
No word of a translation stands in code. The build makes from them what a browser gets: one module for each page, with the words of that page only.

  python3 tools/lang.py missing pt > new.json     only the sentences with no Portuguese yet, or whose English has changed, under the file where they belong. Build the site first
  python3 tools/lang.py add pt new.json           puts the answers of new.json into those files, sorted
  python3 tools/lang.py unused pt                 the sentences that no page has any more; with --remove they go

A translator reads website/lang/<language>/terms.json first, and then new.json. Nothing else has to be read. A new language is a folder: settings.json, card.json, and the files that `missing` fills.
messages.json has the few words of Messages that come in this language, though its page is in English (assets/feedback/full.mjs). ask.json has the words of Ask Send that stand on no page: its questions, its buttons. What it quotes from a page is found in the words of that page (quote).
{} stands for what changes, for example a name or a number; {1} and {2} give them another order; {!} is a name that a sender gave, which stays as it is."""
import fnmatch, html, json, re, sys
from html.parser import HTMLParser
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
MOST = 12 * 1024                                                # of one file, in bytes: a translator never reads more than that for one sentence
OTHER = {'settings', 'card', 'terms', 'ask', 'messages', 'pictures'}   # files of a language that are not lists of sentences. pictures: the words on our made-up pictures (tools/picture-words.mjs)

DAYS, MONTHS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(), 'January February March April May June July August September October November December'.split()
HOST = re.compile(r'https?://|\b(?:[a-z0-9-]+\.)+(?:ai|app|br|co|com|dev|eu|io|me|net|org|pt|uk)\b', re.I)          # an address, or what looks like one
def read(f): return json.loads(f.read_text(encoding='utf-8'))
def show(data): return json.dumps(data, ensure_ascii=False, indent=1) + '\n'
def folder(root): return root / 'website' / 'lang'
def languages(root=ROOT): return sorted(f.parent.name for f in folder(root).glob('*/settings.json'))
def files(code, root=ROOT): return {f.stem: read(f) for f in sorted((folder(root) / code).glob('*.json')) if f.stem not in OTHER}
def pages(root=ROOT): return read(folder(root) / 'pages.json')['pages']
def whole(root=ROOT): return read(folder(root) / 'pages.json')['whole']          # the pages that have an address of their own in each language, as /pt/examples/
def of(names, have): return [f for f in have if any(fnmatch.fnmatchcase(f, n) for n in names)]
def slug(url): return url.strip('/').replace('/', '-') or 'home'

# --- what the build makes --------------------------------------------------------------------------------------------

def links(root=ROOT):
    """The link to each language, for <!-- languages --> in a page."""
    return ''.join(f'<a href="?lang={c}" data-lang lang="{c}" hreflang="{c}">{html.escape(read(folder(root) / c / "settings.json")["name"])}</a>' for c in languages(root))

def write(out, root=ROOT):
    """assets/lang/<language>/<page>.mjs, and card.mjs for the card creator. A module, because /secret/ may ask no server for anything, not even for its own words."""
    made, value = '/* Made by tools/lang.py from website/lang/{}/. Do not edit. */\n', lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    (out / 'assets/ask/words.mjs').write_text(ask(root), encoding='utf-8')
    cards, links = [], {'whole': whole(root), 'pages': [u for u in pages(root) if u not in whole(root)]}          # for the links that the code of a page makes: say.mjs does what link() of page_in does
    for c in languages(root):
        at, have, settings = out / 'assets' / 'lang' / c, files(c, root), read(folder(root) / c / 'settings.json'); at.mkdir(parents=True, exist_ok=True)
        for url, names in pages(root).items():
            words = {en: to for f in of(names, have) for en, to in have[f].items()}
            (at / f'{slug(url)}.mjs').write_text(made.format(c) + f"import {{ speak }} from '../say.mjs'\nspeak({value(settings)}, {value(words)}, {value(links)})\n", encoding='utf-8')
        card = folder(root) / c / 'card.json'
        if card.exists(): (at / 'card.mjs').write_text(made.format(c) + f'export default {value({**read(card), "english": settings["english"]})}\n', encoding='utf-8'); cards.append([c, settings['name']])
        messages = folder(root) / c / 'messages.json'
        if messages.exists(): (at / 'messages.mjs').write_text(made.format(c) + f'export default {value(read(messages))}\n', encoding='utf-8')
    (out / 'assets' / 'lang' / 'cards.mjs').write_text(f'/* Made by tools/lang.py: the languages that a card can have, besides English. */\nexport const CARDS = {value(cards)}\n', encoding='utf-8')

def quote(words, text):
    """A few sentences of a page, in the other language, out of the words of that page. An entry of the list can be a part of the text, or the text a few whole sentences of an entry that has as many in both languages. None: it cannot be put together."""
    have, cut = {}, lambda s: re.split(r'(?<=[.?!])\s+', s)
    for en, to in words.items():
        a, b = cut(tidy(en)), cut(tidy(to))
        if len(a) == len(b) > 1: have.update({' '.join(a[i:j]): ' '.join(b[i:j]) for i in range(len(a)) for j in range(i + 1, len(a) + 1)})
    have.update({tidy(en): tidy(to) for en, to in words.items()}); known = sorted((en for en in have if en and '{}' not in en), key=len, reverse=True)
    def rest(at):
        if at == len(text): return ''
        for en in known:
            end = at + len(en)
            if text.startswith(en, at) and not (end < len(text) and en[-1].isalnum() and text[end].isalnum()) and (more := rest(end)) is not None: return have[en] + more
        if not text[at].isalnum() and (more := rest(at + 1)) is not None: return text[at] + more          # a space, a full stop or a star between two parts
    return rest(0)

def ask(root=ROOT):
    """assets/ask/words.mjs: the words of Ask Send in each language (Issues__Send #951). In its code w('...') is a word of its own, in ask.json, and s('...') is quoted from the page that the answer names."""
    code = {f.name: f.read_text(encoding='utf-8') for f in sorted((root / 'website/assets/ask').glob('*.mjs'))}; own = list(dict.fromkeys(x for t in code.values() for x in re.findall(r"\bw\('([^']+)'\)", t))); out, wrong = {}, []
    for c in languages(root):
        have, mine, said = files(c, root), read(folder(root) / c / 'ask.json'), {}
        wrong += [f'{c}/ask.json: "{x}" is missing' for x in own if not mine.get(x)] + [f'{c}/ask.json: "{x}" stands nowhere in website/assets/ask/ any more' for x in mine if x not in own]
        wrong += [f'{c}/ask.json: "{x}" does not have the same places for what changes' for x in own if mine.get(x, x).count('{}') != x.count('{}')]
        at = None
        for page, text in re.findall(r"\bpage: '([^']+)'|\bs\('([^']+)'\)", code['answers.mjs']):
            if page: at = {en: to for f in of(pages(root).get(page, []), have) for en, to in have[f].items()}; where = page; continue
            said[text] = quote(at, text)
            if said[text] is None: wrong.append(f'{c}: "{text}" cannot be put together from the words of {where}. Quote whole sentences of that page')
        out[c] = {**{x: mine.get(x) for x in own}, **said}
    if wrong: raise SystemExit('Ask Send:\n  ' + '\n  '.join(wrong))
    return ('/* Made by tools/lang.py from website/lang/. Do not edit. */\n' f'const OTHER = {json.dumps(out, ensure_ascii=False, separators=(",", ":"))}\n'
            '/** A word of ours, and a sentence of a page: { en, pt }. */\nexport const w = en => ({ en, ...Object.fromEntries(Object.entries(OTHER).map(([lang, words]) => [lang, words[en]])) }), s = w\n')

def translator(words):
    """What assets/lang/say.mjs does with a text, for the HTML of a page. None: the list does not have it."""
    exact = {en: to for en, to in words.items() if '{}' not in en}; forms = [(form(en), to, len(re.findall('[A-Za-z]{2,}', en)) < 2) for en, to in sorted(words.items(), key=lambda w: -len(w[0])) if '{}' in en]
    def turn(t, deep=0):
        if t in exact: return exact[t]
        for f, to, loose in forms:
            m = f.match(t)
            if not m or loose and any(len(x.split(' ')) > 4 and x not in exact for x in m.groups()): continue
            n = iter(range(1, 99))
            def part(p):
                it = m[int(p[1])] if p[1].isdigit() else m[next(n)]
                return it if p[1] == '!' else (turn(it, deep + 1) if deep < 2 else None) or it
            return re.sub(r'\{([\d!]?)\}', part, to)
        return None
    return turn

def in_words(code, url, text, root=ROOT):
    """One text as this page has it in that language."""
    have = files(code, root); return translator({en: to for f in of(pages(root)[url], have) for en, to in have[f].items()})(text) or text

TAGS = re.compile(r'(<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>|<[^>]*>)', re.S)

def page_in(code, url, text, root=ROOT):
    """The HTML of a page in another language, from the English one that the build made: its texts, its links, and what a search engine reads. The code of the page is the same."""
    site = read(root / 'website/site.json')
    settings, have, host = read(folder(root) / code / 'settings.json'), files(code, root), site['host']; turn = translator({en: to for f in of(pages(root)[url], have) for en, to in have[f].items()})
    theirs = Texts(theirs_of(root)); at, out, english = [], [], []          # english: an <a> that leads to a page with no version in this language (Issues__Send #617)
    def said_(s, quote=False):
        t = tidy(html.unescape(s)); to = turn(t) if t else None
        return s if to is None else re.match(r'\s*', s)[0] + html.escape(to, quote=quote) + re.search(r'\s*$', s)[0]
    def link(m):          # to the page in this language when there is one, and with the language when it is one that changes by itself
        path, rest = re.match(r'([^?#]*)(.*)', html.unescape(m[2]), re.S).groups()
        if path in whole(root): return f'{m[1]}"/{code}{path}{html.escape(rest)}"'
        if path in pages(root): return f'{m[1]}"{path}{html.escape((rest.split("#")[0] + "&" if rest.startswith("?") else "?") + "lang=" + code + ("#" + rest.split("#", 1)[1] if "#" in rest else ""))}"'
        return m[0]
    def ours(m):          # a picture with words on it, or a folder of them, that stands in website/assets/<language>/ too (Issues__Send #820)
        return f'{m[1]}/assets/{code}/{m[2]}"' if (root / 'website/assets' / code / m[2]).exists() else m[0]
    for piece in TAGS.split(text):
        if not piece.startswith('<'): out.append(piece if at and at[-1][1] else said_(piece)); continue
        m = re.match(r'<(/?)([a-zA-Z][\w-]*)', piece)
        if not m or piece.startswith(('<script', '<style')): out.append(piece); continue
        tag = m[2].lower()
        if m[1]:
            while at and at.pop()[0] != tag: pass
            if tag == 'a' and english and english[-1][0] == len(at):
                _, menu = english.pop()
                hint = f' <span class="en-only">{html.escape(settings["english_only"])}</span>'
                piece = hint + piece if menu else piece + hint          # keep a menu item's hint inside its clickable row
            out.append(piece)
            continue
        a = dict((k, v) for k, v in re.findall(r'([\w:-]+)(?:="([^"]*)")?', piece[len(m[0]):])); skip = bool(at and at[-1][1]) or theirs.leave(tag, a)
        piece = re.sub(r'(\s(?:aria-label|placeholder|alt' + ('' if skip else '|title') + r')=)"([^"]*)"', lambda x: f'{x[1]}"{said_(x[2], True)}"', piece)          # the label of a box of code is ours, as in say.mjs
        if not skip:
            if tag == 'meta' and a.get('property') == 'og:title':
                # Some catalogues translate only the full browser title. Remove the suffix after translation.
                title = html.unescape(said_(re.search(r'<title>(.*?)</title>', text, re.S)[1]))
                preview = html.escape(title.removesuffix(', ' + site['name']))
                piece = re.sub(r'content="[^"]*"', lambda _: f'content="{preview}"', piece)
            elif tag == 'meta' and re.search(r'(?:name|property)="(?:description|og:description|og:image:alt|twitter:title|twitter:description|twitter:image:alt)"', piece): piece = re.sub(r'(\scontent=)"([^"]*)"', lambda x: f'{x[1]}"{said_(x[2], True)}"', piece)
            if tag == 'a':
                href = re.search(r'\shref="(/[^"?#]*)', piece)
                menu = ('sl' in (a.get('class') or '').split() and 'data-designs' not in a
                        and 'hreflang' not in a and href and not href[1].startswith('//') and any(t == 'nav' for t, _ in at))
                if (href and href[1].endswith('/') and settings.get('english_only')
                        and (menu or any(t in ('main', 'footer') for t, _ in at))
                        and href[1] not in whole(root) and href[1] not in pages(root)):
                    piece = piece[:-1] + ' hreflang="en">' if 'hreflang=' not in piece else piece
                    english.append((len(at), menu))
                piece = re.sub(r'(\shref=)"(/[^"]*)"', link, piece)
        piece = re.sub(r'(\s(?:src|data-front|data-folder)=")/assets/([^"]+)"', ours, piece)
        if tag == 'html': piece = re.sub(r'lang="[^"]*"', f'lang="{settings["code"]}"', piece)
        if tag == 'link' and 'rel="canonical"' in piece or 'property="og:url"' in piece: piece = piece.replace(host + url, f'{host}/{code}{url}')
        if tag not in Texts.VOID and not piece.endswith('/>'): at.append((tag, skip))
        out.append(piece)
    return ''.join(out).replace('</head>', f'<script type="module" src="/assets/lang/{code}/{slug(url)}.mjs"></script>\n</head>', 1)

def others(url, root=ROOT, code=None):
    """For the head of a page that has an address in each language: where the others are. A search engine reads it, and assets/lang.js."""
    if url not in whole(root): return ''
    host = read(root / 'website/site.json')['host']
    return ''.join(f'<link rel="alternate" hreflang="{c}" href="{host}{at}{url}">\n' for c, at in [('en', ''), *((c, '/' + c) for c in languages(root))]) + '<script src="/assets/lang.js"></script>\n'

def foot(url, root=ROOT):
    """The link to the same page in the other language, in the foot."""
    return ''.join(f'<a href="/{c}{url}?lang={c}" lang="{c}" hreflang="{c}" data-other>{html.escape(read(folder(root) / c / "settings.json")["name"])}</a> · ' for c in languages(root)) if url in whole(root) else ''

def bar(url, here='en', root=ROOT):
    """The languages at the top of every page, each with one press (Issues__Send #676). A page that has no version in the other language leads to the first page in it, and says so."""
    def one(c):
        name = 'English' if c == 'en' else read(folder(root) / c / 'settings.json')['name']; at = '' if c == 'en' else f'/{c}'
        to = f'{at}{url}?lang={c}' if url in whole(root) else f'?lang={c}' if url in pages(root) else url if c == 'en' else f'{at}/?lang={c}'
        return f'<a href="{html.escape(to)}" lang="{c}" hreflang="{c}" translate="no" aria-label="{html.escape(name)}" title="{html.escape(name)}"{" aria-current=" + chr(34) + "true" + chr(34) if c == here else ""}>{c.upper()}</a>'
    label = 'Language' if here == 'en' else read(folder(root) / here / 'every-page.json')['Language']
    return f'<div class="sg-lang" role="group" aria-label="{html.escape(label)}">' + ''.join(map(one, ['en', *languages(root)])) + '</div>'

def write_pages(out, rewrite, preload, root=ROOT):
    """out/<language>/<page>/index.html, for every page that is whole. The words come from website/lang/. rewrite: gives an address of code this build's folder (tools/versions.py). preload: the lines for the modules of a page (tools/modules.py), because this one has more."""
    import versions
    made = []
    site = read(root / 'website/site.json')
    for c in languages(root):
        previews = versions.preview_urls(out, site, c)
        for url in whole(root):
            english = f'<a href="{url}?lang=en" lang="en" hreflang="en" data-other>English</a>'
            text = (out / url.strip('/') / 'index.html').read_text(encoding='utf-8'); text = re.sub(rf'<a href="/{c}{re.escape(url)}\?lang={c}"[^>]*data-other>[^<]*</a>', lambda m: '\0', text); text = re.sub(r'<div class="sg-lang".*?</div>', '\1', text)
            to = out / c / url.strip('/') / 'index.html'; to.parent.mkdir(parents=True, exist_ok=True); t = rewrite(page_in(c, url, text, root).replace('\0', english).replace('\1', bar(url, c, root)), previews); lines = re.search(r'(?:<link rel="modulepreload"[^\n]*\n)+', t); to.write_text(t.replace(lines[0], preload(t)) if lines else t.replace('</head>', preload(t) + '</head>', 1), encoding='utf-8'); made.append(f'/{c}{url}')
    return made

def questions(root=ROOT):
    """The lines of every question that the browser itself asks: sure() of ui.js. They stand before something is deleted, so what is named in them, a file, a person, a fingerprint or a number, is never put into other words."""
    out = []
    for f in (root / 'website/assets').rglob('*.js'):
        text = f.read_text(encoding='utf-8')
        for m in re.finditer(r'(?<![\w.])sure\(', text):
            line = literals(text[m.end():].split('\n')[0].replace('\\n', '\u241e'))          # the lines of a question go through the list one by one
            out += [x.strip() for s in line for x in re.split('\u241e+', s) if x.strip()]
    return out

def problems(root=ROOT):
    """A sentence for everything that is wrong with the files."""
    asks = [re.compile(form(q).pattern.replace('(.+?)', '(.*?)')) for q in questions(root) if len(re.findall('[A-Za-z]{2,}', q)) > 1]
    out, places = [], lambda s: len(re.findall(r'\{[\d!]?\}', s))
    for c in languages(root):
        s = read(folder(root) / c / 'settings.json')
        if list(s['days']) != DAYS or list(s['months']) != MONTHS: out.append(f'{c}/settings.json: days and months are the seven days and the twelve months in English, in their order')          # say.mjs makes a pattern of them
        out += [f'{c}/{f}.json: "{en[:60]}" stands nowhere on the site any more: python3 tools/lang.py unused {c} --remove' for f, gone in (unused(c, root) if (root / 'www').exists() else {}).items() for en in gone]
        have, seen, used = files(c, root), {}, set()
        for url, names in pages(root).items():
            used |= set(of(names, have)); out += [f'pages.json, {url}: {n} is no file of {c}' for n in names if not of([n], have)]
        out += [f'{c}/{f}.json: no page in pages.json names it' for f in have if f not in used]
        for url, names in pages(root).items() if (root / 'www').exists() else ():          # a sentence that the list has, and that this page does not load, stays in English on it
            mine = {en for f in of(names, have) for en in have[f]}
            out += [f'pages.json, {url}: "{t[:60]}" is in {f}.json, and this page does not load that file. Put the sentence in one that it loads: every-words.json is for all pages' for t in dict.fromkeys(said(url, root)) if t not in mine for f in have if have[f].get(t, t) != t]
        for f in (folder(root) / c).glob('*.json'):
            if f.stat().st_size > MOST: out.append(f'{c}/{f.name} has {f.stat().st_size:,} bytes, and {MOST:,} is the most: cut it in two by what the sentences are about, and name both in website/lang/pages.json')
        every = {en: to for words in have.values() for en, to in words.items()}
        for f, words in have.items():
            if list(words) != sorted(words): out.append(f'{c}/{f}.json is not sorted: python3 tools/lang.py add {c}, with nothing after it')
            for en, to in words.items():
                if en in seen: out.append(f'{c}: "{en[:60]}" is in {seen[en]}.json and in {f}.json')
                seen[en] = f
                if places(to) != places(en): out.append(f'{c}/{f}.json: "{en[:60]}" does not have the same places for what changes')
                if len(re.findall(r'\{\}', en)) > 3: out.append(f'{c}/{f}.json: "{en[:60]}" has more than three places: a long text could keep the browser busy with it')
                if new := set(HOST.findall(to)) - set(HOST.findall(en)): out.append(f'{c}/{f}.json: "{en[:60]}" names an address that its English does not have: {", ".join(sorted(new))}')          # somebody sends it on to a friend
                if any(q.match(en) for q in asks) and to.count('{!}') < len(re.findall(r'(?<!sent on )\{\}', en)): out.append(f'{c}/{f}.json: "{en[:60]}" is a question before something is deleted: what is named in it is {{!}}, so that it stays as it is')
                for q in re.findall('["\u201c]([^"\u201d]+)["\u201d]', en):          # a page that says what another page shows: both in the same words
                    shows, code = every.get(q), re.search(r' (E[A-Z]+)$', q)
                    if not shows and code: shows = every.get(q[:code.start()])
                    if shows and re.sub(r'\{[\d!]?\}', '', shows).strip(' .') not in to: out.append(f'{c}/{f}.json: "{en[:60]}" says what a page shows, "{q[:60]}", and there it is "{shows[:80]}"')
                if (en, to) != (tidy(en), tidy(to)): out.append(f'{c}/{f}.json: "{en[:60]}" has a space at an end, two in a row or a new line, in one of the languages: a page looks up one line, without them, and never finds it')          # tidy() in say.mjs; the space on the page stays
                if '<' in to or '\u2014' in to: out.append(f'{c}/{f}.json: "{en[:60]}" has a < or a long dash')
    return [f'lang: {x}' for x in out]

# --- what a translator needs -------------------------------------------------------------------------------------------

tidy = lambda s: re.sub(r'\s+', ' ', s).strip()

class Texts(HTMLParser):
    """The texts of a page as assets/lang/say.mjs sees them: each text by itself, and four attributes. What a sender writes is left out (THEIRS in say.mjs), and what stands there without JavaScript, because then no word changes."""
    VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
    def __init__(self, theirs, whole=True):
        super().__init__(convert_charrefs=True); self.whole = whole          # with an address of its own, what stands there without JavaScript changes too, and what a search engine reads
        self.theirs = {x.strip() for x in theirs.split(',')}; self.at, self.out, self.held = [], [], ''
    def leave(self, tag, a): return tag == 'noscript' and not self.whole or tag in self.theirs or a.get('translate') == 'no' or f"#{a.get('id')}" in self.theirs or any(f'.{c}' in self.theirs for c in (a.get('class') or '').split()) or 'data-lang' in a or 'data-other' in a
    def flush(self): self.out.append(tidy(self.held)); self.held = ''
    def handle_starttag(self, tag, attrs):
        self.flush(); a = dict(attrs); skip = bool(self.at and self.at[-1][1]) or self.leave(tag, a) or tag == 'head'
        if not skip: self.out += [tidy(a[k]) for k in ('aria-label', 'placeholder', 'title', 'alt') if a.get(k)]
        if tag == 'title': skip = False
        if tag == 'meta' and self.whole and (a.get('name') == 'description' or a.get('property') == 'og:image:alt'): self.out.append(tidy(a.get('content') or ''))
        if tag not in self.VOID: self.at.append((tag, skip))
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID and self.at: self.at.pop()
    def handle_endtag(self, tag):
        self.flush()
        while self.at and self.at.pop()[0] != tag: pass
    def handle_data(self, data):
        if self.at and not self.at[-1][1]: self.held += data

def theirs_of(root): return re.search(r"const THEIRS = '([^']+)'", (root / 'website/assets/lang/say.mjs').read_text(encoding='utf-8'))[1]

def said(url, root=ROOT):
    """The texts of a page that stand in its HTML, as the build made it."""
    t = Texts(theirs_of(root), whole=url in whole(root))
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

HALF = re.compile(r'(?<![\w-])(the|this|you|your|is|are|it|and|with|not|we|that|of|to|does)(?![\w-])')          # with one of these it is no name: 'The picture {}' is for 'The picture Saturn', and not for 'The picture is the key.'
def pattern(words):
    """Is this text in the list? As say.mjs does it: whole, or a sentence with {} in it. What stands in a {} is a name, a number, or a sentence of the list too: '{}, {}' alone says nothing about two sentences."""
    whole, forms = set(words), sorted((w for w in words if '{}' in w), key=len, reverse=True); forms = [form(w) for w in forms]
    def listed(t, deep=0):
        if t in whole: return True
        m = next((m for f in forms if (m := f.match(t))), None)
        few = 2 if bool(m) and len(re.findall(r'[A-Za-z]{2,}', re.sub(r'\(\.\+\?\)', ' ', m.re.pattern))) < 2 else 4          # '{} of {}' says little
        return bool(m) and all(len(x.split()) < few and not HALF.search(x) or same(x.rstrip('.'), ()) or deep < 2 and listed(x, deep + 1) for x in m.groups())
    return listed

def names(root=ROOT): return set(read(folder(root) / 'pages.json')['same'])
def same(t, known): return t in known or bool(re.fullmatch(r'[\d.,]+ (B|KB|MB)', t)) or not re.search(r'[A-Za-z]{2}', t) or bool(re.fullmatch(r'(https?://)?[\w.-]+\.(ai|com|org)(/\S*)?', t))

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
MADE = re.compile(r'^(Place|Time|Phone|Notes|Its own numbers|A small preview|A second picture)( and phone| and time|, time and phone)?( removed)?$|^\{\}, encrypted\. It can be opened|^This secret ended on|Our page opens this link for anyone|Our page opens these two pictures|^Plain, |^(Ended|Stopped) \(|^(read|vault) key · |^Initial vault creation$|^(1 works|\{\} work)\.|^a pasted key, |^1 was here|^a file of contacts, |^send\.sgit\.ai, their key|^(1|\{\}) (badges?|keys? of vaults)\.$|^1 file$|^\{\} · view · |^\d [A-Z]|^\{\}, (QR|plain)')

def unused(code, root=ROOT):
    """The sentences that stand nowhere in the site any more: they are gone, or their English has changed."""
    at = [f for d in ('pages', 'parts', 'assets') for f in (root / 'website' / d).rglob('*') if f.suffix in ('.html', '.js', '.mjs', '.json')] + [root / 'website/site.json', *(root / 'website/data').glob('agents*.json'), root / 'website/data/usage-units.json', *(root / 'website/data').glob('people*.json'), *(root / 'website/static/api').rglob('send/*.js'), *(root / 'tools').glob('*.py'), *(root / 'www' / u.strip('/') / 'index.html' for u in pages(root))]
    clean = lambda s: tidy(re.sub(r'\\([\'"`])', r'\1', s).replace('&#8230;', '…').replace('&amp;', '&').replace('<wbr>', '')); all_ = clean('\n'.join(f.read_text(encoding='utf-8') for f in at if f.name != 'lang.py'))
    def put(x):          # "This ${what} is encrypted": most of its runs of three words are there. The names of kinds of files are made of two words
        w = x.split(' '); runs = [' '.join(w[i:i + 3]) for i in range(len(w) - 2)]
        return bool(re.fullmatch(r'\w+ (picture|movie|sound|table)', x)) or bool(runs) and sum(r in all_ for r in runs) / len(runs) > .6
    code_ = [re.compile(form(s).pattern.replace('(.+?)', '(.*?)')) for s in {s for f in at if f.suffix in ('.js', '.mjs') and 'vendor' not in f.parts for s in literals(f.read_text(encoding='utf-8')) if '{}' in s} if len(re.findall(r'[A-Za-z]{2,}', s)) > 1]          # `This ${noun} is encrypted`
    code_ += [re.compile(form(q).pattern.replace('(.+?)', '(.*?)')) for q in questions(root) if len(re.findall('[A-Za-z]{2,}', q)) > 1]
    gone = lambda en: not MADE.search(en) and not any(f.match(en) for f in code_) and any(x not in all_ and x[0].lower() + x[1:] not in all_ and not put(x) for x in (clean(p) for p in en.split('{}')) if re.search('[A-Za-z]{3}', x))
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

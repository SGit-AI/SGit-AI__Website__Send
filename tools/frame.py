#!/usr/bin/env python3
"""frame.py (Issues__Send #941): the bar, the foot and their colours of send.sgit.ai, as a small folder that the other sites of Send take at their
own build, so that a skill, a demo or a tool looks like a part of Send. Nothing is loaded from send.sgit.ai when somebody reads such a site.

tools/build.py calls write() on every build, after the pages are written, so the folder comes from the same pages and the same styles as this site
(cl-1.send.design's drawing: issues/send-941/work/cl-1.send.design/ in Issues__Send). It writes, in www/frame/:

  <version>/bar.en.inc, bar.pt.inc   the header of a page of Send, every link absolute, without what needs Send's own storage (the user area, the
                                       number of the honesty box) and without Send's version; "Open Send" where the user area was; and three marks
                                       that frame-put.mjs fills for each site: <!--send:made--> (a demo says that all in it is made up),
                                       <!--send:lang--> (the switch, only on a site in both languages) and <!--send:site--> (the line under the bar)
  <version>/foot.en.inc, foot.pt.inc the columns of the foot and its last line, absolute links, without what this site counts
  <version>/frame.css                  only the rules of the bar, the foot, the colours and the focus (class names of a site would collide with
                                       .row, .card, .btn: cl-1.send.ambassador); day on the bar and the foot, night only for a site that says it
                                       has a dark look ("dark": true) on a dark device; color-scheme never on :root (cl-1.send.design)
  Every class in the pieces, frame.css and menu.js has the prefix sf-, so that no class of a site reaches the frame.
  <version>/menu.js                    the menu alone (tools/frame/menu.js): it loads nothing, stores nothing and knows no persona
  <version>/frame-put.mjs              the one command for the other site (tools/frame/frame-put.mjs)
  <version>/manifest.json              { version, files: { name: sha256 }, hash }: a site pins the version and the hash, and frame-put.mjs refuses what does not match
  latest.json                          { version, hash, at }: only says that something newer is there

A version that is out never changes (cl-1.send.conductor): website/frames/<version>/ holds each one that was released (python3 tools/frame.py
--freeze, in the next version, before its number moves), and write() puts those into www/frame/ as they are. If the frame of the current version differs from a frozen copy of
the same version, the build fails: the version has to move first."""
import hashlib
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOST = 'https://send.sgit.ai'
SOURCE = ROOT / 'tools' / 'frame'          # menu.js, frame-put.mjs and frame-own.css (cl-1.send.design's rules of the line under the bar)
FROZEN = ROOT / 'website' / 'frames'
GO = {'en': 'Open Send', 'pt': 'Abrir o Send'}          # cl-1.send.design's words
FILES = ('bar.en.inc', 'bar.pt.inc', 'foot.en.inc', 'foot.pt.inc', 'frame.css', 'menu.js', 'frame-put.mjs')

# The parts of site.css that the frame takes: a rule goes along only when each of its selectors names one of these.
BAR = re.compile(r'\.sg-header|nav\.site|\.nav-items|\.nav-toggle|\.sg-logo|\.sg-lang|\.sg-footer|\.sg-foot|\.sg-skip')
ALSO = {':root'}          # its tokens only, put on the bar and the foot: the rules for every element (*, a, body) are the site's own, and stand below for the frame alone
OWN = '.sg-header, .sg-footer'          # where the tokens of the frame live (the line under the bar and the notice of a demo are inside the header)
PREFIX = 'sf-'          # every class of the frame, in its pieces, its styles and its menu: the classes of a site (.row, .site, .open ...) never reach it (cl-1.send.design)
STATES = {'open', 'shut', 'here', 'dark'}


def items(css):
    """The top-level parts of a style sheet, without comments: (prelude, body, nested), where nested is True for an @-block whose body is rules."""
    css, out, i = re.sub(r'/\*.*?\*/', '', css, flags=re.S), [], 0
    while True:
        start = css.find('{', i)
        if start < 0: return out
        prelude, depth, j = css[i:start].strip(), 1, start + 1
        while depth:
            depth += {'{': 1, '}': -1}.get(css[j], 0); j += 1
        body = css[start + 1:j - 1]
        out.append((prelude, body, prelude.startswith('@') and '{' in body)); i = j


def wanted(prelude):
    parts = [p.strip() for p in prelude.split(',')]
    return all(BAR.search(p) or p in ALSO for p in parts) and not re.search(r'\.cr\b|\.ni-you|\.sign\b|\.ni-theme|data-persona|\.product|\.sg-badge', prelude)


def cut(css):
    """Only the rules of the bar and the foot, with the @media and @container blocks around them."""
    out = []
    for prelude, body, nested in items(css):
        if nested:
            inner = cut(body)
            if inner: out.append(f'{prelude} {{\n{inner}\n}}')
        elif not prelude.startswith('@') and wanted(prelude):
            out.append(f'{OWN if prelude == ":root" else prelude} {{ {" ".join(body.split())} }}')
    return '\n'.join(out)


def themes(css):
    """The day and the night of themes.css, on the bar and the foot alone: day always, night only where the site says it has a dark look ("dark": true in
    send-frame.json puts the class dark on them) and the device is dark. Never on :root, where color-scheme would turn a whole site dark (cl-1.send.design)."""
    got = {}
    for prelude, body, _ in items(css):
        m = re.fullmatch(r'(?::root,\s*)?html\[data-theme="(day|night)"\]', prelude)
        if m: got[m[1]] = ' '.join(body.split())
    if set(got) != {'day', 'night'}: raise SystemExit('frame.py: themes.css has no plain day and night block')
    return f'{OWN} {{ {got["day"]} }}\n@media (prefers-color-scheme: dark) {{ :is({OWN}).dark {{ {got["night"]} }} }}'


def absolute(part):
    return re.sub(r'(href|src)="/(?!/)', rf'\1="{HOST}/', part)


def block(text, start, end):
    i = text.index(start); return text[i:text.index(end, i) + len(end)]


def enclosing_div(text, at):
    """The whole <div> that starts at `at`, with the divs inside it."""
    depth, i = 0, at
    for m in re.finditer(r'<div\b|</div>', text[at:]):
        depth += 1 if m[0] == '<div' else -1
        if not depth: return text[at:at + m.end()]
    raise SystemExit('frame.py: a div of the bar is not closed')


def bar(page, lang):
    head = block(page, '<header class="sg-header">', '</header>')
    you = head.index('<div class="ni ni-has ni-you">'); head = head.replace(enclosing_div(head, you), f'<div class="ni ni-go"><a class="nl go-send" href="/send/">{html.escape(GO[lang])}</a></div>')
    switch = head.index('<div class="sg-lang"'); head = head.replace(enclosing_div(head, switch), '<!--send:lang-->')
    head = re.sub(r'<a class="sg-badge ver"[^>]*>.*?</a>', '', head, flags=re.S)          # Send's version: these sites have their own
    head = re.sub(r'<a class="cr"[^>]*>.*?</a>\n?', '', head, flags=re.S)                 # the number of the honesty box needs Send's storage
    head = re.sub(r'(class="(?:nl|sl)) here"', r'\1"', head)                               # frame-put.mjs marks the place of each site
    head = head.replace('<header class="sg-header">', '<header class="sg-header">\n<!--send:made-->', 1).replace('</nav>\n</header>', '</nav>\n<!--send:site-->\n</header>', 1)
    if '<!--send:site-->' not in head: raise SystemExit('frame.py: the bar does not end in </nav></header>')
    return absolute(head) + '\n'


def foot(page):
    f = block(page, '<footer class="sg-footer">', '</footer>')
    f = re.sub(r'<p class="counts">.*?</p>\n?', '', f, flags=re.S)                         # what Send counts: each site says its own
    f = re.sub(r'<p>(?:(?!</p>).)*This page as markdown(?:(?!</p>).)*</p>\n?', '', f, flags=re.S)          # the twin of a page of Send
    return absolute(f) + '\n'


def sha(b): return hashlib.sha256(b).hexdigest()


def names(htmls, sheets):
    """Every class that the pieces name and the style sheets use, and the states that the menu and frame-put.mjs set."""
    got = set(STATES)
    for p in htmls: got |= {c for m in re.finditer(r'class="([^"]*)"', p) for c in m[1].split()}
    for c in sheets: got |= {n for pre, _, _ in walk(c) for n in re.findall(r'\.([a-zA-Z][\w-]*)', pre)}
    return got


def walk(css):
    for prelude, body, nested in items(css):
        yield prelude, body, nested
        if nested: yield from walk(body)


def classes(prelude, known):
    return re.sub(r'\.([a-zA-Z][\w-]*)(?![\w-])', lambda m: f'.{PREFIX}{m[1]}' if m[1] in known else m[0], prelude)


def prefix_css(css, known):
    out = []
    for prelude, body, nested in items(css):
        if nested: out.append(f'{prelude} {{\n{prefix_css(body, known)}\n}}')
        else: out.append(f'{classes(prelude, known)} {{ {" ".join(body.split())} }}')
    return '\n'.join(out)


def prefix_html(part, known):
    return re.sub(r'class="([^"]*)"', lambda m: 'class="' + ' '.join(PREFIX + c if c in known else c for c in m[1].split()) + '"', part)


def prefix_js(code, known):
    """In menu.js: a string that is a class alone (classList), or a selector."""
    def lit(m):
        text = m[1]
        return f"'{PREFIX}{text}'" if text in known else "'" + classes(text, known) + "'"
    return re.sub(r"'([^'\\\n]*)'", lit, code)


def make(www, version):
    """The files of the frame of this build, as {name: bytes}."""
    en, pt = (www / 'tools' / 'index.html').read_text(encoding='utf-8'), (www / 'pt' / 'tools' / 'index.html').read_text(encoding='utf-8')          # a page of both languages with the whole bar
    assets = ROOT / 'website' / 'assets'
    own = (SOURCE / 'frame-own.css').read_text(encoding='utf-8')
    css = (themes((assets / 'themes.css').read_text(encoding='utf-8')) + '\n' + cut((assets / 'site.css').read_text(encoding='utf-8')) + '\n'
           + '.sg-header, .sg-footer { color: var(--sg-text); font-family: var(--sg-font); font-size: var(--sg-fs-base); font-style: normal; letter-spacing: normal; line-height: 1.6; text-align: start; text-transform: none; }\n'
           + ':is(.sg-header, .sg-footer) * { box-sizing: border-box; }\n'
           + '.sg-footer { background: var(--sg-bg); color: var(--sg-text-muted); font-size: var(--sg-fs-small); }\n'
           + '.sg-foot h2 { color: var(--sg-text-heading); font-family: var(--sg-font); font-size: 1rem; font-style: normal; font-weight: 650; letter-spacing: normal; line-height: 1.3; text-transform: none; }\n'
           + '.sg-foot li { margin: 0; padding: 0; } .sg-foot p { color: inherit; font-size: inherit; }\n'
           + ':is(.sg-footer, .at-site) a { color: var(--sg-accent); text-decoration-thickness: 1px; text-underline-offset: 2px; } :is(.sg-footer, .at-site) a:hover { color: var(--sg-accent-hover); }\n'
           + ':is(.sg-header, .sg-footer) :focus-visible { outline: 2px solid var(--sg-accent); outline-offset: 2px; }\n' + own)
    b = {lang: bar(page, lang) for lang, page in (('en', en), ('pt', pt))}; f = {lang: foot(page) for lang, page in (('en', en), ('pt', pt))}
    known = names([*b.values(), *f.values()], [own, css])
    head = '/* frame.css (Issues__Send #941): the bar, the foot and the colours of send.sgit.ai ' + version + ', cut from site.css and themes.css by tools/frame.py, every class with the prefix ' + PREFIX + '. Do not edit: take a newer frame. */\n'
    return {'bar.en.inc': prefix_html(b['en'], known).encode(), 'bar.pt.inc': prefix_html(b['pt'], known).encode(), 'foot.en.inc': prefix_html(f['en'], known).encode(), 'foot.pt.inc': prefix_html(f['pt'], known).encode(),
            'frame.css': (head + prefix_css(css, known) + '\n').encode(), 'menu.js': prefix_js((SOURCE / 'menu.js').read_text(encoding='utf-8'), known).encode(), 'frame-put.mjs': (SOURCE / 'frame-put.mjs').read_bytes()}


def manifest(version, files):
    sums = {n: sha(b) for n, b in sorted(files.items())}
    return {'version': version, 'files': sums, 'hash': sha(''.join(f'{n} {s}\n' for n, s in sums.items()).encode())}


def write(www):
    version = json.loads((ROOT / 'tools' / 'version.json').read_text(encoding='utf-8'))['version']
    files, out = make(www, version), www / 'frame'
    for old in sorted(FROZEN.iterdir()) if FROZEN.exists() else []:
        shutil.copytree(old, out / old.name)
    here = out / version
    if here.exists():          # released already: what this build makes has to be the same, byte for byte
        if json.loads((here / 'manifest.json').read_text(encoding='utf-8')) != manifest(version, files):
            raise SystemExit(f'frame.py: the frame of {version} was released and is different now. Move the version before the frame changes.')
    else:
        here.mkdir(parents=True)
        for n, b in files.items(): (here / n).write_bytes(b)
        (here / 'manifest.json').write_text(json.dumps(manifest(version, files), indent=1) + '\n', encoding='utf-8')
    m = json.loads((here / 'manifest.json').read_text(encoding='utf-8'))
    (out / 'latest.json').write_text(json.dumps({'version': version, 'hash': m['hash'], 'at': f'{HOST}/frame/{version}/'}, indent=1) + '\n', encoding='utf-8')
    shutil.copyfile(SOURCE / 'frame-put.mjs', out / 'frame-put.mjs')          # the newest command, beside latest.json
    return version


def early(version, frozen=FROZEN):
    """What is wrong when the frame of the version that is being made is kept already, or None: it can still change, and the build of a copy (tools/own.mjs) has another one and stops (run 52965830034)."""
    return f'website/frames/{version}/ is there, and {version} is the version that is being made. A frame is frozen in the next version, before tools/version.json moves: take the folder away' if (frozen / version).exists() else None


def freeze():
    """In the next version, before its number moves: the frame of this version, as www/ has it, is kept in website/frames/ for good."""
    www = ROOT / 'www'; version = json.loads((ROOT / 'tools' / 'version.json').read_text(encoding='utf-8'))['version']
    to = FROZEN / version
    if to.exists(): sys.exit(f'{version} is frozen already')
    shutil.copytree(www / 'frame' / version, to); print(f'frozen: website/frames/{version}/')


if __name__ == '__main__':
    if '--freeze' in sys.argv: freeze()
    else: print(__doc__)

#!/usr/bin/env python3
"""make.py: our files for the Video Recorder, made from the copy (Issues__Send #416, security round 118).

    python3 make.py          writes patched/, known.js and index.html from ../copy/files/, patches.json and page.html
    python3 make.py check    makes them again in memory and says whether every file is the same as the one that is here

patched/   files of theirs with our changes from patches.json (each a replacement of text that is there exactly once); the import map puts them in
           the place of theirs
known.js   the only markup that the Trusted Types policy 'recorder' lets through: exact strings, taken from the copy (the templates of three
           components, and the constant markup of the controls, the indicator and the placeholder, with each variant of the controls written out).
           Each maps to the markup that the policy gives out in its place: the same, with every inline style taken out and marked data-vr-style="n";
           markup.js sets STYLES[n] through el.style, which the strict style-src allows, where it drops a style attribute that comes in markup. They
           stay inline styles, not classes, because their scripts show and hide those elements by el.style (display = '' must show them again)
index.html page.html with the import map and the policy of the page, whose hash of the import map is worked out here

Nothing here is fetched, and nothing depends on the address that the recorder will have: every path starts at the root of its own site."""
import base64, hashlib, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
COPY = HERE.parent / 'copy' / 'files'
TOOL = 'en-gb/video-recorder/'
COMPONENTS = {'sg-video-player': 'components/sg-video-player/v0/v0.1/v0.1.0/', 'sg-recording-size': 'components/sg-recording-size/v0/v0.1/v0.1.0/',
              'sg-audio-viz': 'components/sg-audio-viz/v0/v0.1/v0.1.0/'}
OURS = {'components/base/v1/v1.0/v1.0.0/sg-component.js': '/ours/sg-component.js', TOOL + 'ui/ui-recording-tab.js': '/ours/ui-recording-tab.js'}          # files of theirs that a file of ours replaces whole
STYLES = ['core/sg-layout/v0.1.0/sg-layout.css', TOOL + 'styles/recorder.css', TOOL + 'styles/controls.css', TOOL + 'styles/preview.css']


def patched():
    spec, out = json.loads((HERE / 'patches.json').read_text(encoding='utf-8')), {}
    for path, changes in spec['files'].items():
        text = (COPY / path).read_text(encoding='utf-8')
        for change in changes:
            if change[0] == 'cut':
                _, start, end, new = change
                a = text.index(start); b = len(text) if end is None else text.index(end, a)
                if text.count(start) != 1 or (end is not None and text.count(end) != 1): sys.exit(f'{path}: a cut that is not there exactly once')
                text = text[:a] + new + text[b:]
            else:
                old, new = change
                if text.count(old) != 1: sys.exit(f'{path}: {old[:60]!r} is there {text.count(old)} times, not once')
                text = text.replace(old, new)
        out[path] = text
    return out


def cooked(raw):
    """A template literal or string as JavaScript reads it (only the escapes that these files use)."""
    return re.sub(r'\\(.)', lambda m: {'n': '\n', 't': '\t'}.get(m.group(1), m.group(1)), raw)


def template_after(text, marker):
    """The template literal that starts right after marker, with each ${a ? 'x' : 'y'} in it written out both ways: every exact string it can be."""
    i = text.index(marker) + len(marker); assert text[i] == '`', marker
    j, depth = i + 1, 0
    while not (text[j] == '`' and depth == 0):
        if text[j] == '\\': j += 2; continue
        if text.startswith('${', j): depth += 1; j += 2; continue
        if text[j] == '}' and depth: depth -= 1
        j += 1
    body, variants = text[i + 1:j], ['']
    for part in re.split(r'(\$\{[^}]*\})', body):
        m = re.fullmatch(r"\$\{\s*[!\w.() ]+\?\s*'([^']*)'\s*:\s*'([^']*)'\s*\}", part)
        if part.startswith('${') and not m: sys.exit(f'a part of the markup that is not constant: {part}')
        variants = [v + c for v in variants for c in ((m.group(1), m.group(2)) if m else (cooked(part),))]
    return variants


STYLE = re.compile(r'\sstyle="([^"]*)"')


def unstyled(html, rules):
    """The markup with each style="..." taken out and marked data-vr-style="n", where n is its place in rules (the same style, the same n)."""
    def tag(m):
        t = m.group(0); found = STYLE.search(t)
        if not found: return t
        css = found.group(1).strip(); n = rules.setdefault(css, len(rules))
        return t[:found.start()] + f' data-vr-style="{n}"' + t[found.end():]
    return re.sub(r'<[a-zA-Z][^<>]*>', tag, html)


def known(files):
    strings, templates, rules = {}, {}, {}
    for name, base in COMPONENTS.items():
        html, css = (COPY / (base + name + '.html')).read_text(encoding='utf-8'), (COPY / (base + name + '.css')).read_text(encoding='utf-8')
        if re.search(r'@import|url\(', css): sys.exit(f'{name}.css loads something')
        templates[name] = {'css': css}; strings[html] = name
    for v in template_after(files[TOOL + 'ui/ui-controls.js'], 'container.replaceChildren(fragment('): strings[v] = 'the controls'
    for v in template_after(files[TOOL + 'ui/ui-shell.js'], 'placeholder.replaceChildren(fragment('): strings[v] = 'the placeholder of the preview'
    strings['<span class="rec-indicator__dot"></span><span class="rec-indicator__label"></span>'] = 'the sign that it records'
    clean = {s: unstyled(s, rules) for s in strings}
    for name, base in COMPONENTS.items(): templates[name]['html'] = (COPY / (base + name + '.html')).read_text(encoding='utf-8')
    js = ('/* known.js: made by make.py from the copy. The only markup that the policy \'recorder\' lets through (markup.js), each string exactly, and the\n'
          ' * templates and styles of the three components, which sg-component.js takes from here and never fetches. Do not change by hand. */\n'
          f'export const KNOWN = Object.freeze(new Map({json.dumps(sorted(clean.items()), ensure_ascii=False, indent=1)}))          // the string that comes -> the markup that the policy gives out\n'
          f'export const STYLES = Object.freeze({json.dumps(list(rules), ensure_ascii=False)})          // the inline styles, set by markup.js through el.style\n'
          f'export const TEMPLATES = Object.freeze({json.dumps(templates, ensure_ascii=False, indent=1)})\n')
    return js, len(strings)


def page(files):
    imports = {'/core/': '/copy/files/core/', '/components/': '/copy/files/components/', '/ours/patched/': '/copy/files/', 'recorder/': '/ours/'}
    for path in sorted(list(files) + list(OURS)):
        target = OURS.get(path, f'/ours/patched/{path}')
        for key in ([f'/{path}'] if path.startswith(('core/', 'components/')) else []) + [f'/copy/files/{path}', f'/ours/patched/{path}']: imports[key] = target
    table = json.dumps({'imports': imports}, separators=(',', ':'))
    digest = base64.b64encode(hashlib.sha256(table.encode()).digest()).decode()
    policy = '; '.join(["default-src 'none'", f"script-src 'self' 'sha256-{digest}'", "style-src 'self'", "img-src 'self' blob:", 'media-src blob:', "worker-src 'self'",
                        "connect-src 'none'", "base-uri 'none'", "form-action 'none'", "require-trusted-types-for 'script'", 'trusted-types recorder'])
    html = (HERE / 'page.html').read_text(encoding='utf-8')
    html = html.replace('<!-- POLICY -->', f'<meta http-equiv="Content-Security-Policy" content="{policy}">').replace('<!-- IMPORTMAP -->', f'<script type="importmap">{table}</script>')
    html = html.replace('<!-- STYLES -->', '\n'.join(f'<link rel="stylesheet" href="/copy/files/{s}">' for s in STYLES))
    return html


def everything():
    files = patched(); js, n = known(files)
    made = {f'patched/{p}': t for p, t in files.items()}; made['known.js'] = js; made['index.html'] = page(files)
    return made, n


def main():
    made, n = everything()
    if sys.argv[1:] == ['check']:
        bad = [p for p, t in made.items() if not (HERE / p).exists() or (HERE / p).read_text(encoding='utf-8') != t]
        there = {str(p.relative_to(HERE)) for p in (HERE / 'patched').rglob('*') if p.is_file()}
        extra = there - {p for p in made if p.startswith('patched/')}
        if bad or extra: sys.exit(f'not as make.py makes them: {sorted(bad)} {sorted(extra)}')
        print(f'our made files are as make.py makes them ({len(made)} files, {n} known strings)'); return
    import shutil
    if (HERE / 'patched').exists(): shutil.rmtree(HERE / 'patched')
    for p, t in made.items(): (HERE / p).parent.mkdir(parents=True, exist_ok=True); (HERE / p).write_text(t, encoding='utf-8')
    print(f'{len(made)} files made, {n} known strings')


if __name__ == '__main__': main()

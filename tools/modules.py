#!/usr/bin/env python3
"""modules.py: which modules a page needs before it works, read from the import lines, so that sitekit.py can name them all in
the head (modulepreload). Without that a browser finds them one after another: /send/ had nine steps, and worked 1.3 seconds after it was painted.

  python3 tools/modules.py <folder of a release of the API>      writes tools/api-modules.json for the pinned release

tests/test_speed.mjs compares each list with what a browser asks for by itself. What comes after a press is not in it, and not the QR reader."""
import base64, json, posixpath, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
IMPORT = re.compile(r"""^[ \t]*(?:import|export)\b(?:[^'"();]*?\bfrom)?[ \t]*['"]([^'"]+)['"]""", re.M)
API = 'assets/app/api.js'                                         # it loads the pinned release at once
#   what a small starter loads at once, with import(): the starter, and what it loads on this page
STARTERS = {'assets/secret/start.mjs': lambda page: 'assets/secret/secret.mjs', 'assets/tools/start.mjs': lambda page: f'assets/tools/{re.search(r"data-tool=.([a-z-]+)", page)[1]}.mjs'}

def imports(text): return IMPORT.findall(re.sub(r'/\*.*?\*/', '', text, flags=re.S))

def pinned():
    """(address of the release, { file: what it imports }), and it has to be the release that tools/api.json names."""
    read = lambda f: json.loads((HERE / f).read_text(encoding='utf-8'))
    pin, api = read('api.json'), read('api-modules.json')
    if api['release'] != pin['release']: raise SystemExit(f"tools/api-modules.json is for {api['release']}, the pin says {pin['release']}: run python3 tools/modules.py <folder of the release>")
    return f"{pin.get('served', pin['host'])}/{pin['release']}/", api['modules']

def needed(page, read):
    """The addresses of all modules that this page loads by itself, in the order a browser finds them. read: the text of a file of www/."""
    base, api = pinned()
    todo, seen = [m[1].lstrip('/') for m in re.finditer(r'<script type="module" src="([^"]+)"', page)], []
    while todo:
        at = todo.pop(0)
        if at in seen: continue
        seen.append(at)
        if at.startswith(base): todo += [base + f for f in api[at[len(base):]]]; continue
        for to in imports(read(at)): todo.append(to if to.startswith(base) else to.lstrip('/') if to.startswith('/') else posixpath.normpath(posixpath.join(posixpath.dirname(at), to)))
        pre, key = re.match(r'(r/[0-9a-f]{10}/)?(.*)', at).groups()          # a page of this build loads r/<id>/assets/ (tools/versions.py)
        if key in STARTERS: todo.append((pre or '') + STARTERS[key](page))
        if key == 'assets/tools/cards.mjs' and (code := re.search(r'<html lang="(\w\w)', page)) and code[1] != 'en': todo += [(pre or '') + f for f in ('assets/tools/card-lang.mjs', f'assets/lang/{code[1]}/card.mjs')]          # the card maker on a page in another language makes its cards in it from the start (#630)
        if key == API: todo.append(json.loads((HERE / 'api.json').read_text(encoding='utf-8'))['entry'])
    return [a if a.startswith(base) else '/' + a for a in seen]

def links(page, read):
    """One line for each. A file of the API carries its hash here too. The import map with the hashes has to stand above these lines."""
    base, _ = pinned(); files = json.loads((HERE / 'api-manifest.json').read_text(encoding='utf-8'))['entries']
    sri = lambda a: 'sha256-' + base64.b64encode(bytes.fromhex(files[a[len(base):]]['sha256'])).decode()
    return ''.join(f'<link rel="modulepreload" href="{a}" crossorigin integrity="{sri(a)}">\n' if a.startswith(base) else f'<link rel="modulepreload" href="{a}">\n' for a in needed(page, read))

if __name__ == '__main__':
    folder, pin = Path(sys.argv[1]), json.loads((HERE / 'api.json').read_text(encoding='utf-8')); todo, out = [pin['entry'].split(pin['release'] + '/')[1]], {}
    while todo:
        f = todo.pop(0)
        if f not in out: out[f] = [posixpath.normpath(posixpath.join(posixpath.dirname(f), i)) for i in imports((folder / f).read_text(encoding='utf-8'))]; todo += out[f]
    (HERE / 'api-modules.json').write_text(json.dumps({'release': pin['release'], 'note': 'What each file of the pinned release imports. Made by tools/modules.py.', 'modules': dict(sorted(out.items()))}, indent=1) + '\n', encoding='utf-8')
    print(f'{len(out)} modules')

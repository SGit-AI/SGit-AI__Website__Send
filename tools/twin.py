#!/usr/bin/env python3
"""twin.py: the trial copy of the whole site, from www/ (Issues__Send #311).   python3 tools/twin.py [folder] [--address=try.example.org]

The same pages and the same code, with one policy and one script in front of each page (tools/twin/first.js). The script gives every request to Send and to
Google to a twin that lives in the browser. The policy lets a page load the files of this copy and nothing else, so nothing real is ever asked, also by mistake.
The released code of the API is in it too, each file with the hash of tools/api-manifest.json: SEND_API=<a checkout of the API>, or beside this repository.
It counts nothing, no search engine keeps it, and its bar, its titles and its icon say what it is.

The script works only on this machine and at --address, and never on a real address of ours. That address has to be one of its own, for a storage of its own.
On this machine:   python3 tools/build.py && python3 tools/twin.py && node tools/serve.mjs 8001 www-twin"""
import base64
import hashlib
import json
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REAL = re.compile(r'^(www\.|dev\.|api\.|qa\.|main\.)*(send\.)?(sgit\.ai|sgraph\.ai)$')          # tools/twin/first.js has the same
BAR = ('<aside class="twin-bar" aria-label="Trial copy">This is a trial copy of Send. Nothing leaves this browser, and a file that you send opens only here. '
       '<a href="/twin/">What can go wrong</a> <button type="button" data-twin-empty>Empty it</button> <a href="https://send.sgit.ai/">Go to the real Send</a></aside>\n')
CHARSET, BODY, MAP = re.compile(r'<meta charset="?utf-8"?>\n?'), re.compile(r'<body[^>]*>\n?(?:<a class="(?:sg|d)-skip"[^>]*>[^<]*</a>\n?)?'), re.compile(r'<script type="importmap">(.*?)</script>\n?', re.S)
COUNTING = re.compile(r'<script src="/assets/obs/[^"]+"[^>]*></script>\n?')
INLINE = re.compile(r'<script(?![^>]*\bsrc=)(?![^>]*application/json)[^>]*>(.*?)</script>', re.S)
ICON = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#FFD98C"/><g transform="translate(8 8) scale(.75)" fill="#1B1400">'
        '<path d="M3 3L38 14L29 30ZM6 61L27 40L22 51ZM25 49L30 39H46Z"/><path d="M32 30L40 15L47 25ZM2 38L51 26Q57 24 63 30Q56 28 47 37Z"/></g></svg>')
CLIENT = 'trial-copy-not-a-client.apps.googleusercontent.com', 'trial-copy-not-a-key'          # Google knows neither, so it refuses any way round the twin
HEADERS = '''/*
  Content-Security-Policy: frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Robots-Tag: noindex
'''
SETTINGS = '''<!doctype html>
<html lang="en-GB"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>What can go wrong, in the trial copy of Send</title>
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<script src="/assets/theme.js"></script>
<link rel="stylesheet" href="/assets/themes.css"><link rel="stylesheet" href="/assets/site.css">
</head><body>
<div class="sg-page"><main id="main"><h1>What can go wrong</h1>
<p class="sg-lead">Everything here is made up. Choose what should go wrong, and then use Send as always. <a href="/">Go to the first page</a></p>
<form id="twin-set" class="twin-set" autocomplete="off">
<h2>Our server</h2>
<label>Its clock <select name="days"><option value="0">as it is</option><option value="2">2 days ahead</option><option value="8">8 days ahead</option><option value="31">31 days ahead</option></select></label>
<label><input type="checkbox" name="slow"> Every answer takes two seconds</label>
<label><input type="checkbox" name="offline"> It does not answer</label>
<h2>Google Drive</h2>
<label><input type="checkbox" name="full"> The Drive is full</label>
<label><input type="checkbox" name="drop"> The connection is lost once, in a file of more than 2 MB</label>
<label><input type="checkbox" name="work"> A work account that may not share by link</label>
<label><input type="checkbox" name="busy"> Google gets too many requests</label>
<label><input type="checkbox" name="wider"> Google gives more access than we asked for</label>
<p id="twin-says" class="progress" role="status"></p>
</form>
<p class="muted">The two twins keep about 3 MB each, so take small files. The clock is the one of the server: the pages go by the clock of your device.</p></main></div>
<script type="module" src="/twin/settings.mjs"></script>
</body></html>
'''
sha = lambda b: "'sha256-" + base64.b64encode(hashlib.sha256(b if isinstance(b, bytes) else b.encode()).digest()).decode() + "'"


def api_code(out):
    """The release that the site pins, with every file checked. Gives its address and its folder here."""
    pin, files = (json.loads((ROOT / 'tools' / f).read_text(encoding='utf-8')) for f in ('api.json', 'api-manifest.json'))
    here = Path(os.environ.get('SEND_API') or ROOT.parent / 'SGit-AI__Website__Send__API') / 'releases' / pin['release']
    if not here.is_dir(): raise SystemExit(f'the released code {pin["release"]} is not at {here}: set SEND_API=<a checkout of {pin["host"]}>')
    for name, entry in files['entries'].items():
        if name.startswith('tests/'): continue
        data = (here / name).read_bytes()
        if hashlib.sha256(data).hexdigest() != entry['sha256']: raise SystemExit(f'{here / name} is not the file that we released')
        to = out / 'twin' / 'api' / pin['release'] / name; to.parent.mkdir(parents=True, exist_ok=True); to.write_bytes(data)
    return f'{pin["host"]}/{pin["release"]}/', f'/twin/api/{pin["release"]}/'


def page_of(text, address, there, here):
    """One page of the copy. The policy comes first; the script after the map with the hashes, because a browser takes no map once something was imported."""
    text = COUNTING.sub('', text)
    old = MAP.search(text)
    if old:          # the same code under the same names: the map says that it lies here, and what each file has to be
        table = json.dumps({'imports': {there: here}, 'integrity': {k.replace(there, here): v for k, v in json.loads(old[1])['integrity'].items()}}, separators=(',', ':'))
        text = text.replace(old[1], table).replace(sha(old[1]), sha(table))
    text = re.sub(r'<link rel="modulepreload" href="' + re.escape(there), '<link rel="modulepreload" href="' + here, text)
    text = re.sub(r'data-api="[^"]*"', 'data-api="\'self\'"', text); text = re.sub(r'data-connect="[^"]*"', 'data-connect=""', text)
    text = re.sub(r'(<meta http-equiv="Content-Security-Policy" content="[^"]*)"', lambda m: re.sub(r"(connect|frame)-src [^;]*;", r"\1-src 'none';", m[0].replace(' ' + there, '')), text)
    text = re.sub(r'<title>', '<title>Trial copy: ', text, count=1)
    text = re.sub(r'<link rel="(?:apple-touch-icon|manifest|canonical)"[^>]*>\n?', '', text)
    text = re.sub(r'(<span class="sg-logo__site">)[^<]*', r'\1trial copy', text)
    text = re.sub(r'<p class="counts">.*?</p>', '<p class="counts">This trial copy counts nothing.</p>', text, flags=re.S)
    inline = ' '.join(dict.fromkeys(sha(s) for s in INLINE.findall(text)))
    policy = (f'<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'{" " + inline if inline else ""}; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; '
              "media-src blob:; frame-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\">\n")
    first = f'<script src="/twin/first.js" data-address="{address}"></script>\n<link rel="stylesheet" href="/twin/twin.css">\n<meta name="robots" content="noindex">\n<meta name="referrer" content="no-referrer">\n'
    head, body, imports = CHARSET.search(text), BODY.search(text), MAP.search(text)
    if not head or not body: raise SystemExit('a page with no head or no body that this script knows')
    at = imports.end() if imports else head.end()
    return text[:head.end()] + policy + text[head.end():at] + first + text[at:body.end()] + BAR + text[body.end():]


def make(www, out, address=''):
    if address and (not re.fullmatch(r'[a-z0-9-]+(\.[a-z0-9-]+)+', address) or REAL.match(address)): raise SystemExit(f'{address} cannot be the address of the trial copy')
    if out.exists(): shutil.rmtree(out)
    shutil.copytree(www, out)
    shutil.copytree(ROOT / 'tools' / 'twin', out / 'twin')
    (out / 'twin' / 'index.html').write_text(SETTINGS, encoding='utf-8')
    for name in ('CNAME', 'sitemap.xml', 'assets/app.webmanifest', 'assets/app-icon-180.png'): (out / name).unlink(missing_ok=True)
    shutil.rmtree(out / 'count', ignore_errors=True)          # the frames of the counting
    (out / 'robots.txt').write_text('User-agent: *\nDisallow: /\n', encoding='utf-8')
    (out / 'assets' / 'icon.svg').write_text(ICON, encoding='utf-8')
    (out / '_headers').write_text(HEADERS, encoding='utf-8')          # what a page cannot say itself: for whoever puts it on a server
    google = out / 'assets' / 'app' / 'google-config.js'; text = google.read_text(encoding='utf-8')
    for name, value in zip(('clientId', 'apiKey'), CLIENT):
        text, n = re.subn(rf"^(    {name}: ')[^']+'", rf"\g<1>{value}'", text, flags=re.M)
        if n != 1: raise SystemExit(f'{google}: no {name} that this script knows')
    google.write_text(text, encoding='utf-8')
    there, here = api_code(out); n = 0
    for page in out.rglob('*.html'):
        if (out / 'twin' / 'api') in page.parents: continue
        page.write_text(page_of(page.read_text(encoding='utf-8'), address, there, here), encoding='utf-8'); n += 1
    return n


if __name__ == '__main__':
    words = [a for a in sys.argv[1:] if not a.startswith('--')]; address = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--address=')), '')
    www, out = ROOT / 'www', Path(words[0]).resolve() if words else ROOT / 'www-twin'
    if out == www.resolve(): raise SystemExit('that is the real site')
    print(f'the trial copy: {make(www, out, address)} pages in {out}')

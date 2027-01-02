#!/usr/bin/env python3
"""twin.py: the trial copy of the whole site, from www/ (Issues__Send #311).   python3 tools/twin.py [folder]      without a folder: www-twin/

The same pages and the same code, byte for byte, with one policy and one script in front of each page (tools/twin/first.js). The script gives every request
to Send and to Google to a twin that lives in the browser. The policy lets no page reach anything, so nothing real is ever asked, also by mistake.
It counts nothing, no search engine keeps it, and a bar on every page says what it is. It needs an address of its own, so that it has a storage of its own:
beside the real site, or on this machine:   python3 tools/build.py && python3 tools/twin.py && node tools/serve.mjs 8001 www-twin"""
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POLICY = '<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'">'          # beside the policy of the page: a browser applies both
FIRST = '<script src="/twin/first.js"></script>\n<link rel="stylesheet" href="/twin/twin.css">\n<meta name="robots" content="noindex">\n'
BAR = ('<aside class="twin-bar" aria-label="Trial copy">This is a trial copy of Send. Nothing leaves this browser, and a file that you send opens only here. '
       '<a href="/twin/">What can go wrong</a> <button type="button" data-twin-empty>Empty it</button> <a href="https://send.sgit.ai/">Go to the real Send</a></aside>\n')
CHARSET, BODY, MAP = re.compile(r'<meta charset="?utf-8"?>\n?'), re.compile(r'<body[^>]*>\n?(?:<a class="(?:sg|d)-skip"[^>]*>[^<]*</a>\n?)?'), re.compile(r'<script type="importmap">.*?</script>\n?', re.S)
COUNTING = re.compile(r'<script src="/assets/obs/[^"]+"[^>]*></script>\n?')
SETTINGS = '''<!doctype html>
<html lang="en-GB"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; worker-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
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
<label><input type="checkbox" name="wider"> Google gives more access than we asked for</label>
<p id="twin-says" class="progress" role="status"></p>
</form>
<p class="muted">The two twins keep about 3 MB each, so take small files. The clock is the one of the server: the pages go by the clock of your device.</p></main></div>
<script type="module" src="/twin/settings.mjs"></script>
</body></html>
'''


def make(www, out):
    if out.exists(): shutil.rmtree(out)
    shutil.copytree(www, out)
    shutil.copytree(ROOT / 'tools' / 'twin', out / 'twin')
    (out / 'twin' / 'index.html').write_text(SETTINGS, encoding='utf-8')
    for name in ('CNAME', 'sitemap.xml'): (out / name).unlink(missing_ok=True)
    shutil.rmtree(out / 'count', ignore_errors=True)          # the frames of the counting
    (out / 'robots.txt').write_text('User-agent: *\nDisallow: /\n', encoding='utf-8')
    n = 0
    for page in out.rglob('*.html'):
        text = COUNTING.sub('', page.read_text(encoding='utf-8')); head, body, imports = CHARSET.search(text), BODY.search(text), MAP.search(text)
        if not head or not body: raise SystemExit(f'{page}: no head or no body that this script knows')
        first = imports.end() if imports else head.end()          # after the map with the hashes of the API: a browser takes no map once something was imported
        text = text[:head.end()] + POLICY + '\n' + text[head.end():first] + FIRST + text[first:body.end()] + BAR + text[body.end():]
        text = re.sub(r'<p class="counts">.*?</p>', '<p class="counts">This trial copy counts nothing.</p>', text, flags=re.S)
        page.write_text(text, encoding='utf-8'); n += 1
    return n


if __name__ == '__main__':
    www, out = ROOT / 'www', Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / 'www-twin'
    if out == www.resolve(): raise SystemExit('that is the real site')
    print(f'the trial copy: {make(www, out)} pages in {out}')

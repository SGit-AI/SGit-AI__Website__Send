#!/usr/bin/env python3
"""check.py: the gate. One command, identical locally and in CI; a release that fails here fails the same way there.

    python3 tools/check.py

What it checks, each of which has caught a real defect somewhere in the estate (sgit.ai/docs/guidance/repositories.html, section 4):
  1. www/ is what tools/build.py writes, and every release matches its manifest (tools/release.py check)
  2. every script parse-checks (node --check), every Python file compiles
  3. every internal link and asset reference in www/ resolves to a file; a page nothing links to fails
  4. every page has its .md twin and appears in llms.txt
  5. no page loads a script, stylesheet or font from another origin
  6. the leak tripwire, over the bytes of every tracked file: sgit private credential shapes, cloud and provider key prefixes; and
     private keys in the forms that tools/keyscan.py knows, of which only the three of the test agents are accepted, by
     fingerprint; and any PNG but their six, by hash. keyscan.py also says what it cannot find
     (python3 tools/check.py --tripwire <folder> runs this one check on any folder, and
     python3 tools/check.py --history <range> [<repository>] over all that some commits add, such as origin/dev..HEAD)
  7. no em-dash in prose; unsupported absolutes are an advisory
  8. every address of the API is a file in the pinned release's manifest; a strict page has its policy first, and nothing inline
  9. every page has its preview picture and words for a link in a chat, and no page shows its own code as text
 10. the people and agents that /contacts/ offers: tools/people.py --check, with no network
 11. who found what, and /.well-known/security.txt by RFC 9116, which fails 30 days before it ends: tools/bounty.py --check
 12. every # in an address that the code or a page uses is in tools/hashes.json: tools/hashes.py --check
 13. the free access key of website/data/free.json, if there is one, stands in the one file of www/ that needs it, and nowhere else
 14. the four ways to use Send: each one has every feature or says why not, and what is live exists: tools/modes.py --check
 15. the version is one number in one place: tools/version.json agrees with website/data/versions.json and every page
 16. people read "encrypted", and not "locked": tools/words.py (issue 386)
     and "persona", and not "identity", in English and Portuguese: tools/persona.py (Issues__Send #665)
 17. the pages that say what sending a file needs name all three ways: inside a picture, the person's own Google Drive, and an access key (issues 420 and 433)
 18. a module that calls a helper of app/ui.js also imports it: without that a button does nothing, and no other check hears it
 19. where the home page and Prices name a file size, in English and Portuguese, it is the limit of the way named beside it, as
     website/data/features.json says: up to 20 MB inside a picture, up to 100 MB in your own Google Drive, under 4 MB through our
     server (Issues__Send #682 and #687)
 20. every file of the build matches the list that the build wrote, /r/<id>/files.json, by size and SHA-256, and /files.json names that list
     with its SHA-256: tools/files.py --check (Issues__Send #528)
"""
import base64
import concurrent.futures
import gzip
import hashlib
import html
import itertools
import json
import os
import re
import subprocess
import sys

from pathlib import Path

import frame
import files
import free
import versions
import counted
import keyscan
import modules
import sitekit

ROOT = Path(__file__).resolve().parents[1]
WWW  = ROOT / 'www'
TRIPWIRE = [
    (r'sgit_private_(vault|read)_[A-Za-z0-9]{8,}:[a-z0-9]{4,24}', 'an sgit private credential'),
    (r'sgit_vk1_[A-Za-z0-9]{8,}:[a-z0-9]{4,24}', 'a legacy sgit vault key'),
    (r'\bAKIA[0-9A-Z]{16}\b', 'an AWS access key id'),
    (r'\bsk-or-v1-[0-9a-f]{32,}', 'an OpenRouter key'),
    (r'\bsk-ant-[A-Za-z0-9_-]{20,}', 'an Anthropic key'),
    (r'\bsk-[A-Za-z0-9]{32,}\b', 'an OpenAI-shaped key'),
    (r'\bghp_[A-Za-z0-9]{30,}\b', 'a GitHub token'),
    (r'\bxox[baprs]-[A-Za-z0-9-]{10,}', 'a Slack token'),
    (r'"token"\s*:\s*"[A-Za-z0-9_-]{24,}"', 'a token value in JSON'),
]
# The private keys of the test agents of /test-agents/ (issue 244): the one exception, made for this only. It stands here and not in
# the data file, so that nobody adds a key without changing the gate.
# Named exceptions to the tripwire: a file, by the end of its path, and the one exact line in it that may stand there (by its SHA-256), taken out before the
# scan. Any other key text in the same file, or the same line anywhere else, still fails (cl-1.security.semgrep rounds 239 to 241; the
# conductor's decision of 27 December 2026). identity-file.mjs writes the first line of a PEM block, so that importPrivateKey reads the key.
EXCEPTIONS = {'assets/app/identity-file.mjs': '68ddb5714dcad2f804a7fe8da1cfec470cf523a72db7b3338452a1454ab8d12d'}          # the SHA-256 of the line, so that this file holds no key text itself
ADMIN_READS = {f'admin/{p}index.html' for p in ('', 'decisions/', 'status/', 'agents/', 'numbers/')}          # the only pages that may read what cl-1.send.conductor keeps on conductor.agents.sovereignweb.site
CHECKS = {'check/index.html', 'pt/check/index.html'}          # the only pages that may read the files of this site with fetch: /check/ hashes them (Issues__Send #528)
PUBLISHED = {'sha256:f83654de98b396f7', 'sha256:0f9ca791331dd922', 'sha256:f32052a8fbab5c7f'}
# The six pictures of their keys, by SHA-256. A picture can carry a key that no text search finds, so no other PNG is accepted.
PICTURES = {'39e2c15449e7fa75ebe3a29f3f99e2e9ee11b5ef36aebf4dda3d30e484635495', '9c2d9311828f17c4489b4256b566bd4931f703c7053c63fc937bb9f224de027d',          # the marks of Google, website/assets/google/README.md, looked at by cl-1.send.drive on 29 December 2026
    '0c4679ce628cd27ce91b496f6870e08ad7d69b50d686ef75c0ac59fb906f36d3',
            '12e41791ae018671e022f91b5e28173bf2f4b4a747c34065d83a06197d942a19',
            '90c678510c8667e887835700331eeba55af7ba98dfb8d1815efc99ca7e53dce3',
            '7b5fe55b9bd4ff8c3d9c29aa01c4e2799267c5cfebce49395fd8548a26172521',
            'c56568597da6f708f3773841eb86cac06ad55296d2223bcab9044070339b49fb',
            'b748542d425a5b3c1860d9b7e5bef7f6da8184c939eaf1e839366c6b3dd3a59f',
            # the example of /tools/see-inside/ as a module: example.png of the viewer v0.2.0, looked at by cl-1.send.dev on 31 December 2026: PLAN.md, places.csv and small.png, all made up (#977)
            '8ed16df7e395284c61efa5646f6327951f06551908a5165ccc48c58add378e36', '7cc1b76d88aa50c4d277d2d40041a13a1d49e5b2596110c57297af1b748e957c',          # and as the build writes it into www/r/
            # the test picture of /agents/make/, opened by cl-2.send.dev on 31 December 2026 with read.py: "A made-up text.", three chunks and nothing after them (#824)
            '9ee8d0c6c810566ee0c0e96cc9c0ad770b47e1b5fc7a66afab550a487ff3cd9d',
            # two test pictures of /agents/read/, opened by cl-1.send.conductor: a made-up sentence in letters (p22), and a made-up note.txt (p23)
            '05c1b0d557373061bcf98e8080d5058c9921c04b0edc525156314b51f6005925',
            '973a349aaccfa0a57d616b70224ae5fd843a54d25f41f0efeaab5fe7efcc84d7',
            # the icon for a phone, 180, 192 and 512 pixels, and one that a phone may cut to a circle: node tools/icons.mjs
            '0089c71a115b4baefb42ae7f7f95bb89e2d056627db6b89bab873d9d9dcf0bb7',
            '11b847cc01b379033f5674988f0a43aedb2830dd4249ab52e54e6d67958b3279',
            '68e90d730f7f681ae93327cffb979d521b93c7f1b8c975b43a8dad61c4e17eb2',
            'e233468015ad54d033e421c57a59ce071df7eee6074d5a62331795cd34b22946',
            # the 21 test pictures of /agents/read/ (Issues__Send #683), read one by one with the reader of this site on 28 Dec 2026: no private key, and no file picture
            '3b9c4cc179ba6f86b3aa0eb6e1e1d0822338d28b92abf86465030ad4b42cb899',
            '84516dff2d819dc06b37079bb2a3bff6a11c7efc55276d0b1fa05eb8ff3d6ac1',
            'dca66fd0caf57c9e4765224334980ed5e91c53fa5bbd832b1b6ed3bf9c031930',
            'f04927b5e4dea2393fa8e0c39395843de1f61abfcf46cbccaed4eb6652df4ecf',
            '42fab460c1efa3125df408707879f018a16f35098662f7a2c3de135f0346e9c9',
            '270d3c797ff6b23cec10023c0d6f3eb4e47e0e817dfc64dfbe2e5263118dcf72',
            'd601ad981b18cbc63061152869160cc2c5f43337c852c2b486059995bafa6471',
            '16fadd079d3de725ccd93c88d3613e43a549b9c5ed6680b4a8ad759e1c0564f3',
            '2b1b7cb49731b6abc1c8faccdeaa4e5204568ca76170fe3840443d4e4f89d723',
            '3dc8bae2856bb79a318ad7399f7079b325bcd8701f11322be9ce1e628acfdd35',
            '816d2389558a821cf5d98d1cf516b50fc4d9e3d3f8fb6e8165077a5f9d858bfa',
            '4d86adf439c30da25e83f50af0a6fca2c844109c5dbeea742a0143be38f74d2a',
            'ee6e3f66a943ef5aef5f248aa43500631ac6ed9a1e32f812f4f7790c1c7732c9',
            '3d788c55ebac8aebba3b7221c1685c5f6c7c171b02cea1031731e6a239321814',
            'e7fb7560e64105efa64a9deb84b94e403434a47e9839c7d0d0fea6f1b364b51b',
            'bd4b5e484c85d7463026656359ec6232cd0bcedb1031c26842d37ec85d9254d4',
            '0c18526821ea4dbde2d0bdf21b3468708a9862c186ed57a0522c39a6748fe3ef',
            '04e757e75e99d7f7820c9db5b13ec90ae63e7952389ce20ea025761b3e720671',
            '5d68e785476220a30394fcfc44f837f3d9abac7cfbddff5148cfe79dceebbdb1',
            'd2026d67eeb9899d817a745c6b493eae53b8de7115451f8c56bba1785ed1790d',
            '11c8c4f8b5e65089923d58b1bbc3269cd4b2b85cedea01aaaf7aef1daa00ecfb'}
ABSOLUTES = [r'\bnobody has\b', r'\bthe first to\b', r'\bnever scaled\b', r'\bimpossible to\b', r'\bperfectly secure\b', r'\bunhackable\b', r'\bmilitary[- ]grade\b']
SKIP_DIRS = {'.git', 'node_modules', '__pycache__', '_site'}
QUOTED = '["\u201c\u2018\']\\s*'     # an absolute inside quotes is being named, not claimed


def tracked():
    out = subprocess.run(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT, capture_output=True, text=True).stdout
    return [ROOT / f for f in out.split('\0') if f and (ROOT / f).is_file()]


CLEAN = {}          # for each list of allowed words: the SHA-256 of every piece of text that this process has read and found clean


class Gate:

    def __init__(self):
        self.failures = []
        self.advisories = []

    def fail(self, msg): self.failures.append(msg)

    def run_step(self, label, argv):
        print(f'== {label}')
        r = subprocess.run(argv, cwd=ROOT)
        if r.returncode != 0: self.fail(f'{label} (exit {r.returncode})')

    def syntax(self):
        print('== syntax: node --check, py_compile')
        for f in tracked():
            if f.suffix in ('.js', '.mjs') and 'vendor' not in f.parts and 'www' not in f.parts:
                r = subprocess.run(['node', '--check', str(f)], capture_output=True, text=True)
                if r.returncode: self.fail(f'node --check {f.relative_to(ROOT)}: {r.stderr.strip()[:200]}')
            if f.suffix == '.py':
                r = subprocess.run([sys.executable, '-m', 'py_compile', str(f)], capture_output=True, text=True)
                if r.returncode: self.fail(f'py_compile {f.relative_to(ROOT)}: {r.stderr.strip()[:200]}')

    def skips(self):
        """A test that cannot run fails, and only tests/stop.mjs may say that a skip is meant (Issues__Send #289)."""
        for f in sorted((ROOT / 'tests').glob('*.mjs')):
            if f.name != 'stop.mjs' and re.search(r'process\.exit\(\s*(0\s*)?\)|[\'"`]SKIP', f.read_text(encoding='utf-8')): self.fail(f'tests/{f.name}: ends well when it did not run. Use stop() from tests/stop.mjs')

    def media(self):
        """Every piece on /admin/media/ has its files, its licence, and says so when AI helped (Issues__Send #501)."""
        import examples_page, lang, letters_page, media
        for what in media.problems(*media.load()) + examples_page.problems(examples_page.load()) + letters_page.problems(letters_page.load()) + lang.problems(): self.fail(what)

    def links(self):
        import lang
        print('== links, twins, llms.txt, origins')
        pages = sorted(p for p in WWW.rglob('*.html'))
        linked = set()
        llms = (WWW / 'llms.txt').read_text(encoding='utf-8') if (WWW / 'llms.txt').exists() else ''
        for page in pages:
            text = page.read_text(encoding='utf-8')
            rel = page.relative_to(WWW).as_posix()
            twin = page.with_suffix('.md')
            if rel == '404.html': continue
            if rel.split('/')[0] in lang.languages(): pass          # /pt/: its twin is the English one, and the foot of the page leads there
            elif not twin.exists(): self.fail(f'{rel}: no markdown twin')
            elif '/' + rel.removesuffix('index.html') in sitekit.Site.SILENT: pass          # no list leads there
            elif '(/' + twin.relative_to(WWW).as_posix() + ')' not in llms: self.fail(f'{rel}: twin not in llms.txt')
            for m in re.finditer(r'(?:href|src)="([^"]+)"', text):
                ref = m.group(1)
                if ref.startswith(('http://', 'https://', 'mailto:', 'data:', 'javascript:', '#', 'blob:')):
                    tagm = re.search(r'<(script|link)[^>]*(src|href)="' + re.escape(ref) + '"[^>]*>', text)
                    if tagm and not ref.startswith(('data:',)):
                        tag = tagm.group(0)
                        if 'rel="canonical"' in tag or 'rel="license"' in tag or 'rel="alternate"' in tag or 'rel="me"' in tag: continue
                        if ref.startswith('https://api.send.sgit.ai/') and 'type="module"' in tag: continue   # the pinned release, checked by the manifest step
                        if ref.startswith('https://api.send.sgit.ai/') and 'rel="modulepreload"' in tag: continue             # the same files, named early; address, hash and list checked in speed()
                        if ref.startswith('https://api.storyboards.sgit.ai/') and 'integrity="sha384-' in tag and 'crossorigin="anonymous"' in tag: continue   # the storyboard kit, pinned with integrity; checked in pin()
                        self.fail(f'{rel}: loads from another origin: {ref[:80]}')
                    continue
                path = ref.split('#')[0].split('?')[0]
                if not path: continue
                target = (WWW / path.lstrip('/')) if path.startswith('/') else (page.parent / path)
                if re.match(r'^/v\d+\.\d+\.\d+/', path): target = ROOT / 'releases' / path.lstrip('/')     # a release directory, served beside www/
                if path == '/releases.json': continue                                                       # written by release.py site
                target = target.resolve()
                if target.is_dir(): target = target / 'index.html'
                if not target.exists(): self.fail(f'{rel}: broken reference {ref}')
                else:
                    try: linked.add(target.relative_to(WWW.resolve()).as_posix())
                    except ValueError: pass
        for page in pages:
            rel = page.relative_to(WWW).as_posix()
            if rel != 'index.html' and rel not in linked and rel != '404.html' and '/' + rel.removesuffix('index.html') not in sitekit.Site.SILENT:          # a payment comes back there, and no page leads to it
                self.fail(f'{rel}: no page links to it (an orphan is unpublished)')
        for p in WWW.rglob('*.md'):
            if not p.with_suffix('.html').exists() and p.name not in ('README.md', 'prompt.md') and p.relative_to(WWW).parts[0] != 'api': self.fail(f'{p.relative_to(WWW)}: a twin without a page')

    def leaks(self, name, data, allow):
        """What is wrong with the bytes of one file, as a set of words. No file is skipped, for its ending or for what is in it."""
        if hashlib.sha256(data).hexdigest() in PICTURES: return set()
        out = {'a PNG that is not one of the six of the test agents. A picture can carry a private key: use SVG or JPEG, or look at it and add its SHA-256 to PICTURES'} if name.lower().endswith('.png') else set()
        for end, sha in EXCEPTIONS.items():
            if name.replace('\\', '/').endswith(end):
                lines = data.split(b'\n'); same = [i for i, l in enumerate(lines) if hashlib.sha256(l).hexdigest() == sha]
                if len(same) == 1: data = b'\n'.join(l for i, l in enumerate(lines) if i != same[0])          # that one line once, nothing else
        if self.clean(data, name, allow): return out
        for layer, why, changed in keyscan.layers(data, name):
            if layer is None: out.add(f'{why}. It can carry a private key: put the files in as they are'); continue
            out |= self.in_layer(layer, changed, allow)
        return out

    def in_layer(self, layer, changed, allow):
        """What is wrong with one layer of bytes."""
        out = set()
        if keyscan.PNG.search(layer): out.add('a PNG that is not one of the six of the test agents. A picture can carry a private key: use SVG or JPEG, or look at it and add its SHA-256 to PICTURES')
        out |= {f'a private key, {k}' for k in keyscan.private_keys(layer, PUBLISHED, changed)}
        for pat, what in TRIPWIRE:
            for m in re.finditer(pat.encode(), layer):
                if m.group(0).decode('latin-1') not in allow: out.add(f'looks like {what}: {m.group(0)[:12].decode("latin-1")}…')
        return out

    def clean(self, data, name, allow):
        """Whether every piece of a text is clean (keyscan.pieces). Each piece is read as strictly as it can be, and once by this process: the versions of a page are nearly the same. One piece that is not
        clean, or a file that is no text or an archive, and the whole file is read as always, so what is said of a file never comes from here."""
        parts = keyscan.pieces(data)
        if parts is None or next(keyscan._archives(data, name), None): return False
        known = CLEAN.setdefault(frozenset(allow), set())
        for part in parts:
            mark = hashlib.sha256(part).digest()
            if mark in known: continue
            if any(layer is None or self.in_layer(layer, False, allow) for layer, _, _ in keyscan.layers(part, one=True)): return False
            known.add(mark)
        return True

    def scan(self, things):
        """things: (name, bytes, and where it is when the name does not say it). The same bytes under two names, as in website/ and www/, are read once."""
        allow = set()
        allow_file = ROOT / 'tools' / 'tripwire-allow.txt'
        if allow_file.exists():
            allow = {l.split('#')[0].strip() for l in allow_file.read_text(encoding='utf-8').splitlines() if l.split('#')[0].strip()}
        marks, once = [], {}
        for name, data, *where in things:
            mark = hashlib.sha256(data).digest(), Path(name).suffix.lower()
            marks.append((name + ''.join(where), mark)); once.setdefault(mark, (name, data))
        once = dict(sorted(once.items(), key=lambda x: re.sub(r'/r/[0-9a-f]{10}/', '/r/', x[1][0])))          # the versions of one file stand together, so that one process reads them (CLEAN)
        # Each file is looked at alone, so all the processors of the machine share them. One that breaks off ends the gate with an error.
        with concurrent.futures.ProcessPoolExecutor(len(os.sched_getaffinity(0)) if hasattr(os, 'sched_getaffinity') else os.cpu_count()) as pool:
            known = dict(zip(once, pool.map(self.leaks, *zip(*once.values()), itertools.repeat(allow), chunksize=max(4, min(64, len(once) // 256))), strict=True)) if once else {}
        for name, mark in marks:
            for what in sorted(known[mark]): self.fail(f'{name}: {what}')

    def tripwire(self, root=ROOT, files=None):
        print('== the leak tripwire')
        self.scan((str(f.relative_to(root)), f.read_bytes()) for f in (tracked() if files is None else files))

    def history(self, commits, root=ROOT):
        """The same scan over every file, and every message of a commit, that these commits add. What a later commit takes out is still there for everybody."""
        print(f'== the leak tripwire, over the history {commits}')
        git = lambda *a, **more: subprocess.run(['git', *a], cwd=root, capture_output=True, check=True, **more).stdout
        names = dict((line.split(b' ', 1) + [b''])[:2] for line in git('rev-list', '--objects', commits, '--').splitlines())
        def things():
            out, at = git('cat-file', '--batch', input=b''.join(n + b'\n' for n in names)), 0
            while at < len(out):
                end = out.index(b'\n', at); name, kind, size = out[at:end].split(); at = end + 1; data = out[at:at + int(size)]; at += int(size) + 1
                if kind != b'tree': yield names[name].decode(errors='replace') or kind.decode(), data, f' in {name[:10].decode()}'          # the name as it is: some rules go by its ending. Git gives one name for each content, the first; the rules for the bytes do not need it
        self.scan(things())
        print(f'   {len(names)} objects')

    def free_key(self):
        print('== the free access key, in one place')
        key, only = free.read(ROOT)['key'], {'website/data/free.json', 'www/' + free.FILE}
        for f in tracked() if key else ():
            if str(f.relative_to(ROOT)) not in only and key.encode() in f.read_bytes(): self.fail(f'{f.relative_to(ROOT)}: has the free access key in it. It belongs in website/data/free.json only')

    def prose(self):
        print('== prose: no em-dash; absolutes as an advisory')
        for f in tracked():
            if f.suffix not in ('.md', '.html', '.txt') or 'vendor' in f.parts or f.parts[-2:] == ('www', 'llms-full.txt'): continue
            if 'briefs' in f.parts and 'transcript' in f.name: continue    # the person's own words, published as spoken
            text = f.read_text(encoding='utf-8')
            for i, line in enumerate(text.splitlines(), 1):
                if '—' in line: self.fail(f'{f.relative_to(ROOT)}:{i}: em-dash in prose')
                for a in ABSOLUTES:
                    if re.search(a, line, re.I) and not re.search(QUOTED + a, line, re.I): self.advisories.append(f'{f.relative_to(ROOT)}:{i}: absolute: {re.search(a, line, re.I).group(0)}')

    def pin(self):
        print('== the API pin: tools/api.json, tools/api-manifest.json, assets/app/api.js')
        pin = json.loads((ROOT / 'tools' / 'api.json').read_text(encoding='utf-8'))
        manifest = json.loads((ROOT / 'tools' / 'api-manifest.json').read_text(encoding='utf-8'))
        src = (ROOT / 'website' / 'assets' / 'app' / 'api.js').read_text(encoding='utf-8')
        m = re.search(r"PINNED\s*=\s*'([^']+)'", src)
        if not m: self.fail('assets/app/api.js: no PINNED constant'); return
        if m.group(1) != pin['entry']: self.fail(f"assets/app/api.js pins {m.group(1)}, tools/api.json says {pin['entry']}")
        source, prefix = f"{pin['host']}/{pin['release']}/", f"{pin.get('served', pin['host'])}/{pin['release']}/"
        if not pin['entry'].startswith(prefix): self.fail(f"tools/api.json: entry is not under {prefix}")
        if hashlib.sha256((ROOT / 'tools' / 'api-manifest.json').read_bytes()).hexdigest() != pin.get('manifest_sha256'): self.fail('tools/api-manifest.json changed without tools/api.json: the release, the manifest and its sha256 change together (security, the API from this site)')
        if pin.get('served'):          # the copy of the release, byte for byte, in the source and as published (security, conditions 1 and 3)
            for where in (ROOT / 'website' / 'static' / 'api' / pin['release'], WWW / 'api' / pin['release']):
                files = {f.relative_to(where).as_posix(): f for f in where.rglob('*') if f.is_file()} if where.exists() else {}
                if not files: self.fail(f'{where.relative_to(ROOT)}: the copy of the API is missing'); continue
                for name, f in files.items():
                    e = manifest['entries'].get(name)
                    if name != 'manifest.json' and (not e or hashlib.sha256(f.read_bytes()).hexdigest() != e['sha256']): self.fail(f'{f.relative_to(ROOT)}: not the file of the release, byte for byte')
                if files.get('manifest.json') and files['manifest.json'].read_bytes() != (ROOT / 'tools' / 'api-manifest.json').read_bytes(): self.fail(f'{where.relative_to(ROOT)}/manifest.json is not the release\'s manifest')
                for name in manifest['entries']:
                    if name.startswith(('send/', 'vendor/')) and name not in files: self.fail(f'{where.relative_to(ROOT)}: {name} of the release is missing')
        if manifest.get('release') != pin['release']: self.fail(f"tools/api-manifest.json is for {manifest.get('release')}, the pin says {pin['release']}")
        if pin['entry'][len(prefix):] not in manifest.get('entries', {}): self.fail(f"the entry {pin['entry'][len(prefix):]} is not in the manifest")
        for f in tracked():
            if f.suffix in ('.js', '.mjs', '.html', '.md') and 'www' not in f.parts and 'vendor' not in f.parts and 'articles' not in f.parts:   # an article is the record of its day and may name the release it was written against
                for hit in re.findall(r'https://api\.send\.sgit\.ai/v\d+\.\d+\.\d+/send/[\w./-]+\.js', f.read_text(encoding='utf-8')):
                    if not hit.startswith(source): self.fail(f'{f.relative_to(ROOT)}: references a release other than the pinned one: {hit}')
                    elif hit[len(source):] not in manifest.get('entries', {}): self.fail(f'{f.relative_to(ROOT)}: {hit} is not in the pinned manifest')
        for page in WWW.rglob('*.html'):                              # `strict: yes` in the front matter: tools/sitekit.py policy()
            raw = page.read_text(encoding='utf-8').replace(sitekit.Site.OPEN, ''); text = versions.plain(raw)          # the one rule of a page to read is no policy here: workers() looks at it
            if 'http-equiv="Content-Security-Policy"' not in text: continue
            rel = page.relative_to(WWW)
            policy = html.unescape(re.search(r'http-equiv="Content-Security-Policy" content="([^"]*)"', text).group(1))
            rule = {r.split()[0]: r.split()[1:] for r in policy.split('; ')}
            allowed = {"'self'", prefix, pin['host'] + '/'}
            table = re.search(r'<script type="importmap">(.*?)</script>', raw)
            if table and 'integrity' not in json.loads(table.group(1)): allowed.add("'sha256-" + base64.b64encode(hashlib.sha256(table.group(1).encode()).digest()).decode() + "'"); table = None          # only the map to this build's copy (tools/versions.py)
            if table:
                allowed.add("'sha256-" + base64.b64encode(hashlib.sha256(table.group(1).encode()).digest()).decode() + "'")
                want = {prefix + p: 'sha256-' + base64.b64encode(bytes.fromhex(e['sha256'])).decode() for p, e in manifest['entries'].items() if p.endswith(('.js', '.mjs')) and not p.startswith('tests/')}
                if json.loads(table.group(1)).get('integrity') != want: self.fail(f'{rel}: the hashes of the API are not those of the pinned manifest')
                if text.index('type="importmap"') > text.index(' src='): self.fail(f'{rel}: a script loads before the hashes of the API')
            elif 'api.send.sgit.ai/' in ' '.join(rule['script-src']) and rel.parts[0] != 'google': self.fail(f'{rel}: loads the API without its hashes')
            inline = [(m[1], m[2]) for m in re.finditer(r'<script(?![^>]*\bsrc=)(?! type="importmap")([^>]*)>(.*?)</script>', text, re.S)]          # one script stands in the page, and it is our own files: sitekit.py start_script()
            ours = [f for f in sitekit.STARTS if inline and sitekit.start_code(ROOT / 'website', [f]) in inline[0][1]]
            if inline:
                if len(inline) > 1 or inline[0][1] != sitekit.start_code(ROOT / 'website', ours) or 'assets/theme.js' not in ours: self.fail(f'{rel}: the script in the page is not the files that it is made of')
                allowed.add("'sha256-" + base64.b64encode(hashlib.sha256(inline[0][1].encode()).digest()).decode() + "'")
                if not (text.index('http-equiv="Content-Security-Policy"') < (text.index('type="importmap"') if table else text.index('<script')) <= text.index(inline[0][1]) < text.index(' src=')): self.fail(f'{rel}: the script in the page is not the first one after the policy and the hashes')
            if not set(rule['script-src']) <= allowed: self.fail(f'{rel}: the policy allows scripts from somewhere else: {rule["script-src"]}')
            only = ['https:']
            notes = rule.get('connect-src') == ['https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp'] and 'src="/assets/obs/sg-obs.js"' in text   # a counted page may reach the note address, and nothing else (Issues__Send #206)
            notes = notes or (rel.as_posix() == 'feedback/index.html' and set(rule.get('connect-src', [])) <= {'https://dev.send.sgraph.ai/api/vault/append/write/lryfuxhaazw6', 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp', 'https://dev.send.sgraph.ai/api/vault/read/fiyd2udj/', 'https://dev.send.sgraph.ai/api/vault/append/write/2jf9zxr7', 'https://dev.send.sgraph.ai/api/vault/read/6p3bxsyt/'})          # /feedback/ writes to its lane, and to nothing else (Issues__Send #228), and reads the one vault with the answers (#654)
            notes = notes or (rel.as_posix() in ADMIN_READS and rule.get('connect-src') == ['https://conductor.agents.sovereignweb.site/factory/dinis-cruz/cl-1/send/', 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp'])          # five pages of Admin read the files of one folder, and reach nothing else (Issues__Send #521)
            notes = notes or (rel.as_posix() == 'admin/issues/index.html' and rule.get('connect-src') == ['https://sovereignwebsite.github.io/Issues__Send/', 'https://api.github.com/repos/SovereignWebsite/Issues__Send/issues/', 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp'])          # /admin/issues/ reads the published files of our issues and asks GitHub for the comments of one, and reaches nothing else (Issues__Send #515)
            notes = notes or (rel.as_posix() == 'admin/activity/index.html' and rule.get('connect-src') == ['https://maestro.agent.sovereignweb.site/observatory/data/activity.json', 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp'])          # /admin/activity/ reads one file, and reaches nothing else (Issues__Send #1052)
            notes = notes or (rel.as_posix() == 'admin/index.html' and rule.get('connect-src') == ['https://conductor.agents.sovereignweb.site/factory/dinis-cruz/cl-1/send/', 'https://api.github.com/search/issues', 'https://api.github.com/repos/SovereignWebsite/Issues__Send/issues/', 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp'])          # /admin/ reads what waits, and asks GitHub for the questions for Dinis on our issues (Issues__Send #521)
            notes = notes or (rel.as_posix() in ('drive/index.html', 'pt/drive/index.html', 'files/index.html', 'pt/files/index.html') and rule.get('connect-src') == ['https://www.googleapis.com', 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp'])          # /drive/ holds the permission for the hidden folder: it reaches Google, and no server (cl-1.security.semgrep, Issues__Send #74). /files/ lists what is there and asks no server either (#1119)
            notes = notes or (rel.as_posix() in CHECKS and rule.get('connect-src') == ["'self'", 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp'])          # /check/ reads the files of this site again, to hash them, and reaches nothing else (Issues__Send #528)
            if rule['default-src'] != ["'none'"] or (rule.get('connect-src', only) != only and not notes) or 'require-trusted-types-for' not in rule: self.fail(f'{rel}: the policy is wider than it should be')
            if not notes and ('connect-src' in rule) != ('assets/policy.js' in ours): self.fail(f'{rel}: a page that talks to a server needs assets/policy.js, and only such a page')
            if re.search(r'localhost|127\.0\.0\.1', policy + ''.join(re.findall(r'data-connect="[^"]*"', text))): self.fail(f'{rel}: the live policy allows this machine')
            if text.index('http-equiv="Content-Security-Policy"') > min(text.index('<script'), text.index('<link')): self.fail(f'{rel}: the policy is not first')
            if re.search(r'<style|<[^>]*\s(style|on\w+)=', text): self.fail(f'{rel}: inline script or style on a page with a strict policy')
        self.kinds(); self.workers()

    WORKERS = {}          # the pages that may start a worker: {'tools/x/index.html': ("worker-src 'self'", 'why, and the word of security')}. Empty: no page needs one

    def workers(self):
        """No page needs a worker, so none may start: worker-src 'none' stands in the first policy of every page and every frame, before any script (sitekit.py NO_WORKER)."""
        for page in sorted(f for f in WWW.rglob('*') if f.suffix in ('.html', '.htm')):
            rel, text = page.relative_to(WWW).as_posix(), page.read_text(encoding='utf-8'); m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)">', text)
            rules = [r.strip() for r in html.unescape(m[1]).split(';')] if m else []; want = self.WORKERS.get(rel, (sitekit.Site.NO_WORKER,))[0]
            if [r for r in rules if r.startswith('worker-src')] != [want] or '<script' in text[:m.start()]: self.fail(f'{rel}: it has to say {want}, once, in its policy and before its first script. A page that needs a worker stands in WORKERS of tools/check.py, and security reads it first')
        for rel in self.WORKERS:
            if not (WWW / rel).is_file(): self.fail(f'{rel} stands in WORKERS of tools/check.py, and there is no such page')

    def kinds(self):
        """website/data/page-kinds.json names every page with a policy: none without its line, and none that lost its policy (Issues__Send #535)."""
        pages = json.loads((ROOT / 'website' / 'data' / 'page-kinds.json').read_text(encoding='utf-8'))['pages']; has = lambda f: 'http-equiv="Content-Security-Policy"' in f.read_text(encoding='utf-8').replace(sitekit.Site.OPEN, '')
        for f in sorted(WWW.rglob('index.html')):
            page = f.parent.relative_to(WWW).as_posix().strip('.')
            if page.split('/')[0] in ('r', 'pt') or page.startswith('designs/') or page in pages or not has(f): continue
            self.fail(f'/{page}/ has a policy and no line in website/data/page-kinds.json. Say there what it may do, such as  "{page}": {{"talks": []}}')
        for page, may in pages.items():
            for f in (WWW / page / 'index.html', WWW / 'pt' / page / 'index.html'):
                if f.parent.parts[len(WWW.parts):][:1] == ('pt',) and not f.exists(): continue          # not every page is there in Portuguese
                if not f.exists() or not has(f): self.fail(f'/{f.parent.relative_to(WWW)}/: no policy, and website/data/page-kinds.json says that it has one')
            closed = f'/{page}/'.startswith(sitekit.Site.QUIET) and page != 'secret/done'
            if closed != bool(may.get('closed')) or closed and may['talks']: self.fail(f'/{page}/ is closed in one of these two and not in the other: website/data/page-kinds.json, and QUIET in tools/sitekit.py')
            hosts = sitekit.Site.HOSTS; unknown = set(may['talks']) - set(hosts) - {'server'}
            if unknown: self.fail(f'website/data/page-kinds.json: "{page}" talks to {", ".join(sorted(unknown))}, and sitekit.py HOSTS has no such name'); continue
            if not (WWW / page / 'index.html').exists(): continue
            text = html.unescape(versions.plain((WWW / page / 'index.html').read_text(encoding='utf-8'))); found = re.search(r'data-connect="([^"]*)"' if 'server' in may['talks'] else r'connect-src ([^;"]*)', text)
            got, want = set(found[1].split()) if found else set(), {hosts[h] for h in may['talks'] if h in hosts} | (set() if closed else {hosts['notes']})
            if got != want: self.fail(f'/{page}/ may reach {" ".join(sorted(got)) or "nothing"}, and website/data/page-kinds.json says {" ".join(sorted(want)) or "nothing"}')
            if bool(may['talks']) != bool(may.get('why')): self.fail(f'website/data/page-kinds.json: "{page}" needs a "why" beside what it talks to, and none when it talks to nobody')
            if set(may) - {'talks', 'why', 'closed', 'picture', 'media'}: self.fail(f'website/data/page-kinds.json: a word that nobody reads, at "{page}"')

    def speed(self):
        """Every module that a page needs is named in its head, and no other one (tools/modules.py), after the import map with the hashes and with its own hash.
        And no page is over its budget: the most requests, and KB of our own files as they travel, before it works. The code of the API counts as requests here."""
        print('== usage: the copy of the units is the one that was read')
        import usage
        if problem := usage.wrong(ROOT): self.fail(problem)
        print('== speed: the modules in the head, and tools/budget.json')
        read, budget, (base, _) = lambda a: (WWW / a).read_text(encoding='utf-8'), json.loads((ROOT / 'tools' / 'budget.json').read_text(encoding='utf-8'))['pages'], modules.pinned()
        for page in sorted(WWW.rglob('index.html')):
            text, rel = page.read_text(encoding='utf-8'), page.relative_to(WWW).as_posix()
            named, need = re.findall(r'<link rel="modulepreload" href="([^"]+)"', text), modules.needed(text, read)
            for a in sorted(set(need) - set(named)): self.fail(f'{rel}: needs {a}, and its head does not name it')
            for a in sorted(set(named) - set(need)): self.fail(f'{rel}: its head names {a}, and it does not need that')
            if len(named) != len(set(named)): self.fail(f'{rel}: names a module twice')
            if ''.join(re.findall(r'<link rel="modulepreload".*\n', text)) != modules.links(text, read): self.fail(f'{rel}: a line for a module is not as tools/modules.py writes it, with the hash of the pinned release')
            if any(a.startswith(base) for a in named) and 'type="importmap"' not in text[:text.index('rel="modulepreload"')]: self.fail(f'{rel}: names the API before its hashes, or without them')
        text = read('send/index.html'); at = re.search(r'href="(/r/[0-9a-f]{10}/assets/)app/send\.js"', text)[1]          # what send.js asks for before it imports the page after the sending
        want = sorted(a[len(at):] for a in set(modules.needed(f'<script type="module" src="{at}app/hand-over.js">', read)) - set(modules.needed(text, read))); told = re.search(r"^const MAKING = '([^']*)'", read(at.lstrip('/') + 'app/send.js'), re.M)[1].split()
        if told != want: self.fail(f"send.js: MAKING has to be '{' '.join(want)}'")
        for address, most in budget.items():
            text = (WWW / address.strip('/') / 'index.html').read_text(encoding='utf-8')
            files = set(modules.needed(text, read)) | set(re.findall(r'<script[^>]* src="([^"]+)"', text)) | set(re.findall(r'<link rel="stylesheet" href="([^"]+)"', text)) | {m[1] for m in re.finditer(r'<img (?![^>]*loading="lazy")[^>]*src="([^"]+)"', text)}
            own = [WWW / f.lstrip('/') for f in files if not f.startswith(('https:', base))]; travel = lambda f: f.stat().st_size if f.suffix in ('.webp', '.jpg', '.png') else len(gzip.compress(f.read_bytes(), 6, mtime=0))          # the API is counted as before, when it came from its own host
            raw = len(gzip.compress(text.encode(), 6, mtime=0)) + sum(map(travel, own)); requests, kb = 1 + len(files), round(raw / 1024)
            print(f"   {address} {requests} requests of {most['requests']}, {kb} KB of {most['kb']}")
            if requests > most['requests']: self.fail(f"{address}: {requests} requests before it works, and tools/budget.json allows {most['requests']}")
            if kb > most['kb']: self.fail(f"{address}: {kb} KB before it works, and tools/budget.json allows {most['kb']}")
            if 'with_account' in most:          # the same page for somebody with an account of #507: it also loads accounts.mjs (and is a request more)
                with_kb = round((raw + travel(WWW / (m[0].lstrip('/') if (m := re.search(r'/r/[0-9a-f]{10}/assets/', text)) else 'assets/') / 'app' / 'accounts.mjs')) / 1024)
                print(f"   {address} with an account: {requests + 1} requests, {with_kb} KB of {most['with_account']}")
                if with_kb > most['with_account']: self.fail(f"{address}: {with_kb} KB with an account, and tools/budget.json allows {most['with_account']}")

    def storyboards_pin(self):
        print('== the storyboard kit pin: tools/storyboards-api.json')
        pin = json.loads((ROOT / 'tools' / 'storyboards-api.json').read_text(encoding='utf-8'))
        for page in WWW.rglob('*.html'):
            text = page.read_text(encoding='utf-8')
            for m in re.finditer(r'<(?:script|link)[^>]*(?:src|href)="(https://api\.storyboards\.sgit\.ai/[^"]+)"[^>]*>', text):
                tag, url = m.group(0), m.group(1)
                if not url.startswith(pin['base']): self.fail(f'{page.relative_to(WWW)}: kit reference outside the pinned release: {url}'); continue
                path = url[len(pin['base']):]
                f = pin['files'].get(path)
                if not f: self.fail(f'{page.relative_to(WWW)}: {path} is not in the pinned manifest'); continue
                if f'integrity="{f["integrity"]}"' not in tag: self.fail(f'{page.relative_to(WWW)}: {path} carries the wrong integrity string')
        for f in (ROOT / 'www' / 'storyboards').rglob('bundle.json'):
            try: json.loads(f.read_text(encoding='utf-8'))
            except ValueError: self.fail(f'{f.relative_to(ROOT)}: not JSON')

    def case_preview(self, rel, text, address):
        """A copied link must describe and lead to this page, including its language (#224)."""
        head = text.partition('</head>')[0]
        canonical = re.findall(r'<link rel="canonical" href="([^"]*)"', head)
        if canonical != [address]: self.fail(f'{rel}: expected one canonical link to {address}')
        fields = {}
        for key, value in re.findall(r'<meta (?:property|name)="([^"]+)" content="([^"]*)"', head):
            fields.setdefault(key, []).append(html.unescape(value))
        if fields.get('og:url') != [address]: self.fail(f'{rel}: expected one og:url for {address}')
        description = fields.get('description', [])
        if len(description) != 1 or not description[0].strip():
            self.fail(f'{rel}: expected one page description')
        for prefix in ('og', 'twitter'):
            if fields.get(prefix + ':description') != description:
                self.fail(f'{rel}: {prefix}:description differs from the page description')
            for suffix in ('title', 'image', 'image:alt'):
                key = f'{prefix}:{suffix}'
                if len(fields.get(key, [])) != 1: self.fail(f'{rel}: expected one {key}')

    def previews(self):
        import lang
        print('== the preview of a link, and code shown as text')
        c = json.loads((ROOT / 'website' / 'site.json').read_text(encoding='utf-8'))
        addresses = {}
        first = re.search(r'<h1>([^<]+)</h1>', (ROOT / 'website' / 'pages' / 'index.html').read_text(encoding='utf-8'))[1]
        if not c['preview']['alt'].startswith(first): self.fail(f'the preview picture of the home page does not say "{first}", as the page does: node tools/preview.mjs, and its alt in website/site.json')
        for pic in [c['preview'], *c.get('previews', [])]:
            for image in [pic['image'], *pic.get('local', {}).values()]:
                path = WWW / image.lstrip('/')
                if not path.is_file():
                    self.fail(f'Missing preview: {image}')
                    continue
                addresses[image] = image + '?v=' + hashlib.sha256(path.read_bytes()).hexdigest()[:16]
        def wanted(url, code):
            p = next((q for q in c.get('previews', []) if url in q['pages']), c['preview'])
            image = p.get('local', {}).get(code, p['image'])
            p = dict(p, image=addresses.get(image, image))
            return {'og:image': c['host'] + p['image'], 'og:image:alt': p['alt'], 'og:image:width': str(p['width']), 'og:image:height': str(p['height']), 'og:site_name': c['name'], 'og:title': '', 'og:description': '',
                    'twitter:card': 'summary_large_image', 'twitter:title': '', 'twitter:description': '', 'twitter:image': c['host'] + p['image'], 'twitter:image:alt': p['alt']}
        owners = {}
        for q in c.get('previews', []):
            for url in q['pages']:
                if url in owners: self.fail(f"site.json: {url} has two previews, {owners[url]} and {q['image']}")
                owners[url] = q['image']
                if not (WWW / url.strip('/') / 'index.html').is_file(): self.fail(f'site.json: a preview for {url}, and there is no such page')
        for page in WWW.rglob('*.html'):
            text, rel = page.read_text(encoding='utf-8'), page.relative_to(WWW); url = '/' + rel.as_posix().removesuffix('index.html'); code = next((x for x in lang.languages() if url.startswith(f'/{x}/')), ''); want = wanted(url[len(code) + 1:] if code else url, code)
            if code: want = {k: lang.in_words(code, url[len(code) + 1:], v) if k.endswith(':alt') else v for k, v in want.items()}
            got = {m.group(1): html.unescape(m.group(2)) for m in re.finditer(r'<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]*)">', text)}
            original = url[len(code) + 1:] if code else url
            if original.startswith('/answers/') and (original not in owners or code and not any(original in q['pages'] and code in q.get('local', {}) for q in c.get('previews', []))):
                self.fail(f'{rel}: expected a dedicated answer preview for this language')
            if original.startswith(('/use-cases/', '/answers/')):
                self.case_preview(rel, text, c['host'] + url)
            title = re.search(r'<title>(.*?)</title>', text, re.S)
            if title:
                want['og:title'] = html.unescape(title[1]).removesuffix(', ' + c['name'])
            for name, value in want.items():
                if not got.get(name) or (value and got[name] != value): self.fail(f'{rel}: no {name}, or not the right one')
            words = re.sub(r'<(code|pre|script|textarea)\b.*?</\1>', '', text, flags=re.S)
            m = re.search(r'&lt;/?(span|div|a|p|b|strong|em|code|br)\b.{0,40}', words)
            if m: self.fail(f'{rel}: shows code as text: {m.group(0)}')

    def imported(self):
        print('== every helper of ui.js that is called is imported')
        app = ROOT / 'website' / 'assets' / 'app'; names = re.findall(r'^export (?:async )?(?:const|function) (\w+)', (app / 'ui.js').read_text(encoding='utf-8'), re.M)
        for f in sorted(app.glob('*.js')):
            if f.name == 'ui.js': continue
            code = re.sub(r"/\*.*?\*/|(?<=\s)//[^\n]*|'(?:\\.|[^'\\\n])*'", ' ', f.read_text(encoding='utf-8'), flags=re.S); known = set(re.findall(r'\w+', ' '.join(re.findall(r'^import\b[^\n]*', code, re.M))))
            for n in names:
                if n not in known and re.search(rf'(?<![\w.$]){n}\(', code) and not re.search(rf'\b(?:function|const|let|var)\s+{n}\b|[{{,]\s*{n}\b[^()]*\}}\s*=|[({{,]\s*{n}\s*[,}})]', code): self.fail(f'app/{f.name}: calls {n}() of ui.js and does not import it')

    def two_ways(self):
        print('== the two ways to send a file')
        for rel in ('use/pricing/index.html', 'use/pricing/index.md', 'learn/start/index.html', 'learn/start/index.md'):
            text = html.unescape(re.sub(r'<[^>]+>', ' ', (WWW / rel).read_text(encoding='utf-8').split('<main', 1)[-1].split('</main', 1)[0]))
            if not re.search(r'own Google Drive[^#]{0,160}no access key', text, re.S): self.fail(f'{rel}: does not say that a file goes through your own Google Drive with no access key')
            if not re.search(r'(file inside a picture is\W+free|In a picture\.)[^#]{0,160}no (account|server)', text, re.I | re.S): self.fail(f'{rel}: does not say that a file goes inside a picture, with no account')
            if not re.search(r'through our server[^#]{0,60}access key', text, re.I | re.S): self.fail(f'{rel}: does not say that our server needs an access key')
            if rel.startswith('learn/') and not re.search(r'In a picture:\W+press\W+Save the picture[^#]{0,80}attach[^#]{0,60}(File|Document)', text, re.S): self.fail(f'{rel}: does not say to save a picture with a file in it, and to attach it as a file')

    # Issues__Send #682 and #687: one check for the three limits. Each way, the words that name it, and whether its limit is "up to" or "under".
    WAYS = {'picture': (r'picture|imagem', r'(?:up to|até)'), 'drive': (r'Google Drive', r'(?:up to|até)'), 'server': (r'our server|through Send|nosso servidor|pelo Send', r'(?:under|menos de)')}
    LIMIT_PAGES = {'index.html': ('picture', 'drive', 'server'), 'use/pricing/index.html': ('picture', 'drive', 'server')}

    def limits(self):
        print('== the three limits of a file, where the home page and Prices name them')
        from html.parser import HTMLParser
        shorts = ' '.join(f['short'] for sec in json.loads((ROOT / 'website' / 'data' / 'features.json').read_text(encoding='utf-8'))['sections'] for g in sec.get('groups', [sec]) for f in g.get('features', []) if 'short' in f)
        found = {w: re.search(rx, shorts) for w, rx in (('picture', r'up to (\d+) MB inside a picture'), ('drive', r'up to (\d+) MB through your own Google Drive'), ('server', r'under (\d+) MB through our server'))}
        if not all(found.values()): self.fail('website/data/features.json: does not give the three limits of a file in its short lines'); return
        limit = {w: m.group(1) for w, m in found.items()}
        BLOCK = {'p', 'li', 'label', 'summary', 'td', 'th', 'dt', 'dd', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'legend', 'figcaption'}

        class Blocks(HTMLParser):
            def __init__(self):
                super().__init__(convert_charrefs=True); self.stack, self.blocks, self.text, self.at = [], [], None, None
            def handle_starttag(self, tag, attrs):
                a = dict(attrs); self.stack.append((tag, f"{a.get('id', '')} {a.get('class', '')}"))
                if tag in BLOCK: self.flush(); self.text, self.at = [], ' '.join(x for _, x in self.stack)
            def handle_endtag(self, tag):
                if tag in BLOCK: self.flush()
                while self.stack:
                    if self.stack.pop()[0] == tag: break
            def handle_data(self, data):
                if self.text is not None: self.text.append(data)
            def flush(self):
                if self.text: self.blocks.append((' '.join(''.join(self.text).split()), self.at))
                self.text = None

        def ways(text): return [w for w, (rx, _) in self.WAYS.items() if re.search(rx, text, re.I)]
        for rel, needed in self.LIMIT_PAGES.items():
            for lang in ('', 'pt/'):
                page = WWW / (lang + rel)
                if not page.exists(): self.fail(f'{lang + rel}: is missing'); continue
                b = Blocks(); b.feed(page.read_text(encoding='utf-8').split('<main', 1)[-1].split('</main', 1)[0]); b.flush()
                seen = set()
                for text, at in b.blocks:
                    for sentence in re.split(r'(?<=[.;!?])\s+', text):
                        for m in re.finditer(r'(\d+(?:[.,]\d+)?) ?MB\b', sentence):
                            near = ways(sentence) or ways(text) or ways(at.replace('google', 'Google Drive').replace('transfer', 'our server'))
                            if len(near) != 1: self.fail(f'{lang + rel}: "{sentence[:90]}" names {m.group(0)} beside {len(near)} ways of sending: say which one it is for'); continue
                            w = near[0]
                            if m.group(1) != limit[w]: self.fail(f'{lang + rel}: "{sentence[:90]}" gives {m.group(0)} for {w}, and features.json says {limit[w]} MB'); continue
                            if not re.search(self.WAYS[w][1] + r'\s*$', sentence[:m.start()], re.I): self.fail(f'{lang + rel}: "{sentence[:90]}": the limit for {w} is "{"under" if w == "server" else "up to"}" {limit[w]} MB'); continue
                            seen.add(w)
                for w in needed:
                    if w not in seen: self.fail(f'{lang + rel}: does not say the limit of a file for {w}, {limit[w]} MB')

    def use_page(self):
        print('== /use/ says whom it is for, before anything else (Issues__Send #749, part 4)')
        import lang as words
        own_code = 'Sending from your own code needs'          # in Portuguese it comes from the list, as every translation does
        for lang, send, own in (('', '/send/', own_code), ('pt/', '/pt/send/', next((w[own_code] for w in words.files('pt').values() if own_code in w), own_code))):
            page = WWW / lang / 'use' / 'index.html'
            if not page.exists(): self.fail(f'{lang}use/index.html: is missing'); continue
            main = page.read_text(encoding='utf-8').split('<main', 1)[-1].split('</main', 1)[0]
            top = main.split('<h2', 1)[0]
            text = ' '.join(re.sub(r'<[^>]+>', ' ', main).split())
            if f'href="{send}"' not in top: self.fail(f'{lang}use/: no link to {send} before the first heading: somebody new must find the way to send with no account at once')
            if own not in text: self.fail(f'{lang}use/: does not say that an access key is for sending from your own code ("{own}")')
            if re.search(r'\bSending\s+needs\b', text): self.fail(f'{lang}use/: says that sending needs an access key, which is true for code only (#749, part 4)')

    def versions(self):
        print('== the version, in one place')
        v = json.loads((ROOT / 'tools' / 'version.json').read_text(encoding='utf-8'))
        data = json.loads((ROOT / 'website' / 'data' / 'versions.json').read_text(encoding='utf-8'))
        if not data['versions'] or data['versions'][0]['version'] != v['version']:
            self.fail(f"website/data/versions.json's newest entry is not {v['version']}")
        if not re.match(r'^v\d+\.\d+\.\d+$', v['version']): self.fail('tools/version.json: not vX.Y.Z')
        if wrong := frame.early(v['version']): self.fail(wrong)
        for page in WWW.rglob('*.html'):
            if page.name == '404.html': continue
            if f'data-version="{v["version"]}"' not in page.read_text(encoding='utf-8'):
                self.fail(f'{page.relative_to(WWW)}: does not show {v["version"]}')
        readme = (ROOT / 'README.md').read_text(encoding='utf-8')
        if v['version'] not in readme: self.advisories.append(f'README.md does not mention {v["version"]}')

    def reality(self):
        """The page /about/reality/ says "If it is not listed here, it does not exist". So a version that brings a feature has a row, or is named in one, and what a row names as evidence is there."""
        print('== the list of what exists: every version with a new feature is in it, and its evidence is there (Issues__Send #291)')
        F, V = (json.loads((ROOT / 'website' / 'data' / f'{n}.json').read_text(encoding='utf-8')) for n in ('features', 'versions'))
        rows = [f for s in F['sections'] for f in s['features']]; named = set(re.findall(r'v\d+\.\d+\.\d+', ' '.join(f"{f['feature']} {f.get('since', '')} {f.get('evidence', '')}" for f in rows)))
        for v in V['versions']:
            if v['version'] == 'v0.1.37': break          # the list was brought up to date by hand until here
            if v.get('kind') == 'feature' and v['version'] not in named: self.fail(f"website/data/features.json: {v['version']} brought a feature, \"{v['title']}\", and no row names it")
        for name, kinds in (('Works today', ('shipped',)), ('On trial', ('trial',)), ('Not there', ('proposed', 'absent', 'coming'))):
            short = [f['short'] for f in rows if f.get('short') and f['status'] in kinds]
            if not 5 <= len(short) <= 12 or any(len(y) > 90 for x in short for y in re.sub(r'^\{\{free:|\}\}$', '', x).split('||')): self.fail(f'website/data/features.json: "{name}" has {len(short)} short lines. It has to be 5 to 12, of at most 90 letters each')
        for f in rows:
            for e in re.findall(r'`(/?[\w.-]+/[\w./-]*)`', f.get('evidence', '')):
                if e != 'send/send-secret.js' and not any((ROOT / x).exists() for x in ((e, f'website/{e}') if e[0] != '/' else (f'www{e}',))): self.fail(f"website/data/features.json: \"{f['feature'][:60]}\" names {e}, and it is not there")

    def counted(self):
        """A new feature says what is counted of it, or why nothing is, and /about/privacy/ says each step that counts: tools/counted.py (Issues__Send #855)."""
        print('== every feature from v0.2.50 on says what is counted, and the page about it says each step')
        for wrong in counted.main([]): self.fail(wrong)

    def groups(self):
        print('== who it is for: each live page is what the data says, and shows what works by features.json and nothing else')
        G = json.loads((ROOT / 'website' / 'data' / 'groups.json').read_text(encoding='utf-8'))
        F = json.loads((ROOT / 'website' / 'data' / 'features.json').read_text(encoding='utf-8'))
        status = {f['id']: f['status'] for s in F['sections'] for f in s['features'] if f.get('id')}
        for fid, f in G['features'].items():
            if f['entry'] not in status: self.fail(f"website/data/groups.json: {fid} names {f['entry']}, which is not an id in features.json")
        for g in G['groups']:
            for fid in g['today'] + g['coming']:
                if fid not in G['features']: self.fail(f"website/data/groups.json: {g['id']} names {fid}, which it does not describe")
            if not g.get('live'): continue
            page = WWW / g['address'].strip('/') / 'index.html'
            if not page.exists(): self.fail(f"{g['address']}: no page"); continue
            text = page.read_text(encoding='utf-8')
            shown = dict(re.findall(r'data-feature="([^"]+)" data-state="([^"]+)"', text))
            for fid in g['today']:
                if status.get(G['features'][fid]['entry']) not in ('shipped', 'trial'): self.fail(f"{g['address']}: says that {fid} works, features.json says {status.get(G['features'][fid]['entry'])}")
                if G['features'][fid]['entry'] not in shown: self.fail(f"{g['address']}: does not show {fid}")
            for e, st in shown.items():
                if status.get(e) != st: self.fail(f"{g['address']}: {e} shows {st}, features.json says {status.get(e)}")
                if st not in ('shipped', 'trial'): self.fail(f"{g['address']}: shows {e}, which does not exist yet ({st})")
            if len(set(re.findall(r'<a class="h-btn" href="([^"]+)">', text))) != 1: self.fail(f"{g['address']}: not exactly one button")
            if 'data-' in page.with_suffix('.md').read_text(encoding='utf-8'): self.fail(f"{g['address']}: data- attributes in the .md twin")
            if page.stat().st_size > 300 * 1024: self.fail(f"{g['address']}: over 300 KB")
        self.run_step('node tools/groups/pages.mjs --check', ['node', 'tools/groups/pages.mjs', '--check'])
        self.run_step('node tools/drawings.mjs --check', ['node', 'tools/drawings.mjs', '--check'])
        self.run_step('node tools/use-cases/pages.mjs --check', ['node', 'tools/use-cases/pages.mjs', '--check'])

    NOTE = 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp'   # the one address a counted page may send to: the write-only box of assets/obs/config.js, not the host

    def obs_pin(self):
        """Counting (Issues__Send #206): sg-obs.js is the reviewed v1.6.4, byte for byte. Pages that hold keys or secrets, and
        strict ones, load nothing of it; a counted page with a policy names the note address in it."""
        print('== the counting client: assets/obs/sg-obs.js pinned; quiet pages silent; counted pages allowed to reach the note address only')
        want = '0ef4920145d375fda6552ba9a49c862bb0d7a6a53b08624373e1deadb1003f09'   # Site__Template__Observability client/v1.6.4/sg-obs.js (dev 042f8a1): v1.6.3 with one word, input yes or no, on reads and steps; v1.6.3 was v1.6.2 with alone(), Issues__Send #853
        got = hashlib.sha256((ROOT / 'website' / 'assets' / 'obs' / 'sg-obs.js').read_bytes()).hexdigest()
        conf = (ROOT / 'website' / 'assets' / 'obs' / 'config.js').read_text(encoding='utf-8')
        about = (ROOT / 'website' / 'pages' / 'about' / 'privacy' / 'index.html').read_text(encoding='utf-8')
        setting = lambda name: re.search(rf'"{name}": "?([a-z0-9-]+)', conf).group(1)
        if setting('visitor') != 'true' or f'for up to {setting("visitor_days")} days' not in about: self.fail('the visitor number: assets/obs/config.js and /about/privacy/ do not say the same')
        if setting('identity') != 'off': self.fail('assets/obs/config.js counts an identity, and /about/privacy/ says that it does not')
        if (setting('country') == 'true') != ('which country, as two letters' in about): self.fail('the country: assets/obs/config.js and /about/privacy/ do not say the same')
        keep, since = re.search(r'"retain": "([^"]*)"', conf), re.search(r'"retain_kept_from": "([^"]*)"', conf)          # how long the notes are kept, as the drain reads it (cl-1.observability, sites/send.sgit.ai/site.json)
        if since and not re.fullmatch(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z', since[1]): self.fail('assets/obs/config.js: retain_kept_from is not a UTC time as YYYY-MM-DDTHH:MMZ')
        if keep and keep[1] == 'forever': forever_ok = 'we keep the notes and the daily totals for as long as this site runs' in about and 'we take each note out of our records after 400 days' not in about
        else: forever_ok = 'after 400 days' in about and 'we keep the notes and the daily totals for as long as this site runs' not in about
        if not forever_ok: self.fail('how long the notes are kept: assets/obs/config.js (retain) and /about/privacy/ do not say the same')
        endpoint, vault = re.search(r'"endpoint": "([^"]+)"', conf).group(1), re.search(r'"vault_id": "([^"]+)"', conf).group(1)
        if self.NOTE != f'{endpoint}/api/vault/append/write/{vault}': self.fail('tools/check.py NOTE is not the write address of assets/obs/config.js')
        if got != want: self.fail(f'assets/obs/sg-obs.js is not the pinned v1.6.4 ({got[:16]})')
        import ast
        closed = re.search(r'QUIET = (\([^)]*\))', (ROOT / 'tools/sitekit.py').read_text(encoding='utf-8'))          # one list, in sitekit.py, so that the two cannot differ (security round 230)
        quiet = tuple(u.strip('/') + '/' for u in ast.literal_eval(closed[1]))   # the closed pages (group B)
        for page in WWW.rglob('*.html'):
            rel, text = page.relative_to(WWW).as_posix(), versions.plain(page.read_text(encoding='utf-8')).replace(sitekit.Site.OPEN, '')
            loads = 'src="/assets/obs/sg-obs.js"' in text
            silent = rel.startswith(quiet) and rel != 'secret/done/index.html'
            if '/' + rel.removesuffix('index.html') in sitekit.Site.SILENT:          # not even a frame, and its first script takes the id of a payment out of the address
                if '/assets/obs/' in text or 'connect-src' in text or 'frame-src' in text or '<meta name="referrer" content="no-referrer">' not in text or re.search(r'<script (?!type="importmap")[^>]*>|<link|<img', text)[0] != '<script src="/assets/app/credit-back.js">': self.fail(f'{rel}: this page counts nothing and reaches nothing, and credit-back.js is the first thing it loads')
                continue
            if silent and loads: self.fail(f'{rel}: a page that counts nothing loads the counter')
            if silent and rel.endswith('index.html'):               # a closed page counts through its frame only, and keeps connect-src shut (group B)
                policy = re.search(r'http-equiv="Content-Security-Policy" content="([^"]*)"', text)
                rules = {r.split()[0]: r.split()[1:] for r in html.unescape(policy.group(1)).split('; ')} if policy else {}
                frame = re.search(r'<script src="/assets/obs/frame.js" data-count="(/count/[a-z0-9-]+\.htm)" data-host="send\.sgit\.ai" defer></script>', text)
                if not policy or 'connect-src' in rules or rules.get('frame-src') != ['https://send.sgit.ai/count/']: self.fail(f'{rel}: a closed page must reach nothing, and may frame /count/ only')
                if not frame or not (WWW / frame.group(1).lstrip('/')).exists(): self.fail(f'{rel}: no counting frame, or its page is missing')
        ask = html.unescape((WWW / 'ask/panel.htm').read_text(encoding='utf-8')); want = "default-src 'none'; script-src 'self'; worker-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'"
        if f'content="{want}"' not in ask or ask.count('<script') != 1: self.fail('ask/panel.htm: the panel of Ask Send must reach nothing, and has one script (Issues__Send #951)')
        for f in sorted((WWW / 'count').glob('*.htm')):
            t = f.read_text(encoding='utf-8')
            want = "default-src 'none'; script-src 'self'; worker-src 'none'; connect-src https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'"
            if f'content="{want}"' not in t.replace('&#x27;', "'") or t.count('<script') != 2: self.fail(f'count/{f.name}: the frame must reach the note host only, with the counter and its config')
            if loads and 'http-equiv="Content-Security-Policy"' in text and 'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp' not in text and 'connect-src https:' not in text:
                self.fail(f'{rel}: loads the counter, and its policy cannot reach the note address')

    def listed(self):
        """The list of the files of the build (tools/files.py): each file of /r/<id>/ is read and hashed once here, and the build hashed it once as it wrote it."""
        print('== the list of the files of the build: tools/files.py --check')
        for what in files.problems(WWW): self.fail(f'files.json: {what}')

    def run(self):
        self.run_step('python3 tools/build.py --check', [sys.executable, 'tools/build.py', '--check'])
        self.run_step('python3 tools/people.py --check', [sys.executable, 'tools/people.py', '--check'])
        self.run_step('node tools/people-cards.mjs --check', ['node', 'tools/people-cards.mjs', '--check'])
        self.run_step('python3 tools/bounty.py --check', [sys.executable, 'tools/bounty.py', '--check'])
        self.run_step('python3 tools/modes.py --check', [sys.executable, 'tools/modes.py', '--check'])
        self.run_step('python3 tools/hashes.py --check', [sys.executable, 'tools/hashes.py', '--check'])
        self.run_step('python3 tools/words.py', [sys.executable, 'tools/words.py'])
        self.run_step('python3 tools/persona.py', [sys.executable, 'tools/persona.py'])          # "persona", and not "identity" (Issues__Send #665)
        self.listed(); self.syntax(); self.skips(); self.media(); self.links(); self.pin(); self.speed(); self.storyboards_pin(); self.tripwire(); self.free_key(); self.prose(); self.previews(); self.reality(); self.counted(); self.groups(); self.obs_pin(); self.imported(); self.two_ways(); self.limits(); self.use_page(); self.versions()
        for a in self.advisories: print(f'advisory: {a}')
        for f in self.failures: print(f'FAIL: {f}')
        print(f'gate: {"PASSED" if not self.failures else "FAILED"} ({len(self.failures)} failure(s), {len(self.advisories)} advisory)')
        return 0 if not self.failures else 1


if __name__ == '__main__':
    if sys.argv[1:2] == ['--tripwire']:
        gate, folder = Gate(), Path(sys.argv[2])
        gate.tripwire(folder, [f for f in folder.rglob('*') if f.is_file()])
        sys.exit('\n'.join(gate.failures) or 0)
    if sys.argv[1:2] == ['--history']:
        gate = Gate(); gate.history(sys.argv[2], Path(sys.argv[3]) if sys.argv[3:] else ROOT)
        sys.exit('\n'.join(gate.failures) or 0)
    sys.exit(Gate().run())

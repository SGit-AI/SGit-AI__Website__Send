"""versions.py: one version of the code for each page, never a mix of two (Issues__Send, the bug of v0.2.13 found by cl-1.send.crm).

GitHub Pages lets a browser keep a file for ten minutes, and our addresses had no version: somebody who had Send open before a release got
the new keystore.js beside the old api.js, an import failed, and the page was dead in silence. So:

- The code of this build (every .js, .mjs and .css under assets/) is copied to r/<id>/assets/, <id> being 10 hex of the hash of all of it.
  Inside the copies, and in every page, an address /assets/<...>.js|.mjs|.css becomes /r/<id>/assets/<...>: script src, modulepreload,
  stylesheets, import(), and the CSS that a module adds. Relative imports stay inside the folder by themselves. Pictures, fonts and data
  stay at /assets/, where links from outside find them.
- The folder of the release before stays (tools/release.json, "keep"), copied from the www/ that is committed, so that a page that is still
  open, or kept by the browser, finds its own files. Before a release: python3 tools/versions.py --keep-live.
- The code at /assets/ is frozen at what was live when this began (v0.2.13): the pages from before still find their own files. It too is
  taken from the committed www/, so that build.py --check writes the same.
"""
import hashlib
import json
import re
import shutil
import tempfile
from pathlib import Path

import files

CODE = ('.js', '.mjs', '.css')
REF = re.compile(r'''(?<=["'`(=\s])/assets/([A-Za-z0-9_./-]+?\.(?:m?js|css))(?=["'`)\s?>])''')
RELEASE = Path(__file__).resolve().parent / 'release.json'
MOST = 5                                                       # builds that stay after they were live, of about 10 MB each


def code_files(assets):
    return sorted(p for p in assets.rglob('*') if p.is_file() and p.suffix in CODE)


def build_id(assets):
    h = hashlib.sha256()
    for p in code_files(assets):
        h.update(p.relative_to(assets).as_posix().encode() + b'\0' + p.read_bytes() + b'\0')
    return h.hexdigest()[:10]


INLINE = re.compile(r'(<script(?![^>]*\bsrc=)[^>]*>.*?</script>)', re.S)
PLAIN = re.compile(r'/r/[0-9a-f]{10}/assets/')
HASH = re.compile(r'\b[0-9a-f]{64}\b')


QUOTED = re.compile(r'''\'(?:\\.|[^\'\\\n])*\'|"(?:\\.|[^"\\\n])*"''')

TAIL = re.compile(r'\s*/\*(?:(?!\*/).)*\*/\s*$')          # a comment that ends a line of CSS


TEXTS = re.compile(r"""'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|\$\{[^`{}]*\}|\$(?!\{)|[^`\\\n$])*`""")          # the texts of a line of code, each whole; a template in a template is none, and leaves its quote behind


def without_tail(line):
    """A line of code without the // comment that ends it. Only where it is certain: a space before and after the two strokes, and no quote before them that is still open when every whole text is taken
    away. In a doubt, as with a quote inside a pattern, the line stays as it is: a comment more is no fault. tests/test_lean.mjs reads every file again in another way."""
    for m in re.finditer(r'\s+// ', line):
        before = TEXTS.sub('""', line[:m.start()])
        if before.strip() and not re.search(r"""'|`|(?<!")"(?!")|/\*(?!.*\*/)|\[[^\]]*$""", before): return line[:m.start()]
    return line


def lean(text, rel, css=False):
    """The copy without its comments: the block at the top and every line that is only a comment (also a block of such lines), and the
    comment at the end of a line where that is certain (without_tail), and nothing else inside a line. A line inside a template literal stays as it is. One line says where the readable file is (Issues__Send, v0.2.15)."""
    out, block, tick, held = [], False, False, []
    for line in text.split('\n'):
        bare = line.strip()
        if block:
            held.append(line)
            if '*/' in bare:
                block, rest = False, bare.split('*/', 1)[1].strip()
                if HASH.search(''.join(held)): out.extend(held)          # a comment that names the SHA-256 of a copy stays: a test or a reader checks it
                elif rest: out.append(rest)
            continue
        if not tick and HASH.search(line) and (bare.startswith('/*') or bare.startswith('//')): out.append(line); continue
        if not tick and (bare.startswith('/*') or (not css and bare.startswith('//'))):
            if bare.startswith('/*') and '*/' not in bare: block, held = True, [line]
            elif bare.startswith('/*') and bare.split('*/', 1)[1].strip(): out.append(line)          # code after the comment: kept as it is
            continue
        if css and not HASH.search(line) and (tail := TAIL.search(line)) and all(line[:tail.start()].count(q) % 2 == 0 for q in '"\''): line = line[:tail.start()]
        if not css and not tick and not HASH.search(line): line = without_tail(line)
        out.append(line)
        if not css and (QUOTED.sub('', line.replace('\\`', '')).count('`') % 2): tick = not tick
    head = f'/* {rel}, with its comments: website/assets/{rel} of github.com/SGit-AI/SGit-AI__Website__Send */'
    return head + '\n' + '\n'.join(out)


def preview_urls(out, cfg, language=None):
    """A new address when the picture changes, even on a build with the same code."""
    urls = {}
    def versioned(image):
        data = (out / image.lstrip('/')).read_bytes()
        return cfg['host'] + image + '?v=' + hashlib.sha256(data).hexdigest()[:16]
    for pic in [cfg['preview'], *cfg.get('previews', [])]:
        image = pic['image']
        if language is None:
            urls[cfg['host'] + image] = versioned(image)
        elif language in pic.get('local', {}):
            # Translated pages start from the already versioned English HTML.
            urls[versioned(image)] = versioned(pic['local'][language])
    return urls


PREVIEW = re.compile(r'(<meta (?:property="og:image"|name="twitter:image") content=")([^"]+)(">)')


def rewrite(text, rid, previews=None):
    """Version code and optional preview links, leaving inline scripts as they are."""
    def links(part):
        if previews:
            part = PREVIEW.sub(lambda m: m[1] + previews.get(m[2], m[2]) + m[3], part)
        return REF.sub(lambda m: f'/r/{rid}/assets/{m[1]}', part)
    return ''.join(part if i % 2 else links(part) for i, part in enumerate(INLINE.split(text)))


def plain(text):
    """A page as the checks that look for an address read it: /r/<id>/assets/ as /assets/."""
    return PLAIN.sub('/assets/', text)


def kept():
    return json.loads(RELEASE.read_text(encoding='utf-8')) if RELEASE.exists() else {'keep': []}


def save_old(www):
    """Before www/ is written again: the folders to keep and the frozen code, from the committed www/, into a temporary folder."""
    tmp = Path(tempfile.mkdtemp())
    if not www.exists(): return tmp
    for rid in kept().get('keep', []):
        if not (www / 'r' / rid).exists(): raise SystemExit(f'tools/release.json keeps r/{rid}, and www/r/{rid} is not there: run python3 tools/versions.py --keep-live, or take it out of git, before building (a page that is still open would lose its code)')
        shutil.copytree(www / 'r' / rid, tmp / 'r' / rid)
    if (www / 'assets').exists():
        for p in code_files(www / 'assets'):
            (tmp / 'frozen' / p.relative_to(www / 'assets')).parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, tmp / 'frozen' / p.relative_to(www / 'assets'))
    return tmp


def place(out, old, listed=None):
    """After out/assets is written: this build's folder, the kept ones, and the frozen code back at /assets/. Gives the id.
    listed: a list that gets, for each file of this build's folder, its path, size and SHA-256 (tools/files.py), from the bytes as they are written."""
    rid = build_id(out / 'assets')
    named = ' '.join(f.read_text(encoding='utf-8', errors='ignore') for f in (out / 'assets').rglob('*') if f.is_file() and f.suffix in CODE + ('.md', '.json', '.txt'))
    for p in code_files(out / 'assets'):
        to = out / 'r' / rid / 'assets' / p.relative_to(out / 'assets'); to.parent.mkdir(parents=True, exist_ok=True)
        rel, text = p.relative_to(out / 'assets').as_posix(), p.read_text(encoding='utf-8')
        verbatim = 'vendor' in p.parts or hashlib.sha256(p.read_bytes()).hexdigest() in named          # a copy of somebody's file, checked by its hash: byte for byte
        data = (text if verbatim else rewrite(lean(text, rel, p.suffix == '.css'), rid)).encode('utf-8'); to.write_bytes(data)
        if listed is not None: listed.append(files.entry('/' + to.relative_to(out).as_posix(), data))
    for rid_old in kept().get('keep', []):
        if rid_old != rid and (old / 'r' / rid_old).exists(): shutil.copytree(old / 'r' / rid_old, out / 'r' / rid_old)
    if (old / 'frozen').exists():
        frozen = {p.relative_to(old / 'frozen') for p in code_files(old / 'frozen')}
        for rel in frozen:
            to = out / 'assets' / rel; to.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(old / 'frozen' / rel, to)
        for p in code_files(out / 'assets'):          # code that came after the freeze lives only under r/<id>/: no page asks for it at /assets/, and an old copy there would be served for ever (security round 172)
            if p.relative_to(out / 'assets') not in frozen: p.unlink()
        for d in sorted((d for d in (out / 'assets').rglob('*') if d.is_dir()), key=lambda d: -len(d.parts)):
            if not any(d.iterdir()): d.rmdir()
    shutil.rmtree(old, ignore_errors=True)
    return rid


def keep_live(ref='origin/dev'):
    """Before a release: the build that is live (the www/ of dev) is kept, with its folder taken out of git, and the ones that were live before it, MOST in all: on 30 December
    2026 there were eleven releases in one day, and a tab that is open since the morning still asks for its own files."""
    import subprocess, io, tarfile
    root = RELEASE.parent.parent
    page = subprocess.run(['git', 'show', f'{ref}:www/send/index.html'], cwd=root, check=True, capture_output=True, text=True).stdout
    m = re.search(r'/r/([0-9a-f]{10})/assets/', page)
    if not m: RELEASE.write_text(json.dumps({'keep': []}) + '\n', encoding='utf-8'); return None          # live is from before this, and /assets/ holds its code
    rid = m[1]; tar = subprocess.run(['git', 'archive', ref, f'www/r/{rid}'], cwd=root, check=True, capture_output=True).stdout
    with tarfile.open(fileobj=io.BytesIO(tar)) as t: t.extractall(root, filter='data')
    RELEASE.write_text(json.dumps({'keep': [rid, *(k for k in kept().get('keep', []) if k != rid and (root / 'www/r' / k).exists())][:MOST]}) + '\n', encoding='utf-8')
    return rid


def live_is_kept(ref='origin/dev'):
    """Is the build that is live kept in this one? None, or what is wrong. From v0.2.63 to v0.2.73 nobody kept it, and every tab that was open at a release lost its code."""
    import subprocess
    root = RELEASE.parent.parent; live = re.search(r'/r/([0-9a-f]{10})/assets/', subprocess.run(['git', 'show', f'{ref}:www/send/index.html'], cwd=root, check=True, capture_output=True, text=True).stdout)
    if live and not (root / 'www/r' / live[1]).exists(): return f'the live build r/{live[1]} is not kept: python3 tools/versions.py --keep-live, then build. Without it a page that is open now loses its code'


if __name__ == '__main__':
    import sys
    if sys.argv[1:2] == ['--keep-live']: print('kept:', keep_live(*sys.argv[2:3]) or 'nothing, live is from before /r/'); sys.exit(0)
    if sys.argv[1:2] == ['--live-is-kept']: sys.exit(live_is_kept(*sys.argv[2:3]))
    sys.exit('python3 tools/versions.py --keep-live [ref]: before a release, keep the folder of the build that is live')

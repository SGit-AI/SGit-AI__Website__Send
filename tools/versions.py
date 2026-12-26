"""versions.py: one version of the code for each page, never a mix of two (Issues__Send, the bug of v0.2.13 found by cl-1.send.crm).

GitHub Pages lets a browser keep a file for ten minutes, and our addresses had no version: somebody who had Send open before a release got
the new keystore.js beside the old api.js, an import failed, and the page was dead in silence. So:

- The code of this build (every .js, .mjs and .css under assets/) is copied to r/<id>/assets/, <id> being 10 hex of the hash of all of it.
  Inside the copies, and in every page, an address /assets/<...>.js|.mjs|.css becomes /r/<id>/assets/<...>: script src, modulepreload,
  stylesheets, import(), and the CSS that a module adds. Relative imports stay inside the folder by themselves. Pictures, fonts and data
  stay at /assets/, where links from outside find them.
- The folder of the release before stays (tools/release.json, "keep"), copied from the www/ that is committed, so that a page that is still
  open, or kept by the browser, finds its own files. release.py puts the id of what goes live there.
- The code at /assets/ is frozen at what was live when this began (v0.2.13): the pages from before still find their own files. It too is
  taken from the committed www/, so that build.py --check writes the same.
"""
import hashlib
import json
import re
import shutil
import tempfile
from pathlib import Path

CODE = ('.js', '.mjs', '.css')
REF = re.compile(r'''(?<=["'`(=\s])/assets/([A-Za-z0-9_./-]+?\.(?:m?js|css))(?=["'`)\s?>])''')
RELEASE = Path(__file__).resolve().parent / 'release.json'


def code_files(assets):
    return sorted(p for p in assets.rglob('*') if p.is_file() and p.suffix in CODE)


def build_id(assets):
    h = hashlib.sha256()
    for p in code_files(assets):
        h.update(p.relative_to(assets).as_posix().encode() + b'\0' + p.read_bytes() + b'\0')
    return h.hexdigest()[:10]


INLINE = re.compile(r'(<script(?![^>]*\bsrc=)[^>]*>.*?</script>)', re.S)
PLAIN = re.compile(r'/r/[0-9a-f]{10}/assets/')


def rewrite(text, rid):
    """Every address of code, outside the scripts that stand in a page (those are the page itself, and the policy has their hash)."""
    return ''.join(part if i % 2 else REF.sub(lambda m: f'/r/{rid}/assets/{m[1]}', part) for i, part in enumerate(INLINE.split(text)))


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
        if (www / 'r' / rid).exists(): shutil.copytree(www / 'r' / rid, tmp / 'r' / rid)
    if (www / 'assets').exists():
        for p in code_files(www / 'assets'):
            (tmp / 'frozen' / p.relative_to(www / 'assets')).parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, tmp / 'frozen' / p.relative_to(www / 'assets'))
    return tmp


def place(out, old):
    """After out/assets is written: this build's folder, the kept ones, and the frozen code back at /assets/. Gives the id."""
    rid = build_id(out / 'assets')
    for p in code_files(out / 'assets'):
        to = out / 'r' / rid / 'assets' / p.relative_to(out / 'assets'); to.parent.mkdir(parents=True, exist_ok=True)
        to.write_text(rewrite(p.read_text(encoding='utf-8'), rid), encoding='utf-8')
    for rid_old in kept().get('keep', []):
        if rid_old != rid and (old / 'r' / rid_old).exists(): shutil.copytree(old / 'r' / rid_old, out / 'r' / rid_old)
    if (old / 'frozen').exists():
        for p in code_files(old / 'frozen'):
            to = out / 'assets' / p.relative_to(old / 'frozen'); to.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, to)
    shutil.rmtree(old, ignore_errors=True)
    return rid

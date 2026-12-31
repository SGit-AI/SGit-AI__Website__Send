#!/usr/bin/env python3
"""open_tabs.py: a page that somebody has open keeps all of its code after a release, and nobody has to think of it (Issues__Send #528; on 31 December 2026 the code of five of the last six builds was gone).

A page loads its code from /r/<id>/assets/, one folder for each build, and some of it only at a press. So the folder has to stay for as long as a tab can be open.

  python3 tools/open_tabs.py --add [--live https://send.sgit.ai]     in the job that publishes, before the upload: puts the folders of the builds that were live in the last DAY into www/r/, at least LEAST and at most
                                                                      MOST of them, from the tags of their versions. They are what was tested and live then: nothing is made here, and no file that is there is changed.
                                                                      Then it asks the live site which build it shows now. When that one is not in www/, it stops, and nothing is published.
                                                                      --anyway: it says so and goes on, to repair a site that is broken, or to go back by force
  python3 tools/open_tabs.py --look https://send.sgit.ai             after it, with the same www/: is every file of every build in www/r/ at the live site? --say: only says it, for a rehearsal

The next build in the repository may keep folders too (tools/versions.py --keep-live). They have to be those of the tag, file for file.
A build that has to go at once, for a weakness in it: write its id into the list in tools/dropped.json. Then the tabs that are open lose it, and that is meant, also when
it is the one that is live. It takes effect at the next deploy, and not before: a weakness needs both, at once.
A tag counts only when its commit is in the history of what is published, so that every folder came through dev (security, 31 December 2026).
--history origin/dev: for a rehearsal on a branch that is joined for the next version. Such a branch does not have the commits of the releases, which are made on dev.
"""
import concurrent.futures
import io
import json
import re
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT, DAY, LEAST, MOST = Path(__file__).resolve().parent.parent, 86400, 5, 14
BUILD, ID, TAG = re.compile(r'/r/([0-9a-f]{10})/assets/'), re.compile(r'[0-9a-f]{10}'), re.compile(r'v(\d+)\.(\d+)\.(\d+)')
ASK = {'User-Agent': 'open-tabs-check', 'Cache-Control': 'no-cache'}


def git(*a, root=ROOT, text=True):
    return subprocess.run(['git', *a], cwd=root, check=True, capture_output=True, text=text).stdout


def wanted(tags, now):
    """Which versions: [(version, when its tag was made)] of all before this one. A build was live until the next one came, and the newest of them until now."""
    out, until = [], now
    for version, at in sorted(tags, key=lambda t: t[1], reverse=True):
        if len(out) < MOST and (len(out) < LEAST or until > now - DAY): out.append(version)
        until = at
    return out


def add(root=ROOT, now=None, live=None, anyway=False, history='HEAD'):
    """Gives [(version, build, 'added' | 'there')]. SystemExit when something is not as it was."""
    here = json.loads((root / 'tools/version.json').read_text(encoding='utf-8'))['version']
    tags = [(n, int(t)) for n, t in (l.split() for l in git('for-each-ref', 'refs/tags', '--format=%(refname:strip=2) %(creatordate:unix)', root=root).splitlines()) if TAG.fullmatch(n) and n != here]
    drop = json.loads((root / 'tools/dropped.json').read_text(encoding='utf-8')) if (root / 'tools/dropped.json').exists() else []
    own = BUILD.search((root / 'www/send/index.html').read_text(encoding='utf-8'))[1]; out, seen = [], {*drop, own}          # its own build is there: also when it is an older one again
    if own in drop: raise SystemExit(f'r/{own} is the build of this release itself, and tools/dropped.json says that it has to go')
    for build in drop: shutil.rmtree(root / 'www/r' / build, ignore_errors=True) if ID.fullmatch(build) else None
    for version in wanted(tags, now or time.time()):
        if subprocess.run(['git', 'merge-base', '--is-ancestor', f'refs/tags/{version}^{{commit}}', history], cwd=root, capture_output=True).returncode: print(f'::warning::the tag {version} is on a commit that is not in the history of {history}, so its build does not go along'); continue
        try: found = BUILD.search(git('show', f'refs/tags/{version}:www/send/index.html', root=root))
        except subprocess.CalledProcessError: found = None
        if not found or found[1] in seen: continue
        build = found[1]; seen.add(build); at, theirs = root / 'www/r' / build, git('rev-parse', f'refs/tags/{version}:www/r/{build}', root=root).strip()
        ours = subprocess.run(['git', 'rev-parse', '--verify', '--quiet', f'HEAD:www/r/{build}'], cwd=root, capture_output=True, text=True).stdout.strip()
        if ours:
            if ours != theirs: raise SystemExit(f'www/r/{build} is not what was live as {version}: a page that is open would get other code')
            out.append((version, build, 'there')); continue
        with tarfile.open(fileobj=io.BytesIO(git('archive', theirs, root=root, text=False))) as t: shutil.rmtree(at, ignore_errors=True); at.mkdir(parents=True); t.extractall(at, filter='data')
        out.append((version, build, 'added'))
    if live:
        shown = now_live(live)
        if shown is None: print(f'::warning::{live} did not say which build it shows. The builds of the last tags are in')
        elif shown in drop: print(f'the live build r/{shown} is dropped on purpose')
        elif not (root / 'www/r' / shown).is_dir():
            what = f'the live site shows the build r/{shown}, and it is not in this release: every tab that is open loses its code'
            if not anyway: raise SystemExit(f'{what}. To publish all the same: start deploy-pages by hand with "without_live"')
            print(f'::warning::{what}. It is published all the same, as asked')
        else: print(f'the live build r/{shown} is in')
    return out


def get(url, how='GET'):
    """(status, body), and 0 for no answer."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=ASK, method=how), timeout=30) as r: return r.status, r.read()
    except urllib.error.HTTPError as e: return e.code, b''
    except OSError: return 0, b''


def now_live(site):
    for wait in (0, 3, 9):
        time.sleep(wait); status, body = get(f'{site}/send/?via=synthetic-checks&open-tabs={int(time.time())}'); found = status == 200 and BUILD.search(body.decode('utf-8', 'replace'))
        if found: return found[1]
    return None


def look(site, root=ROOT, waits=(0, 5, 15, 30)):
    """The files of the builds in www/r/ that are not at the live site: [(address, status)], and how many were asked for. What is not there is asked for again after a while: a new file needs a moment until it is everywhere."""
    files = [f.relative_to(root / 'www').as_posix() for b in sorted((root / 'www/r').iterdir()) if ID.fullmatch(b.name) for f in sorted(b.rglob('*')) if f.is_file()]; gone = [(f, None) for f in files]
    for wait in waits:
        time.sleep(wait if gone else 0); stamp = int(time.time())          # so that no old answer on the way counts
        with concurrent.futures.ThreadPoolExecutor(24) as pool: gone = [(f, s) for (f, _), s in zip(gone, pool.map(lambda x: get(f'{site}/{x[0]}?via=synthetic-checks&open-tabs={stamp}', 'HEAD')[0], gone)) if s != 200]
    return gone, len(files)


if __name__ == '__main__':
    args = sys.argv[1:]; i = args.index('--history') if '--history' in args[:-1] else None; history = args[i + 1] if i is not None else 'HEAD'; args = args if i is None else args[:i] + args[i + 2:]
    anyway, say = '--anyway' in args, '--say' in args; args = [a for a in args if a not in ('--anyway', '--say')]
    if args[:1] == ['--add'] and args[1:2] in ([], ['--live']) and len(args) in (1, 3):
        done = add(live=args[2] if len(args) > 2 else None, anyway=anyway, history=history); print('\n'.join(f'{v}: r/{b}, {what}' for v, b, what in done) or 'no version before this one')
    elif args[:1] == ['--look'] and len(args) == 2:
        gone, asked = look(args[1], waits=(0,)) if say else look(args[1])
        for f, s in gone[:20]: print(f'::{"notice" if say else "error"}::{args[1]}/{f} says {s or "nothing"}: a page that is open cannot load it')
        if say: print(f'{len(gone)} of {asked} files are not there now'); sys.exit(0)
        if gone or not asked: sys.exit(f'{len(gone)} of {asked} files of the builds before are not there')
        print(f'all {asked} files of {len(list((ROOT / "www/r").iterdir()))} builds are at {args[1]}')
    else: sys.exit(__doc__)

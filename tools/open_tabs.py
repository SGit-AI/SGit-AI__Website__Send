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
import email.utils
import io
import json
import random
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
RATE, LONGEST, SURE = 40, 600, 6          # how many files in a second --look asks for at first, and for how many seconds at most in all. SURE: so many files of each build are asked for past every cache from the first, because a cache can still have a file that is gone (cl-1.security.semgrep)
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
    """(status, body, how many seconds it asks us to wait), and 0 for no answer."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=ASK, method=how), timeout=30) as r: return r.status, r.read(), 0
    except urllib.error.HTTPError as e: return e.code, b'', wait_for(e.headers.get('Retry-After'))
    except OSError: return 0, b'', 0


def wait_for(said, now=None):
    """The seconds of a Retry-After, which is a number or a date. 0 when it says nothing that we understand."""
    try: return max(0, int(said))
    except (TypeError, ValueError): pass
    try: return max(0, int(email.utils.parsedate_to_datetime(said).timestamp() - (now or time.time())))
    except (TypeError, ValueError): return 0


def now_live(site):
    asked_to = 0
    for wait in (0, 3, 9):
        time.sleep(max(wait, min(60, asked_to))); status, body, asked_to = get(f'{site}/send/?via=synthetic-checks&open-tabs={int(time.time())}'); found = status == 200 and BUILD.search(body.decode('utf-8', 'replace'))
        if found: return found[1]
    return None


def look(site, root=ROOT, waits=(0, 5, 15, 30), rate=RATE, most=LONGEST):
    """The files of the builds in www/r/ that are not at the live site: ([(address, status)], how many were asked for, [the addresses that nobody knows of]).
    What is not there is asked for again after a while: a new file needs a moment until it is everywhere. 429 is no answer about a file: GitHub Pages says that we ask too much (run 52991270898, 31 December 2026: 1,263 files
    were called missing). Then everything waits, as long as it asks for, and goes on at half the pace. When that never ends, those files are the third list, and nobody may call them there or missing."""
    files = [f.relative_to(root / 'www').as_posix() for b in sorted((root / 'www/r').iterdir()) if ID.fullmatch(b.name) for f in sorted(b.rglob('*')) if f.is_file()]
    began, gone, todo = time.monotonic(), [], list(files); unknown = []; of = {}
    for f in files: of.setdefault(f.split('/')[1], []).append(f)
    sure = {f for all_ in of.values() for f in random.sample(all_, min(SURE, len(all_)))}
    for i, wait in enumerate(waits):
        time.sleep(wait if todo else 0); gone = []
        while todo:
            if time.monotonic() - began > most: unknown = todo; break
            now, todo = todo[:rate], todo[rate:]; second = time.monotonic(); past = f'&open-tabs={int(time.time())}'          # a first look may be answered on the way, as for a visitor. What is not there is asked for past every cache
            with concurrent.futures.ThreadPoolExecutor(min(24, rate)) as pool: said = list(pool.map(lambda f: get(f'{site}/{f}?via=synthetic-checks{past if i or f in sure else ""}', 'HEAD'), now))
            gone += [(f, s) for f, (s, _, _) in zip(now, said) if s not in (200, 429)]; slower = [f for f, (s, _, _) in zip(now, said) if s == 429]
            if slower:
                rest = min(120, max(20, *(w for s, _, w in said if s == 429))); rate = max(2, rate // 2); todo = slower + todo
                print(f'the site says that we ask too much (429): {rest} seconds of rest, then {rate} files in a second. {len(todo)} are left', flush=True); time.sleep(rest)
            else: time.sleep(max(0, 1 - (time.monotonic() - second)))
        todo = [f for f, _ in gone]
        if unknown or not todo: break
    return gone, len(files), unknown


if __name__ == '__main__':
    args = sys.argv[1:]; i = args.index('--history') if '--history' in args[:-1] else None; history = args[i + 1] if i is not None else 'HEAD'; args = args if i is None else args[:i] + args[i + 2:]
    anyway, say = '--anyway' in args, '--say' in args; args = [a for a in args if a not in ('--anyway', '--say')]
    if args[:1] == ['--add'] and args[1:2] in ([], ['--live']) and len(args) in (1, 3):
        done = add(live=args[2] if len(args) > 2 else None, anyway=anyway, history=history); print('\n'.join(f'{v}: r/{b}, {what}' for v, b, what in done) or 'no version before this one')
    elif args[:1] == ['--look'] and len(args) == 2:
        gone, asked, unknown = look(args[1], waits=(0,)) if say else look(args[1])
        for f, s in gone[:20]: print(f'::{"notice" if say else "error"}::{args[1]}/{f} says {s or "nothing"}: a page that is open cannot load it')
        if len(gone) > 20: print(f'and {len(gone) - 20} more')
        if unknown: print(f'::{"notice" if say else "error"}::{len(unknown)} of {asked} files: {args[1]} did not let us ask (429) for {LONGEST // 60} minutes, so nobody knows if they are there. Look again later: python3 tools/open_tabs.py --add, then --look {args[1]}')
        if say: print(f'{len(gone)} of {asked} files are not there now'); sys.exit(0)
        if gone or unknown or not asked: sys.exit(f'{len(gone)} of {asked} files of the builds before are not there, and of {len(unknown)} nobody knows')
        print(f'all {asked} files of {len(list((ROOT / "www/r").iterdir()))} builds are at {args[1]}')
    else: sys.exit(__doc__)

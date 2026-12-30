#!/usr/bin/env python3
"""build.py: write www/ from website/ (python3 tools/build.py), or prove it is already what the build writes
(python3 tools/build.py --check), which is what CI does so the committed site and its sources cannot drift."""
import filecmp
import shutil
import sys
import tempfile

from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sitekit import Site, ROOT, WWW   # noqa: E402
import frame                          # noqa: E402  the bar and the foot for the other sites of Send (#941)


def differences(a, b):
    out = []
    def walk(d):
        for name in d.left_only:  out.append(f'only in {a.name}: {Path(d.left) / name}')
        for name in d.right_only: out.append(f'only in {b.name}: {Path(d.right) / name}')
        for name in d.diff_files: out.append(f'differs: {Path(d.left).relative_to(a) / name}')
        for sub in d.subdirs.values(): walk(sub)
    walk(filecmp.dircmp(a, b))
    return out


def alone():
    """One build at a time in this checkout: the next one waits, because it reads the frozen code and the kept release from the www/ of the one before."""
    try: import fcntl
    except ImportError: return None          # Windows: nobody waits there
    held = open(__file__); fcntl.flock(held, fcntl.LOCK_EX); return held          # let go when the program ends


def in_place(new):
    """Puts the whole new www/ where the old one was. Until then the old one stands there, whole: whoever tests or serves it meanwhile never sees
    half of one, and a build that fails leaves it as it was (Issues__Send #535). Both are on one disk, so each is only a change of name."""
    if WWW.exists(): WWW.rename(new.parent / 'old')
    new.rename(WWW)


if __name__ == '__main__':
    held = alone()
    if '--check' in sys.argv:
        tmp = Path(tempfile.mkdtemp())
        Site().build(tmp / 'www'); frame.write(tmp / 'www')
        if not WWW.exists():
            sys.exit('www/ does not exist: run python3 tools/build.py')
        diffs = differences(WWW, tmp / 'www')
        shutil.rmtree(tmp)
        if diffs:
            print('\n'.join(diffs)); sys.exit('www/ is not what tools/build.py writes: run python3 tools/build.py and commit')
        print('www/ is what the build writes')
    else:
        work = Path(tempfile.mkdtemp(prefix='.www-', dir=ROOT))          # beside www/, on the same disk
        try:
            pages = Site().build(work / 'www'); frame.write(work / 'www'); in_place(work / 'www')
        finally: shutil.rmtree(work, ignore_errors=True)
        print(f'built {len(pages)} pages into www/')

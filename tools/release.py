#!/usr/bin/env python3
"""release.py: may this commit be a release? (Issues__Send #59)

A release is dev merged into main with a pull request. The middle number goes up and the last one is 0: v0.1.81 -> v0.2.0. Its notes stand in releases/<version>.md.

  python3 tools/release.py <commit of main before it>      says the version, or stops with the reason
  python3 tools/release.py --self-test"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def reason(new, old, notes):
    """Why this is not a release, or None. new and old: v1.2.3. notes: the text of its notes, or None."""
    a, b = (re.fullmatch(r'v(\d+)\.(\d+)\.(\d+)', v or '') for v in (new, old))
    if not a or not b: return f'{new} or {old} is not a version'
    a, b = [int(x) for x in a.groups()], [int(x) for x in b.groups()]
    if a[2]: return f'{new} is not a release: the last number of a release is 0'
    if a[:2] <= b[:2]: return f'{new} is not above {old} on main: the middle number has to go up'
    if not notes or not notes.strip(): return f'releases/{new}.md is missing: what is in the release'
    return None


def version_at(commit):
    """The version of a commit. v0.0.0 when the commit is there and has no version file, as the first commit of main."""
    subprocess.run(['git', 'cat-file', '-e', commit + '^{commit}'], cwd=ROOT, check=True)
    r = subprocess.run(['git', 'show', commit + ':tools/version.json'], cwd=ROOT, capture_output=True, text=True)
    return json.loads(r.stdout)['version'] if r.returncode == 0 else 'v0.0.0'


def self_test():
    ok = [('v0.2.0', 'v0.0.0', 'x'), ('v0.2.0', 'v0.1.81', 'x'), ('v0.3.0', 'v0.2.0', 'x'), ('v1.0.0', 'v0.9.0', 'x'), ('v0.10.0', 'v0.9.0', 'x')]
    no = [('v0.1.81', 'v0.0.0', 'x'), ('v0.2.0', 'v0.2.0', 'x'), ('v0.2.0', 'v0.3.0', 'x'), ('v0.2.1', 'v0.1.0', 'x'), ('v0.2.0', 'v0.1.0', None), ('v0.2.0', 'v0.1.0', ' \n'), ('0.2.0', 'v0.1.0', 'x'), (None, 'v0.1.0', 'x')]
    for x in ok: assert reason(*x) is None, x
    for x in no: assert reason(*x), x
    print(f'release.py: {len(ok) + len(no)} cases')


if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    if sys.argv[1] == '--self-test': self_test(); sys.exit()
    version = json.loads((ROOT / 'tools/version.json').read_text(encoding='utf-8'))['version']; notes = ROOT / 'releases' / f'{version}.md'
    why = reason(version, version_at(sys.argv[1]), notes.read_text(encoding='utf-8') if notes.is_file() else None)
    if why: sys.exit(f'::error::{why}')
    print(version)

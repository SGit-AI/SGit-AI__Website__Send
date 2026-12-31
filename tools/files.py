#!/usr/bin/env python3
"""files.py: the list of the files of each build, with their sizes and SHA-256 (Issues__Send #528, point 4).

Each build has an address of its own, /r/<id>/ (tools/versions.py). Beside its code the build writes /r/<id>/files.json: for every file
of that folder its path, its size in bytes and its SHA-256, sorted by path, with the version and the date. And /files.json names the
build that is current, with the SHA-256 of its list, so that /check/ knows what to fetch and somebody can compare the list with the
release notes. The build hashes each file once, from the bytes that it writes (versions.place); nothing reads them back for it.

  python3 tools/files.py --check [www]    every list in www/ matches its files byte for byte, and /files.json names a list that is there.
                                          The gate runs this (tools/check.py)

A kept folder of the release before carries the list that its own build wrote, if it had one: it is checked the same way."""
import hashlib
import json
import sys
from pathlib import Path

NAME = 'files.json'


def entry(path, data):
    """One line of the list: the address of a file, from the root of the site, its size and its SHA-256."""
    return {'path': path, 'size': len(data), 'sha256': hashlib.sha256(data).hexdigest()}


def text(version, rid, entries):
    """The list as it is published: one file on each line, so that a person can read it and a change shows as one line."""
    head = json.dumps({'version': version['version'], 'date': version['date'], 'build': rid}, separators=(', ', ': '))[:-1]
    lines = ',\n'.join(json.dumps(e, separators=(', ', ': ')) for e in sorted(entries, key=lambda e: e['path']))
    return f'{head}, "files": [\n{lines}\n]}}\n'


def write(out, version, rid, entries):
    """/r/<id>/files.json and /files.json. entries: what versions.place hashed while it wrote the files."""
    listed = text(version, rid, entries).encode('utf-8')
    (out / 'r' / rid / NAME).write_bytes(listed)
    current = {'version': version['version'], 'build': rid, 'list': f'/r/{rid}/{NAME}', 'sha256': hashlib.sha256(listed).hexdigest()}
    (out / NAME).write_text(json.dumps(current, separators=(', ', ': ')) + '\n', encoding='utf-8')
    return current


def problems(www):
    """What does not match, as sentences. Every file under a folder with a list is read once."""
    www, out = Path(www), []
    try: current = json.loads((www / NAME).read_text(encoding='utf-8'))
    except (OSError, ValueError) as e: return [f'/{NAME}: missing or not JSON ({e.__class__.__name__})']
    rid = str(current.get('build', ''))
    if current.get('list') != f'/r/{rid}/{NAME}': out.append(f'/{NAME}: its list is not /r/{rid}/{NAME}')
    listed_file = www / 'r' / rid / NAME
    if not listed_file.is_file(): return out + [f'/{NAME}: names the build {rid}, and /r/{rid}/{NAME} is not there']
    if hashlib.sha256(listed_file.read_bytes()).hexdigest() != current.get('sha256'): out.append(f'/{NAME}: the SHA-256 of /r/{rid}/{NAME} is not the one it names')
    for folder in sorted(d for d in (www / 'r').iterdir() if d.is_dir()):
        f = folder / NAME
        if not f.is_file():
            if folder.name == rid: out.append(f'/r/{rid}/: no {NAME}')
            continue
        try: listed = json.loads(f.read_text(encoding='utf-8'))
        except ValueError: out.append(f'/r/{folder.name}/{NAME}: not JSON'); continue
        if listed.get('build') != folder.name: out.append(f'/r/{folder.name}/{NAME}: says it is the build {listed.get("build")}')
        if folder.name == rid and listed.get('version') != current.get('version'): out.append(f'/r/{rid}/{NAME}: is for {listed.get("version")}, and /{NAME} says {current.get("version")}')
        want = {e['path']: e for e in listed.get('files', [])}
        paths = [e['path'] for e in listed.get('files', [])]
        if paths != sorted(paths) or len(paths) != len(want): out.append(f'/r/{folder.name}/{NAME}: not sorted, or a file twice')
        have = {'/' + p.relative_to(www).as_posix(): p for p in folder.rglob('*') if p.is_file() and p != f}
        for path in sorted(set(want) - set(have)): out.append(f'{path}: in the list, and not in www/')
        for path in sorted(set(have) - set(want)): out.append(f'{path}: in www/, and not in the list')
        for path in sorted(set(want) & set(have)):
            data = have[path].read_bytes()
            if len(data) != want[path]['size'] or hashlib.sha256(data).hexdigest() != want[path]['sha256']: out.append(f'{path}: not the file of the list (size or SHA-256)')
    return out


if __name__ == '__main__':
    if sys.argv[1:2] != ['--check']: sys.exit(__doc__)
    www = Path(sys.argv[2]) if sys.argv[2:] else Path(__file__).resolve().parents[1] / 'www'
    wrong = problems(www)
    if wrong: print('\n'.join(wrong)); sys.exit(f'{len(wrong)} file(s) do not match their list: run python3 tools/build.py')
    current = json.loads((www / NAME).read_text(encoding='utf-8'))
    print(f'every file of the build {current["build"]} matches its list ({current["version"]}, SHA-256 of the list {current["sha256"][:16]})')

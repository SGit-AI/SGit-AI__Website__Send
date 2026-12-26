#!/usr/bin/env python3
"""take-over.py: a tool of somebody else's, copied at a fixed commit, file for file, with the hash of each file (Issues__Send #416, point 4).

    python3 take-over.py make  <clone> <tool>/tool.json    writes the copy and its SOURCE.json into <tool>/copy/
    python3 take-over.py check <clone> <tool>/tool.json    makes it again in a temporary folder and says whether every byte is the same

This folder (taken/) holds everything it needs, this program and its test (test_taken.mjs) too, so that it can move to another repository as it is.

<clone> is a git clone of the source that holds the commit (any depth that reaches it); files are read from the commit itself with git, never from
the working tree, and nothing is fetched. <tool.json> says what is taken: the repository, the commit, its licence file, the static root, the folder of
versions and the last version (each version folder holds only what changed, so a version is every folder up to it laid over each other, in order, as
the source builds it), the entries, and the files that our own files replace (those are left out, and their imports are not followed).
The files that are taken are the entries and everything they import, by relative or absolute path, and for each script the files beside it with the
same name and an ending from `companions` (a component that loads its own .html and .css by fetch). Nothing from another site is taken: an import of
another site is refused, unless the file that has it is left out."""
import hashlib, json, re, shutil, subprocess, sys, tempfile
from pathlib import Path, PurePosixPath

IMPORT = re.compile(r'''(?:\bimport\s[^'"]*?\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\bexport\s[^'"]*?\bfrom\s*|@import\s+(?:url\()?)['"]([^'"]+)['"]''')
VERSION = re.compile(r'^v(\d+)\.(\d+)\.(\d+)$')


def git(clone, *args): return subprocess.run(['git', '-C', str(clone), *args], check=True, capture_output=True).stdout


def code_only(text):
    """The text without its comments, so that an import named in a comment is not followed. Strings are kept as they are."""
    out, i, n = [], 0, len(text)
    while i < n:
        c = text[i]
        if c in '"\'`':
            j = i + 1
            while j < n and text[j] != c: j += 2 if text[j] == '\\' else 1
            out.append(text[i:j + 1]); i = j + 1
        elif text.startswith('//', i) and (i == 0 or text[i - 1] != ':'): i = text.find('\n', i); i = n if i < 0 else i
        elif text.startswith('/*', i): j = text.find('*/', i + 2); i = n if j < 0 else j + 2
        else: out.append(c); i += 1
    return ''.join(out)


def layered(clone, spec):
    """Every file of the static root as the given version has it: path -> (bytes, where it comes from)."""
    commit, root, base = spec['commit'], spec['static_root'], spec['versions']
    names = git(clone, 'ls-tree', '-r', '--name-only', commit, '--', root).decode().splitlines()
    last = tuple(int(x) for x in VERSION.match(spec['version']).groups())
    files, layers = {}, {}
    for name in names:
        rel = PurePosixPath(name).relative_to(root)
        parts = rel.parts
        if str(rel).startswith(base + '/'):
            v = PurePosixPath(*parts[len(PurePosixPath(base).parts):])
            m = VERSION.match(v.parts[0])
            if not m or tuple(int(x) for x in m.groups()) > last: continue
            layers.setdefault(tuple(int(x) for x in m.groups()), []).append((str(PurePosixPath(*v.parts[1:])), name))
        else: files[str(rel)] = name
    for _, entries in sorted(layers.items()):
        for at, name in entries: files[at] = name          # a later version lays its file over an earlier one
    return files


def make(clone, spec, out):
    commit = spec['commit']
    if git(clone, 'rev-parse', commit + '^{commit}').decode().strip() != commit: sys.exit(f'{commit} is not a full commit in {clone}')
    files, skip, taken, todo = layered(clone, spec), set(spec['left_out']), {}, list(spec['entries'])
    while todo:
        at = todo.pop()
        if at in taken or at in skip: continue
        if at not in files: sys.exit(f'{at} is imported, and the source has no such file')
        data = git(clone, 'show', f'{commit}:{files[at]}'); taken[at] = (data, files[at])
        if at.endswith(('.js', '.mjs')): todo += [c for c in (at.rsplit('.', 1)[0] + e for e in spec.get('companions', [])) if c in files]
        if not at.endswith(('.js', '.mjs', '.css')): continue
        for ref in IMPORT.findall(code_only(data.decode('utf-8'))):
            if re.match(r'^[a-z][a-z0-9+.-]*:|^//', ref, re.I): sys.exit(f'{at} loads {ref} from another site: leave {at} out, or take it over by hand')
            target = ref.lstrip('/') if ref.startswith('/') else str(PurePosixPath(at).parent / ref)
            parts = []
            for p in PurePosixPath(target).parts:
                if p == '..': parts.pop()
                elif p != '.': parts.append(p)
            todo.append('/'.join(parts))
    if out.exists(): shutil.rmtree(out)
    out.mkdir(parents=True)
    entries = {}
    for at, (data, source) in sorted(taken.items()):
        dest = out / 'files' / at; dest.parent.mkdir(parents=True, exist_ok=True); dest.write_bytes(data)
        entries[at] = {'from': source, 'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data)}
    licence = git(clone, 'show', f"{commit}:{spec['licence']}"); (out / 'LICENSE').write_bytes(licence)
    source = {'note': 'Made by tools/take-over.py: a copy at a fixed commit. Do not change these files; our changes are files of our own.',
              'repository': spec['repository'], 'commit': commit, 'version': spec['version'], 'licence': spec['licence'],
              'licence_sha256': hashlib.sha256(licence).hexdigest(), 'entries': spec['entries'], 'companions': spec.get('companions', []), 'left_out': sorted(skip), 'files': entries}
    (out / 'SOURCE.json').write_text(json.dumps(source, indent=1) + '\n', encoding='utf-8')
    return taken


def main():
    if len(sys.argv) != 4 or sys.argv[1] not in ('make', 'check'): sys.exit(__doc__)
    how, clone, spec_path = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
    spec = json.loads(spec_path.read_text(encoding='utf-8')); out = spec_path.parent
    if how == 'make':
        taken = make(clone, spec, out / 'copy'); print(f"{len(taken)} files at {spec['commit'][:12]}, {sum(len(d) for d, _ in taken.values()):,} bytes, into {out / 'copy'}")
        return
    with tempfile.TemporaryDirectory() as tmp:
        make(clone, spec, Path(tmp) / 'copy')
        a, b = Path(tmp) / 'copy', out / 'copy'
        listed = lambda d: sorted(str(p.relative_to(d)) for p in d.rglob('*') if p.is_file())
        if listed(a) != listed(b): sys.exit(f'the files differ: {sorted(set(listed(a)) ^ set(listed(b)))}')
        bad = [p for p in listed(a) if (a / p).read_bytes() != (b / p).read_bytes()]
        if bad: sys.exit(f'these files differ from the source: {bad}')
        print(f'the copy is the same as the source, byte for byte ({len(listed(a))} files)')


if __name__ == '__main__': main()

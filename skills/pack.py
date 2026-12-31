"""pack.py: one zip for each skill, website/static/skills/<name>.zip, the same bytes each time (Issues__Send #824).

  python3 skills/pack.py           writes them, and their SHA-256 into skills/SHA256SUMS
  python3 skills/pack.py --check   fails when a zip, or its SHA-256, is not what the folder says

In the zip is one folder with the name of the skill. Only plain files go in: no link, and nothing that begins with a dot."""
import hashlib, io, sys, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT, SUMS = HERE.parent / 'website' / 'static' / 'skills', HERE / 'SHA256SUMS'

def pack(folder):
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_STORED) as z:
        for f in sorted(folder.rglob('*'), key=lambda f: f.relative_to(HERE).as_posix()):
            name = f.relative_to(HERE).as_posix()
            if '__pycache__' in f.parts or f.is_dir() and not f.is_symlink(): continue
            if f.is_symlink() or not f.is_file() or any(p.startswith('.') for p in name.split('/')): sys.exit(f'{name}: only plain files go into a skill')
            entry = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0)); entry.create_system = 3; entry.external_attr = 0o100644 << 16
            z.writestr(entry, f.read_bytes())
    return out.getvalue()

def main(check):
    skills = sorted(f.parent for f in HERE.glob('*/SKILL.md')); wrong, sums = [], ''
    for folder in skills:
        to, data = OUT / f'{folder.name}.zip', pack(folder)
        sums += f'{hashlib.sha256(data).hexdigest()}  {to.name}\n'
        if not check: OUT.mkdir(parents=True, exist_ok=True); to.write_bytes(data); print(f'{to.name}: {len(data)} bytes')
        elif not to.is_file() or to.read_bytes() != data: wrong.append(to.name)
    if not check: SUMS.write_text(sums)
    elif not SUMS.is_file() or SUMS.read_text() != sums: wrong.append(SUMS.name)
    if check: wrong += [f.name for f in OUT.glob('*') if f.stem not in {s.name for s in skills} or f.suffix != '.zip']
    if wrong: sys.exit(f'{", ".join(wrong)}: not what the folder says. Run python3 skills/pack.py')
    if check: print(f'{len(skills)} skills, and each zip is its folder')

if __name__ == '__main__':
    if sys.argv[1:] not in ([], ['--check']): sys.exit(__doc__)
    main(bool(sys.argv[1:]))

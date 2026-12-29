"""python3 answers.py PICTURES LAMP-PRIVATE-KEY.png [OLD LETTERS]: read.py against answers.json, as PNG and as JPEG, with no package to be found (-I -S)."""
import json, os, re, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
here = os.path.dirname(os.path.abspath(__file__)); prog = os.environ.get('READ', os.path.join(here, '../../website/static/agents/read/read.py')); pics = os.path.abspath(sys.argv[1]); lamp = os.path.abspath(sys.argv[2])
A = json.load(open(os.path.join(pics, 'answers.json'))); room = tempfile.mkdtemp(); words = os.path.join(room, 'words.txt'); open(words, 'w').write(A['passphrase'] + '\n')
def run(*a):
  t = time.time(); r = subprocess.run([sys.executable, '-I', '-S', prog, *a], capture_output=True, text=True, cwd=room, timeout=200); return r.returncode, r.stdout + r.stderr, time.time() - t
KEYS = re.compile(r'(?<![\w-])[\w-]{43}(?![\w-])')
jobs = []
def job(name, args, code, *want, no=()): jobs.append((name, args, code, want, no))
P = lambda n, e: os.path.join(pics, f'{n}.{e}')
for e in ('png', 'jpg'):
  for a in A['pictures']:
    n = a['picture']; f = P(n, e)
    if e == 'jpg' and a.get('png_only'): continue
    if a.get('refused'): job(f'{n}.{e}', [f], 1, {'ended': 'ended, on 31 January 2026', 'newer': 'newer version'}.get(a['refused'], 'I cannot read it'), no=('=====',)); continue
    if a['is'] == 'file-picture': job(f'{n}.{e}', [f], 2, 'a whole file'); job(f'{n}.{e} saved', [f, '--save', room], 0, 'received-note.txt'); continue
    if a['is'] == 'half': job(f'{n}.{e} alone', [f], 2, 'one of two halves'); job(f'{n}.{e} both', [f, P('p05' if n == 'p04' else 'p04', e)], 0, a['text']); job(f'{n}.{e} wrong other', [f, P('p01', e)], 2, 'one of two halves', no=(a['text'],)); continue
    if a['is'] == 'public-key': job(f'{n}.{e}', [f], 0, a['key']); continue
    if a['is'] == 'card': job(f'{n}.{e}', [f], 0, a['name'], a['id']); continue
    if a['is'] in ('answer', 'letter'): job(f'{n}.{e}', [f], 2, a['to'], 'no fault', no=('damaged',)); continue
    if a['is'] == 'file': job(f'{n}.{e}', [f], 2, 'opens a file'); continue
    if a['is'] == 'access-key': job(f'{n}.{e}', [f], 2, 'access key'); continue
    if a['opens'] == 'open': job(f'{n}.{e}', [f], 0, a['text'])
    if a['opens'] == 'passphrase': job(f'{n}.{e} alone', [f], 2, 'needs a passphrase', no=(a['text'],)); job(f'{n}.{e} with words', [f, words], 0, a['text'])
    if a['opens'] == 'person': job(f'{n}.{e} alone', [f], 2, a['to'], no=(a['text'],)); job(f'{n}.{e} with key', [f, lamp], 0, a['text'], *(['cannot check'] if a.get('signed') else []))
if len(sys.argv) > 3:
  old, let = sys.argv[3:5]
  for n in ('send-open-saturn', 'secret-open-alpine'): job(n, [os.path.abspath(f'{old}/{n}.jpg')], 0, 'An old picture, made up. é🙂')
  for n in ('send-passphrase-blossom', 'secret-passphrase-lake', 'secret-passphrase-qr'): job(n, [os.path.abspath(f'{old}/{n}.jpg'), words], 0, 'An old picture, made up. é🙂')
  for n in ('send-person-helix', 'send-person-monarch'): job(n, [os.path.abspath(f'{old}/{n}.jpg')], 2, 'sha256:f83654de98b396f7')
  job('key-public', [os.path.abspath(f'{old}/key-public.jpg')], 0, 'sha256:f83654de98b396f7')
  for n, t in (('1-long-line-600', 'Obrigado! São letras de teste, com ç, ã e é.'), ('4-lines-600', 'Four lines, and a made-up message.'), ('logo-600', 'The shape is a logo here.')): job(n, [os.path.abspath(f'{let}/{n}.jpg')], 0, t)
wrong = 0
def one(j):
  name, args, code, want, no = j; c, out, t = run(*args); why = [w for w in want if w not in out] + [f'NOT {w}' for w in no if w in out] + ([f'exit {c}'] if c != code else []) + (['a key?'] if KEYS.search(out) else []); return name, why, out, t
with ThreadPoolExecutor(4) as pool:
  for name, why, out, t in pool.map(one, jobs):
    wrong += bool(why); print('ok  ' if not why else 'FAIL', f'{t:5.1f} s', name, '' if not why else f'{why} {out[-300:]!r}')
note = os.path.join(room, 'received-note.txt'); good = os.path.exists(note) and open(note).read().strip() == 'A file in a picture, and made up.'
print('the saved file:', good, '| not over a file that is there:', run(P('p23', 'png'), '--save', room)[0] == 2, '| DONE.txt was written:', os.path.exists(os.path.join(room, 'DONE.txt')))
print(len(jobs), 'runs,', wrong, 'wrong'); sys.exit(bool(wrong or not good))

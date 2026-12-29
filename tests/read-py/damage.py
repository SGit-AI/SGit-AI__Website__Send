"""python3 damage.py PICTURES [ROUNDS]: pictures with random damage. Each ends with one of the two kinds of answer, in time, and no text that is not the right one."""
import importlib.util, json, os, random, sys, time
p = os.environ.get('READ', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../website/static/agents/read/read.py')); sp = importlib.util.spec_from_file_location('read_', p); R = importlib.util.module_from_spec(sp); sp.loader.exec_module(R)
folder, rounds = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 60; A = {a['picture']: a for a in json.load(open(os.path.join(folder, 'answers.json')))['pictures']}; rnd = random.Random(int(os.environ.get('SEED', 1))); told = other = 0; slow = 0
for i in range(rounds):
  n = rnd.choice(['p01', 'p04', 'p07', 'p13', 'p14', 'p22', 'p23']); f = os.path.join(folder, f'{n}.{"png" if n == "p23" else rnd.choice(["png", "jpg"])}'); b = bytearray(open(f, 'rb').read()); how = rnd.randrange(4)
  if how == 0: b = b[:rnd.randrange(20, len(b))]
  elif how == 1:
    for _ in range(rnd.randrange(1, 12)): b[rnd.randrange(8, len(b))] = rnd.randrange(256)
  elif how == 2: at = rnd.randrange(8, len(b)); b[at:at + rnd.randrange(1, 400)] = os.urandom(rnd.randrange(0, 400))
  else:
    for _ in range(rnd.randrange(1, 4)): b[rnd.randrange(8, min(700, len(b)))] = rnd.randrange(256)
  R.START = t = time.monotonic()
  try: im = R.picture(bytes(b)); parts = R.file_picture(im); out = R.save(parts, None, None) if parts else R.tell(R.bytes_in(im)); told += 1; a = A[n]; assert a.get('text', a.get('name')) in out, (n, out)
  except (R.Whole, R.Wrong) as e: other += 1; assert len(str(e)) < 600
  slow = max(slow, time.monotonic() - t)
print(rounds, 'damaged pictures:', told, 'read and right,', other, 'with a reason, none with another end. The slowest:', round(slow), 's')

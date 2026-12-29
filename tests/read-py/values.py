"""python3 values.py: the AES-GCM, RSA-OAEP, P-256 and PNG/JPEG of read.py. Known values of the standards first. Then, where the packages cryptography and pillow are here, the same things made by them."""
import importlib.util, os, random, sys, time
p = os.environ.get('READ', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../website/static/agents/read/read.py')); sp = importlib.util.spec_from_file_location('read_', p); R = importlib.util.module_from_spec(sp); sp.loader.exec_module(R)
h = bytes.fromhex; n = 0
def ok(what, good):
  global n; n += 1; print('ok  ' if good else 'FAIL', what)
  if not good: sys.exit(1)
# FIPS 197, appendix C.3
a = R.AES(h('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f')); ok('AES-256, FIPS 197 C.3', a.block(0x00112233, 0x44556677, 0x8899aabb, 0xccddeeff) == 0x8ea2b7ca516745bfeafc49904b496089)
# The GCM paper of McGrew and Viega, test cases 13 to 16
K = 'feffe9928665731c6d6a8f9467308308' * 2; PLAIN = 'd9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b391aafd255'
C = '522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662898015ad'
for name, k, iv, d, aad, c, t in (('13', '00' * 32, '00' * 12, '', '', '', '530f8afbc74536b9a963b4f1c4cb738b'), ('14', '00' * 32, '00' * 12, '00' * 16, '', 'cea7403d4d606b6e074ec5d3baf39d18', 'd0d1c8a799996bf0265b98b5d48ab919'),
    ('15', K, 'cafebabefacedbaddecaf888', PLAIN, '', C, 'b094dac5d93471bdec1a502270e3cc6c'), ('16', K, 'cafebabefacedbaddecaf888', PLAIN[:120], 'feedfacedeadbeeffeedfacedeadbeefabaddad2', C[:120], '76fc6ece0f4e1768cddf8853bb2d551b')):
  s = h(iv + c + t); ok(f'AES-256-GCM, test case {name}', R.gcm_open(h(k), s, h(aad)) == h(d))
  bad = 0
  for i in range(len(s) * 8):
    x = bytearray(s); x[i // 8] ^= 1 << i % 8; bad += R.gcm_open(h(k), bytes(x), h(aad)) is not None
  ok(f'  and with any one bit changed ({len(s) * 8} times): nothing', bad == 0)
ok('a shorter tag, or none: nothing', all(R.gcm_open(h(K), h('cafebabefacedbaddecaf888' + C + 'b094dac5d93471bdec1a502270e3cc6c')[:-i]) is None for i in range(1, 17)))
# RFC 6979, A.2.5: P-256 with SHA-256
pub = h('04' + '60FED4BA255A9D31C961EB74C6356D68C049B8923B61FA6CE669622E60F29FB6' + '7903FE1008B8BC99A41AE9E95628BC64F2F1B20C2D7E9F5177A3C294D4462299')
for m, r, s in ((b'sample', 'EFD48B2AACB6A8FD1140DD9CD45E81D69D2C877B56AAF991C34D0EA84EAF3716', 'F7CB1C942D657C41D436C7A1B6E29F65F3E900DBB9AFF4064DC4AB2F843ACDA8'), (b'test', 'F1ABB023518351CD71D881567B1EA663ED3EFCF6C5132B354F28D3B0B7D38367', '019F4113742A2B14BD25926B49C649155F267E60D3814B4C0CC84250E46F0083')):
  ok(f'P-256, RFC 6979, "{m.decode()}"', R.signed_by(pub, h(r + s), m)); ok('  and another message, r or s: no', not R.signed_by(pub, h(r + s), m + b'.') and not R.signed_by(pub, h(s + r), m) and not R.signed_by(pub, bytes(64), m) and not R.signed_by(pub, h(r) + (R.num(h(s)) + R.N).to_bytes(33, 'big')[-32:], m + b'x'))
ok('a point that is not on the curve: no', not R.signed_by(pub[:-1] + b'\0', h(r + s), b'test'))
try:
  from cryptography.hazmat.primitives.ciphers.aead import AESGCM
  from cryptography.hazmat.primitives.asymmetric import rsa, padding, ec, utils
  from cryptography.hazmat.primitives import hashes, serialization as ser
except ImportError: print('the package cryptography is not here: the rest is left out'); print(n, 'ok'); sys.exit()
good = True
for i in range(400):
  k, iv, d, aad = os.urandom(32), os.urandom(12), os.urandom(random.randrange(0, 700)), os.urandom(random.randrange(0, 540)); s = iv + AESGCM(k).encrypt(iv, d, aad); x = bytearray(s); x[random.randrange(len(x))] ^= random.randrange(1, 256)
  good &= R.gcm_open(k, s, aad) == d and R.gcm_open(k, bytes(x), aad) is None and R.gcm_open(k, s, aad + b'\0') is None
ok('AES-256-GCM: 400 made by the package, of 0 to 700 bytes, and each changed once', good)
d = os.urandom(3_000_000); k = os.urandom(32); s = bytes(12) + AESGCM(k).encrypt(bytes(12), d, None); t = time.time(); ok('  and one of 3 MB', R.gcm_open(k, s) == d); print(f'       {time.time() - t:.1f} s')
O = padding.OAEP(padding.MGF1(hashes.SHA256()), hashes.SHA256(), None); O1 = padding.OAEP(padding.MGF1(hashes.SHA1()), hashes.SHA1(), None)
for bits in (2048, 4096):
  key = rsa.generate_private_key(65537, bits); good = True
  for form in (ser.PrivateFormat.PKCS8, ser.PrivateFormat.TraditionalOpenSSL):
    mine = R.Private.pem(key.private_bytes(ser.Encoding.PEM, form, ser.NoEncryption()).decode()); der = key.public_key().public_bytes(ser.Encoding.DER, ser.PublicFormat.SubjectPublicKeyInfo); good &= mine.name == R.name_of(der) and R.spki(mine.n) == der
    for i in range(20):
      m = os.urandom(random.choice((0, 1, 32, 32, 100))); c = key.public_key().encrypt(m, O); x = bytearray(c); x[random.randrange(1, len(x))] ^= 1 + random.randrange(255); good &= mine.unlock(c) == m and mine.unlock(bytes(x)) is None and mine.unlock(c[:-1]) is None
    good &= mine.unlock(key.public_key().encrypt(b'x' * 32, O1)) is None and mine.unlock(key.public_key().encrypt(b'x' * 32, padding.PKCS1v15())) is None
  ok(f'RSA-OAEP {bits}: 40 made by the package, each changed once, and SHA-1 or the older padding refused', good)
for what, bad in ('no key at all', lambda: R.Private.pem('')), ('four letters in place of a key', lambda: R.Private.der('AAAA')):
  try: bad(); ok(what, False)
  except R.Wrong: ok(f'{what}: refused, with the reason', True)
good = True
for i in range(25):
  key = ec.generate_private_key(ec.SECP256R1()); m = os.urandom(50); r, s = utils.decode_dss_signature(key.sign(m, ec.ECDSA(hashes.SHA256()))); pt = key.public_key().public_bytes(ser.Encoding.X962, ser.PublicFormat.UncompressedPoint); sig = r.to_bytes(32, 'big') + s.to_bytes(32, 'big'); good &= R.signed_by(pt, sig, m) and not R.signed_by(pt, sig, m + b'1')
ok('P-256: 25 made by the package', good)
try: from PIL import Image
except ImportError: print('pillow is not here: the pictures are left out'); print(n, 'ok'); sys.exit()
import io, warnings; warnings.simplefilter('ignore')
rnd = random.Random(7); base = Image.new('RGB', (61, 47)); base.putdata([(int(120 + 100 * R.math.sin(x / 9)), (x * 4 + y) % 256, (y * 5) % 256) for y in range(47) for x in range(61)])
def dots(im): return [tuple(im.dot(i, j)) for j in range(im.h) for i in range(im.w)]
for mode in ('RGB', 'RGBA', 'L', 'LA', 'P', '1', 'I;16'):
  im = base.convert('L').convert('I;16') if mode == 'I;16' else base.convert(mode)
  if mode in ('RGBA', 'LA'): im.putalpha(Image.linear_gradient('L').resize(im.size))
  b = io.BytesIO(); im.save(b, 'PNG'); got = dots(R.PNG(b.getvalue()))
  if mode == 'I;16': want = [(v >> 8,) * 3 for v in im.getdata()]
  else: w = im.convert('RGBA'); want = list(Image.alpha_composite(Image.new('RGBA', w.size, 'white'), w).convert('RGB').getdata())
  ok(f'PNG {mode}: as pillow reads it', max(abs(a - b) for g, w in zip(got, want) for a, b in zip(g, w)) <= 1)
big = base.resize((333, 251)); worst = {}
for prog in (False, True):
  for sub in (0, 1, 2):
    for rst in (0, 5):
      b = io.BytesIO(); big.save(b, 'JPEG', quality=80, progressive=prog, subsampling=sub, **({'restart_marker_blocks': rst} if rst else {})); im = R.JPEG(b.getvalue()); theirs = Image.open(b); y = theirs.convert('L').tobytes()
      raw = Image.open(b); raw.draft('YCbCr', big.size); ty = raw.getchannel(0).tobytes(); d = [abs(p - q) for p, q in zip(im.grey, ty)]; rgb = [abs(a - b) for g, w in zip(dots(im), theirs.convert('RGB').getdata()) for a, b in zip(g, w)]
      ok(f'JPEG progressive {prog}, colours {("4:4:4", "4:2:2", "4:2:0")[sub]}, restarts {rst}: light off by {max(d)} at most, colour by {sum(rgb) / len(rgb):.2f} in the mean', max(d) <= 3 and sum(rgb) / len(rgb) < 4)
b = io.BytesIO(); big.convert('L').save(b, 'JPEG'); ok('JPEG with grey alone', max(abs(p - q) for p, q in zip(R.JPEG(b.getvalue()).grey, Image.open(b).tobytes())) <= 3)
print(n, 'ok')

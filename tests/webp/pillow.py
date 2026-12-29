"""pillow.py: the WebP pictures of tests/test_webp.mjs, and what Pillow (libwebp) makes of them. `make` writes good ones, `read` takes a list of files in hex and says of each its size and the SHA-256 of its dots, or null.
JSON out. Every picture is made up."""
import hashlib, io, json, random, sys, warnings
from PIL import Image, ImageDraw
warnings.simplefilter('ignore')
def dots(b):
    try: im = Image.open(io.BytesIO(b)); im.load(); return [*im.size, hashlib.sha256(im.convert('RGB').tobytes()).hexdigest()]
    except Exception: return None
if sys.argv[1] == 'read': print(json.dumps([dots(bytes.fromhex(x)) for x in json.load(sys.stdin)])); sys.exit()
def webp(im, **how): f = io.BytesIO(); im.save(f, 'WEBP', **how); return f.getvalue()
R, W, H = random.Random(7), 180, 140; art = Image.radial_gradient('L').resize((W, H)).convert('RGB'); d = ImageDraw.Draw(art)
for i in range(60): x, y = R.randrange(W), R.randrange(H); d.ellipse([x, y, x + R.randrange(3, 40), y + R.randrange(3, 40)], fill=tuple(R.randrange(256) for _ in '123'), outline=(0, 0, 0))
noise = Image.frombytes('RGB', (75, 58), bytes(R.randrange(256) for _ in range(75 * 58 * 3))); out = {}
for q in (0, 20, 55, 90, 100):
    for m in (0, 4, 6): out[f'art, quality {q}, method {m}'] = webp(art, quality=q, method=m)
for q in (5, 60, 100): out[f'noise, quality {q}'] = webp(noise, quality=q)
for s in ((1, 1), (1, 40), (40, 1), (2, 3), (16, 16), (17, 33), (31, 47), (129, 33)): out[f'{s[0]} x {s[1]}'] = webp(art.resize(s), quality=60)
exif = Image.Exif(); exif[0x010e] = 'Made up, and never to be read'; out['with EXIF and a profile (VP8X)'] = webp(art, quality=70, exif=exif.tobytes(), icc_profile=b'made up' * 9)
# pictures of Send, made up, as chats make them: smaller, at the usual qualities, with and without what a camera or a program puts beside the picture
for n, wide, q, beside in (('p01', 1200, 75, False), ('p01', 1080, 80, True), ('p03', 1280, 85, False), ('p07', 960, 80, True), ('p13', 800, 75, False)):
    im = Image.open(f'{sys.argv[2]}/{n}.png').convert('RGB'); im = im.resize((wide, im.height * wide // im.width), Image.LANCZOS); out[f'{n}, {wide} wide, quality {q}{", EXIF and a profile" if beside else ""}'] = webp(im, quality=q, method=4, **({'exif': exif.tobytes(), 'icc_profile': b'made up' * 80} if beside else {}))
clear = art.convert('RGBA'); clear.putalpha(Image.linear_gradient('L').resize((W, H))); no = {'lossless': webp(art, lossless=True), 'alpha': webp(clear, quality=70), 'animated': webp(art, save_all=True, append_images=[noise.resize((W, H))], quality=70, duration=50)}
print(json.dumps({'good': [[k, v.hex(), dots(v)] for k, v in out.items()], 'no': {k: v.hex() for k, v in no.items()}}))

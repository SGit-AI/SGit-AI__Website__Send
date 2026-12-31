"""Made-up pictures for test_picture_tool.mjs. Nothing in them is anybody's. python3 make.py <folder>"""
import io, struct, sys, zipfile, zlib
from pathlib import Path
from PIL import Image, ImageDraw

to = Path(sys.argv[1])
photo = Image.effect_noise((1600, 1000), 60).convert('RGB')          # hard to pack, as a photo is
d = ImageDraw.Draw(photo)
d.rectangle([608, 400, 1007, 495], fill=(255, 0, 255))               # what gets covered: a colour that is nowhere else. On whole blocks of 16, so that the JPEG carries nothing of it to the dots beside it
exif = Image.Exif(); exif[0x010F] = 'Madeup'; exif.get_ifd(0x8825).update({1: 'N', 2: (0.0, 30.0, 0.0), 3: 'W', 4: (0.0, 30.0, 0.0)})
xmp = b'<x:xmpmeta xmlns:x="adobe:ns:meta/">made-up place</x:xmpmeta>'
photo.save(to / 'photo.jpg', quality=95, exif=exif, xmp=xmp)
# the same photo, with every place where the old picture can stay inside a file: a small preview in the Exif, a second picture behind the end, as phones write it, and a ZIP behind that
small = io.BytesIO(); photo.resize((160, 100)).save(small, 'JPEG', quality=80); small = small.getvalue(); second = io.BytesIO(); photo.resize((800, 500)).save(second, 'JPEG'); second = second.getvalue()
ifd = lambda rows, after: struct.pack('<H', len(rows)) + b''.join(struct.pack('<HHII', *r) for r in rows) + struct.pack('<I', after)
tiff = b'II*\0' + struct.pack('<I', 8) + ifd([(0x0112, 3, 1, 1)], 26) + ifd([(0x0103, 3, 1, 6), (0x0201, 4, 1, 68), (0x0202, 4, 1, len(small))], 0) + small
plain = io.BytesIO(); photo.save(plain, 'JPEG', quality=95); plain = plain.getvalue(); block = b'Exif\0\0' + tiff; box = io.BytesIO()
with zipfile.ZipFile(box, 'w') as z: z.writestr('old.jpg', second)
(to / 'preview.jpg').write_bytes(plain[:2] + b'\xff\xe1' + struct.pack('>H', len(block) + 2) + block + plain[2:] + second + box.getvalue())
side = Image.new('RGB', (300, 200), 'blue'); ImageDraw.Draw(side).rectangle([0, 0, 99, 99], fill='red'); turned = Image.Exif(); turned[0x0112] = 6; turned[0x010F] = 'Madeup'
side.save(to / 'side.jpg', quality=95, subsampling=0, exif=turned)                # shown upright it is 200 x 300, with the red at the top right
photo.crop((0, 0, 400, 300)).save(to / 'photo.webp', lossless=True)
clear = Image.new('RGBA', (400, 300), (0, 0, 0, 0)); ImageDraw.Draw(clear).ellipse([100, 50, 300, 250], fill=(0, 128, 0, 255)); clear.save(to / 'clear.png')
flat = Image.new('P', (1600, 1000)); flat.putpalette([0, 0, 0, 255, 255, 255] + [i % 256 for i in range(762)]); f = ImageDraw.Draw(flat)
for i in range(0, 1600, 8): f.line([i, 0, 1599 - i, 999], fill=1)
flat.save(to / 'lines.png', optimize=True)                           # two colours: half as wide it has greys, and more bytes
Image.effect_noise((600, 450), 40).convert('RGB').resize((6400, 4800)).save(to / 'phone.jpg', quality=80)          # 30 million dots, as a new phone makes
frames = [Image.new('RGB', (40, 30), c) for c in ('red', 'green', 'blue')]
for name in ('moves.gif', 'moves.png', 'moves.webp'): frames[0].save(to / name, save_all=True, append_images=frames[1:], duration=100)
frames[0].save(to / 'still.gif')
(to / 'cut.jpg').write_bytes((to / 'photo.jpg').read_bytes()[:500])
chunk = lambda t, b: struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b))
for name, w, h in (('huge.png', 60000, 60000), ('long.png', 16385, 1), ('many.png', 8001, 6250)):
    (to / name).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(b'')) + chunk(b'IEND', b''))
(to / 'drawing.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>1</script></svg>')

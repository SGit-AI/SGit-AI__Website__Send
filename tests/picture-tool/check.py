"""Reads a picture again with Pillow, a program that is not ours. python3 check.py <file> [x y width height] -> JSON; the four numbers are a part of it"""
import json, sys
from PIL import ExifTags, Image

data = open(sys.argv[1], 'rb').read(); im = Image.open(sys.argv[1]); im.load()
segments = []
if data[:2] == b'\xff\xd8':
    at = 2
    while data[at + 1] != 0xDA: segments.append('%02x' % data[at + 1]); at += 2 + int.from_bytes(data[at + 2:at + 4], 'big')
out = {'format': im.format, 'size': im.size, 'bytes': len(data), 'exif': len(im.getexif()), 'xmp': b'xmpmeta' in data, 'segments': segments, 'pictures': data.count(b'\xff\xd8\xff'), 'zip': b'PK\x03\x04' in data, 'preview': 0x0201 in im.getexif().get_ifd(ExifTags.IFD.IFD1), 'mode': im.mode,
       'corners': [im.convert('RGBA').getpixel(p) for p in ((0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1))]}
rgb = im.convert('RGB'); out['pink'] = sum(1 for r, g, b in rgb.get_flattened_data() if r > 150 and b > 150 and g < 90) if im.width * im.height <= 2e6 else None
if len(sys.argv) > 2: x, y, w, h = map(int, sys.argv[2:6]); out['part'] = [c for c in rgb.crop((x, y, x + w, y + h)).getextrema()]
print(json.dumps(out))

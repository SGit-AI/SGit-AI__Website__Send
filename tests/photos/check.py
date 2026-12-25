"""check.py: what a photo holds, as Pillow reads it: a program that is not ours (Issues__Send #450). For tests/test_photo.mjs.
python3 tests/photos/check.py <original> <cleaned>  ->  JSON: for the cleaned one, what is left in it, and whether every dot of every picture is the same as in the original."""
import json, sys
from PIL import Image, ImageSequence

def read(path):
    im = Image.open(path); e = im.getexif(); frames = []
    for f in ImageSequence.Iterator(im):
        fe = f.getexif(); frames.append({ 'dots': f.convert('RGBA').tobytes().hex(), 'size': f.size, 'gps': len(fe.get_ifd(0x8825)), 'make': fe.get(0x010F), 'when': fe.get_ifd(0x8769).get(0x9003) })
    return {
        'format': im.format, 'frames': frames, 'gps': len(e.get_ifd(0x8825)), 'make': e.get(0x010F), 'model': e.get(0x0110), 'software': e.get(0x0131), 'time': e.get(0x0132),
        'unique': e.get_ifd(0x8769).get(0xA420), 'maker': bool(e.get_ifd(0x8769).get(0x927C)), 'serial': e.get_ifd(0x8769).get(0xA431), 'orientation': e.get(0x0112, 1),
        'icc': (im.info.get('icc_profile') or b'').hex(), 'xmp': bool(im.info.get('xmp') or im.info.get('XML:com.adobe.xmp')), 'comment': bool(im.info.get('comment')),
        'text': sorted(k for k in im.info if k in ('Comment', 'Location', 'Description')), 'mpf': len(getattr(im, 'mpinfo', {}) or {}),
    }

a, b = read(sys.argv[1]), read(sys.argv[2])
print(json.dumps({
    'left': { k: b[k] for k in ('gps', 'make', 'model', 'software', 'time', 'unique', 'serial', 'maker', 'xmp', 'comment', 'text') },
    'framesLeft': [{ k: f[k] for k in ('gps', 'make', 'when') } for f in b['frames']],
    'frames': [len(a['frames']), len(b['frames'])], 'sameDots': [x['dots'] == y['dots'] for x, y in zip(a['frames'], b['frames'])],
    'orientation': [a['orientation'], b['orientation']], 'sameColours': a['icc'] == b['icc'] and bool(a['icc']), 'format': b['format'],
}))

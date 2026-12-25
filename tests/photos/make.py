"""make.py: made-up test photos for tests/test_photo.mjs (Issues__Send #450). Nothing here is a real person's photo or a real place: the pictures are drawn
shapes, the phones and cameras are invented names, and the place is a point in the open sea. python3 tests/photos/make.py <folder>"""
import io, struct, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageCms

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
SEA = (0.0, 30.0, 0.0), (0.0, 30.0, 0.0)          # 0 deg 30 min N, 0 deg 30 min W: open sea, nobody's place

def picture(w, h, seed):
    im = Image.new('RGB', (w, h), (20 + seed, 80, 160)); d = ImageDraw.Draw(im)
    d.rectangle((w // 4, h // 4, w // 2, h // 2), fill=(240, 200, 40)); d.ellipse((w // 2, h // 3, w - 4, h - 4), fill=(200, 40, 90 + seed)); d.line((0, h - 1, w - 1, 0), fill=(255, 255, 255), width=2)
    return im

def exif(make, model, orientation=1, unique='0123456789abcdef0123456789abcdef'):
    e = Image.Exif()
    e[0x010F] = make; e[0x0110] = model; e[0x0131] = f'{model} software 1.0'; e[0x0132] = '2026:12:24 10:11:12'
    if orientation != 1: e[0x0112] = orientation
    ex = e.get_ifd(0x8769); ex[0x9003] = '2026:12:24 10:11:12'; ex[0xA420] = unique; ex[0xA431] = 'SN-MADE-UP-0001'
    gps = e.get_ifd(0x8825); gps[1] = 'N'; gps[2] = SEA[0]; gps[3] = 'W'; gps[4] = SEA[1]; gps[6] = 12.5
    return e

ICC = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
XMP = b'<?xpacket begin=""?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:exif="http://ns.adobe.com/exif/1.0/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" exif:GPSLatitude="0,30N" xmpMM:DocumentID="made-up-0001"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>'

def segment(marker, payload): return bytes([0xFF, marker]) + struct.pack('>H', len(payload) + 2) + payload
def insert_after_soi(jpeg, *segs): return jpeg[:2] + b''.join(segs) + jpeg[2:]

# an iPhone-like photo: two pictures in one file (MPF, as a gain map is stored), each with its own data, sideways (orientation 6), a colour profile, XMP and data of an app behind the pictures
main, gain = picture(96, 64, 0), picture(48, 32, 60).convert('L').convert('RGB')
buf = io.BytesIO(); main.save(buf, 'MPO', save_all=True, append_images=[gain], exif=exif('MadeUpPhone', 'MU Phone 15', 6), icc_profile=ICC, quality=90)
mpo = bytearray(buf.getvalue())
(out / 'iphone.jpg').write_bytes(bytes(mpo) + b'MADEUP-APP-TRAILER' * 4)

# an Android-like photo: one picture with Exif, XMP, a comment and a Samsung-like trailer
buf = io.BytesIO(); picture(80, 60, 20).save(buf, 'JPEG', exif=exif('MadeUpDroid', 'MD 9'), quality=88, comment=b'made-up comment')
(out / 'android.jpg').write_bytes(insert_after_soi(buf.getvalue(), segment(0xE1, b'http://ns.adobe.com/xap/1.0/\0' + XMP)) + b'SEFHmade-up-trailer')

# a camera-like photo: progressive, with IPTC (APP13) and an APP14 Adobe block that has to stay
buf = io.BytesIO(); picture(72, 72, 40).save(buf, 'JPEG', exif=exif('MadeUpCamera', 'MC 1', 3), progressive=True, quality=85, icc_profile=ICC)
iptc = b'Photoshop 3.0\0' + b'8BIM\x04\x04\0\0' + struct.pack('>I', 12) + b'\x1c\x02\x5a\0\x07MadeUpX\0'
adobe = b'Adobe\0\x64\0\0\0\0\x01'
(out / 'camera.jpg').write_bytes(insert_after_soi(buf.getvalue(), segment(0xED, iptc), segment(0xEE, adobe)))

# a PNG with eXIf, text and a colour profile; a WebP with Exif, XMP and a colour profile
pn = Image.new('RGBA', (40, 30)); pn.paste(picture(40, 30, 10))
from PIL.PngImagePlugin import PngInfo
info = PngInfo(); info.add_text('Comment', 'made-up text'); info.add_itxt('Location', 'open sea, made up')
pn.save(out / 'photo.png', pnginfo=info, exif=exif('MadeUpPhone', 'MU Phone 15', 8), icc_profile=ICC)
picture(50, 40, 30).save(out / 'photo.webp', 'WEBP', exif=exif('MadeUpPhone', 'MU Phone 15', 6), xmp=XMP, icc_profile=ICC, lossless=True)

# no data in it at all, and hostile or broken ones
picture(30, 20, 50).save(out / 'plain.jpg', 'JPEG', quality=80)
good = (out / 'android.jpg').read_bytes()
(out / 'cut.jpg').write_bytes(good[:len(good) // 2])
bad = bytearray(mpo); at = bytes(bad).find(b'MPF\0'); bad[at + 60:at + 80] = b'\xff' * 20; (out / 'bad-mpf.jpg').write_bytes(bytes(bad))
(out / 'long.png').write_bytes(b'\x89PNG\r\n\x1a\n' + struct.pack('>I', 0x7FFFFFF0) + b'IHDR' + b'\0' * 20)
(out / 'heic.heic').write_bytes(struct.pack('>I', 24) + b'ftypheic' + b'\0\0\0\0mif1heic' + b'\0' * 40)
(out / 'movie.mov').write_bytes(struct.pack('>I', 20) + b'ftypqt  ' + b'\0\0\0\0qt  ' + b'\0' * 40)
print('made', len(list(out.iterdir())))

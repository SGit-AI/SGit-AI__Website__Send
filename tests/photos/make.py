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

# a camera-like photo with a small preview in its Exif (IFD1), as cameras write it: the preview can show the picture before it was cropped
def tiff_with_preview(thumb):
    make = b'MadeUpCamera\0'
    ifd0 = 8; ifd1 = ifd0 + 2 + 12 + 4; data = ifd1 + 2 + 2 * 12 + 4; mk = data; th = mk + len(make)
    t = b'II*\0' + struct.pack('<I', ifd0)
    t += struct.pack('<H', 1) + struct.pack('<HHII', 0x010F, 2, len(make), mk) + struct.pack('<I', ifd1)
    t += struct.pack('<H', 2) + struct.pack('<HHII', 0x0201, 4, 1, th) + struct.pack('<HHII', 0x0202, 4, 1, len(thumb)) + struct.pack('<I', 0)
    return t + make + thumb
small = io.BytesIO(); picture(16, 12, 70).save(small, 'JPEG', quality=60)
buf = io.BytesIO(); picture(64, 48, 70).save(buf, 'JPEG', quality=88)
(out / 'preview.jpg').write_bytes(insert_after_soi(buf.getvalue(), segment(0xE1, b'Exif\0\0' + tiff_with_preview(small.getvalue()))))

# an APNG with three frames, text and Exif; an animated WebP with Exif and XMP: every frame has to stay
frames = [picture(40, 30, k * 30).convert('RGBA') for k in range(3)]
frames[0].save(out / 'anim.png', save_all=True, append_images=frames[1:], duration=100, loop=0, pnginfo=info, exif=exif('MadeUpPhone', 'MU Phone 15'))
frames[0].save(out / 'anim.webp', 'WEBP', save_all=True, append_images=frames[1:], duration=100, loop=0, exif=exif('MadeUpPhone', 'MU Phone 15'), xmp=XMP, lossless=True)

# kinds that are told and not changed
frames[0].convert('P').save(out / 'anim.gif', save_all=True, append_images=[f.convert('P') for f in frames[1:]], duration=100)
picture(30, 20, 80).save(out / 'photo.tiff', exif=exif('MadeUpCamera', 'MC 1'))

# colours stored as RGB (Adobe, transform 0): that block stays, and the rest goes. Odd ones, which stay as they are: an Adobe block that is too long, an unknown marker before the scan, a second SOI
buf = io.BytesIO(); picture(32, 24, 90).save(buf, 'JPEG', quality=85, exif=exif('MadeUpCamera', 'MC 1'))
plain_jpeg = buf.getvalue()
(out / 'adobe-rgb.jpg').write_bytes(insert_after_soi(plain_jpeg, segment(0xEE, b'Adobe\0\x64\0\0\0\0\x00')))
(out / 'long-adobe.jpg').write_bytes(insert_after_soi(plain_jpeg, segment(0xEE, b'Adobe\0\x64\0\0\0\0\x00' + b'made-up')))
# Exif that no one can read: its first list lies past the end. And a name and a note in the camera's part of Exif
buf = io.BytesIO(); picture(30, 20, 50).save(buf, 'JPEG', quality=80); bare = buf.getvalue()
(out / 'unread-exif.jpg').write_bytes(insert_after_soi(bare, segment(0xE1, b'Exif\0\0' + b'II*\0' + struct.pack('<I', 4) + b'MADE-UP-HIDDEN')))
e = Image.Exif(); e.get_ifd(0x8769)[0xA430] = 'Made-Up Owner'; buf = io.BytesIO(); picture(30, 20, 50).save(buf, 'JPEG', quality=80, exif=e); (out / 'owner.jpg').write_bytes(buf.getvalue())
(out / 'new-kind.jxl').write_bytes(b'\0\0\0\x0cJXL \r\n\x87\n' + b'made-up')
(out / 'unknown-marker.jpg').write_bytes(insert_after_soi(plain_jpeg, segment(0xF3, b'made-up')))
(out / 'second-soi.jpg').write_bytes(plain_jpeg[:2] + b'\xff\xd8' + plain_jpeg[2:])

# a HEIC-like file with an Exif block inside, and a movie-like file with its place (ISO 6709, as phones write it): only read, never cleaned
(out / 'heic-place.heic').write_bytes(struct.pack('>I', 24) + b'ftypheic' + b'\0\0\0\0mif1heic' + b'\0' * 100 + exif('MadeUpPhone', 'MU Phone 15').tobytes() + b'\0' * 100)
(out / 'movie-place.mov').write_bytes(struct.pack('>I', 20) + b'ftypqt  ' + b'\0\0\0\0qt  ' + b'\0' * 200 + struct.pack('>I', 38) + b'\xa9xyz' + struct.pack('>HH', 26, 0x15c7) + b'+00.5000-000.5000+012.000/' + b'\0' * 100)

# previews in APP0: a JFIF with a preview of its own (2 x 1 dots), and a JFXX block with one; and a block with a name nobody knows in each kind
buf = io.BytesIO(); picture(40, 30, 100).save(buf, 'JPEG', quality=85); body = buf.getvalue()
at = body.find(b'JFIF\0'); seg = at - 4; old_len = struct.unpack('>H', body[seg + 2:seg + 4])[0]
jfif = body[at:at + 14][:12] + bytes([2, 1]) + bytes([255, 0, 0, 0, 255, 0])
(out / 'jfif-preview.jpg').write_bytes(body[:seg] + segment(0xE0, jfif) + body[seg + 2 + old_len:])
small = io.BytesIO(); picture(8, 6, 100).save(small, 'JPEG', quality=50)
(out / 'jfxx.jpg').write_bytes(insert_after_soi(body, segment(0xE0, b'JFXX\0\x10' + small.getvalue())))
(out / 'unknown.jpg').write_bytes(insert_after_soi(body, segment(0xE4, b'MadeUpApp\0made-up data of an app')))
pn = io.BytesIO(); picture(20, 10, 100).save(pn, 'PNG'); p = pn.getvalue(); end = p.rfind(b'IEND') - 4
def png_chunk(t, d):
    import zlib; return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
(out / 'unknown.png').write_bytes(p[:end] + png_chunk(b'prVt', b'made-up private data') + png_chunk(b'caBX', b'made-up claims') + p[end:])
(out / 'critical.png').write_bytes(p[:end] + png_chunk(b'MUST', b'a chunk a reader must know') + p[end:])
wb = io.BytesIO(); picture(20, 10, 100).save(wb, 'WEBP', lossless=True, exif=exif('MadeUpPhone', 'MU Phone 15')); w = wb.getvalue()
extra = b'ABCD' + struct.pack('<I', 10) + b'made-up-ab'
(out / 'unknown.webp').write_bytes(w[:4] + struct.pack('<I', len(w) - 8 + len(extra)) + w[8:] + extra)

# only the phone's own numbers (MakerNote) in its Exif
mn = Image.Exif(); mn.get_ifd(0x8769)[0x927C] = b'MADEUP-MAKERNOTE-0002'
buf = io.BytesIO(); picture(24, 16, 110).save(buf, 'JPEG', exif=mn); (out / 'makernote.jpg').write_bytes(buf.getvalue())

# no data in it at all, and hostile or broken ones
picture(30, 20, 50).save(out / 'plain.jpg', 'JPEG', quality=80)
good = (out / 'android.jpg').read_bytes()
(out / 'cut.jpg').write_bytes(good[:len(good) // 2])
bad = bytearray(mpo); at = bytes(bad).find(b'MPF\0'); bad[at + 60:at + 80] = b'\xff' * 20; (out / 'bad-mpf.jpg').write_bytes(bytes(bad))
(out / 'long.png').write_bytes(b'\x89PNG\r\n\x1a\n' + struct.pack('>I', 0x7FFFFFF0) + b'IHDR' + b'\0' * 20)
(out / 'heic.heic').write_bytes(struct.pack('>I', 24) + b'ftypheic' + b'\0\0\0\0mif1heic' + b'\0' * 40)
(out / 'movie.mov').write_bytes(struct.pack('>I', 20) + b'ftypqt  ' + b'\0\0\0\0qt  ' + b'\0' * 40)

# photos that say something in other places than Exif: names of people, a place in XMP, a place in words, and GPS data with no place that can be shown
def xmp_only(name, inside): (out / name).write_bytes(insert_after_soi((out / 'plain.jpg').read_bytes(), segment(0xE1, b'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF>' + inside + b'</rdf:RDF></x:xmpmeta>')))
xmp_only('people.jpg', b'<rdf:Description><mwg-rs:Regions><rdf:li mwg-rs:Name="Made Up Person" mwg-rs:Type="Face"/></mwg-rs:Regions><Iptc4xmpExt:PersonInImage><rdf:Bag><rdf:li>Another Invented</rdf:li></rdf:Bag></Iptc4xmpExt:PersonInImage></rdf:Description>')
xmp_only('xmp-place.jpg', b'<rdf:Description exif:GPSLatitude="0,30.0000N" exif:GPSLongitude="0,30.0000W" photoshop:City="Madeupton"><Iptc4xmpCore:Location>1 Invented Street</Iptc4xmpCore:Location></rdf:Description>')
info = PngInfo(); info.add_itxt('XML:com.adobe.xmp', '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:Description exif:GPSLatitude="0,30.0000N" exif:GPSLongitude="0,30.0000W"/></x:xmpmeta>'); picture(40, 30, 10).save(out / 'xmp-place.png', pnginfo=info)
# the same place in XMP, packed (zlib) in the iTXt; and a zTXt with packed words
info = PngInfo(); info.add_itxt('XML:com.adobe.xmp', '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:Description exif:GPSLatitude="0,30.0000N" exif:GPSLongitude="0,30.0000W" photoshop:City="Madeupton"/></x:xmpmeta>', zip=True); info.add_text('Comment', 'made-up packed words', zip=True); picture(40, 30, 10).save(out / 'xmp-place-packed.png', pnginfo=info)
xmp_only('other-data.jpg', b'<rdf:Description madeup:Thing="invented"/>')
print('made', len(list(out.iterdir())))

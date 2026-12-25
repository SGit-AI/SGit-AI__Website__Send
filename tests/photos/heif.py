"""heif.py: made-up HEIC photos for photo-heic.mjs (Issues__Send #450, security round 80), and a checker that is not ours.

The coded pictures come from pillow-heif (libheif and x265, a program that is not ours). This file only lays out the boxes around them, so that every
shape security asked for can be made: iloc versions 0 to 2 with a base offset and 8-byte numbers, a grid of tiles, alpha and depth, thumbnails with
and without their own Exif, a largesize, a box of size 0, a trailer, and every hostile case. Each valid one is decoded again by pillow-heif.
The place is made up, in the open sea.

  python3 heif.py make <folder>              writes the photos, and <folder>/heic-cases.json: what each one should give
  python3 heif.py check <original> <cleaned> prints JSON: whether pillow-heif opens both, every picture the same, what Exif and XMP are left, and the
                                             byte ranges of Exif and XMP in the original with the ranges where the two files differ
"""
import io, json, struct, sys
from pathlib import Path
from PIL import Image
import pillow_heif

def box(t, payload): return struct.pack('>I', 8 + len(payload)) + t + payload
def full(t, v, payload, flags=0): return box(t, bytes([v]) + flags.to_bytes(3, 'big') + payload)
def n(v, size): return v.to_bytes(size, 'big') if size else b''

# ---------------------------------------------------------------------------------------------------- reading a HEIF (also for check)

def children(d, a, b):
    out = []
    while a < b:
        size, t = struct.unpack('>I4s', d[a:a + 8]); h = 8
        if size == 1: size = struct.unpack('>Q', d[a + 8:a + 16])[0]; h = 16
        elif size == 0: size = b - a
        out.append((t.decode('latin1'), a, a + h, a + size)); a += size
    return out

def parse(d):
    """Items with their type, mime, extents (file ranges) and properties, the references and the primary item."""
    top = children(d, 0, len(d)); meta = [c for c in top if c[0] == 'meta'][0]; kids = {c[0]: c for c in children(d, meta[2] + 4, meta[3])}
    items, refs = {}, []
    _, _, s, e = kids['iinf']; v = d[s]; first = s + 4 + (2 if v == 0 else 4)
    for t, _, bs, be in children(d, first, e):
        ver = d[bs]; p = bs + 4; w = 2 if ver == 2 else 4; iid = int.from_bytes(d[p:p + w], 'big'); p += w + 2; typ = d[p:p + 4].decode('latin1'); p += 4
        z = d.index(b'\0', p); mime = ''
        if typ == 'mime': z2 = d.index(b'\0', z + 1); mime = d[z + 1:z2].decode()
        items[iid] = {'id': iid, 'type': typ, 'mime': mime, 'extents': [], 'props': []}
    _, _, s, e = kids['iloc']; v = d[s]; p = s + 4; off, ln, base, idx = d[p] >> 4, d[p] & 15, d[p + 1] >> 4, (d[p + 1] & 15 if v else 0); p += 2
    w = 2 if v < 2 else 4; cnt = int.from_bytes(d[p:p + w], 'big'); p += w
    idat = kids.get('idat')
    for _ in range(cnt):
        iid = int.from_bytes(d[p:p + w], 'big'); p += w; method = 0
        if v: method = int.from_bytes(d[p:p + 2], 'big') & 15; p += 2
        p += 2; b0 = int.from_bytes(d[p:p + base], 'big'); p += base; ne = int.from_bytes(d[p:p + 2], 'big'); p += 2
        for _ in range(ne):
            p += idx; o = int.from_bytes(d[p:p + off], 'big'); l = int.from_bytes(d[p + off:p + off + ln], 'big'); p += off + ln
            start = (idat[2] if method == 1 else 0) + b0 + o; items[iid]['extents'].append([start, start + l])
        items[iid]['method'] = method
    if 'iref' in kids:
        _, _, s, e = kids['iref']; v = d[s]; w = 2 if v == 0 else 4
        for t, _, bs, be in children(d, s + 4, e):
            fr = int.from_bytes(d[bs:bs + w], 'big'); k = int.from_bytes(d[bs + w:bs + w + 2], 'big')
            refs.append((t, fr, [int.from_bytes(d[bs + w + 2 + i * w:bs + w + 4 + i * w], 'big') for i in range(k)]))
    iprp = kids['iprp']; ipco = [c for c in children(d, iprp[2], iprp[3]) if c[0] == 'ipco'][0]; props = [d[a:b] for _, a, _, b in children(d, ipco[2], ipco[3])]
    for t, _, s, e in children(d, iprp[2], iprp[3]):
        if t != 'ipma': continue
        v, flags = d[s], int.from_bytes(d[s + 1:s + 4], 'big'); p = s + 4; cnt = int.from_bytes(d[p:p + 4], 'big'); p += 4
        for _ in range(cnt):
            w = 2 if v < 1 else 4; iid = int.from_bytes(d[p:p + w], 'big'); p += w; k = d[p]; p += 1
            for _ in range(k):
                if flags & 1: x = int.from_bytes(d[p:p + 2], 'big') & 0x7fff; p += 2
                else: x = d[p] & 0x7f; p += 1
                items[iid]['props'].append(props[x - 1])
    pitm = kids['pitm']; primary = int.from_bytes(d[pitm[2] + 4:pitm[2] + 6], 'big')
    return items, refs, primary

def data_of(d, item): return b''.join(d[a:b] for a, b in item['extents'])

def coded(im):
    """One picture coded by pillow-heif: its data and properties, and for RGBA the alpha picture too."""
    buf = io.BytesIO(); pillow_heif.from_pillow(im).save(buf, quality=90); d = buf.getvalue(); items, refs, primary = parse(d)
    main = items[primary]; out = {'data': data_of(d, main), 'props': main['props']}
    for t, fr, to in refs:
        if t == 'auxl' and to == [primary]: out['alpha'] = {'data': data_of(d, items[fr]), 'props': items[fr]['props']}
    return out

# ---------------------------------------------------------------------------------------------------- laying out a HEIF

def build(items, refs, primary, iloc=0, off=4, ln=4, base=0, idx=0, use_base=False, largesize=False, size0=False, trailer=b'', ftyp=b'heic\0\0\0\0mif1heic',
          hdlr=b'pict', top_before=b'', top_after=b'', meta_extra=b'', two_meta=False, infe_version=2, patch=None, mdat_extra=b'', hdlr_name=b'', iloc_tail=b'', iref_tail=b'', ipma_tail=b''):
    """items: [{id, type, data, props, mime, method (0 mdat, 1 idat), split, ref, protection}]. patch(item, extents) can change the extents for hostile files."""
    props = []
    for it in items:
        for p in it.get('props', []):
            if p not in props: props.append(p)
    idat_data = b''.join(it['data'] for it in items if it.get('method') == 1)
    def meta(mdat_start, idat_start):
        hd = full(b'hdlr', 0, b'\0' * 4 + hdlr + b'\0' * 12 + hdlr_name + b'\0')
        pitm = full(b'pitm', 0, n(primary, 2))
        infes = b''.join(full(b'infe', infe_version, flags=1 if it.get('hidden') else 0, payload=n(it['id'], 2 if infe_version == 2 else 4) + n(it.get('protection', 0), 2) + it['type'].encode() + it.get('name', '').encode() + b'\0' + ((it.get('mime', '') + '\0').encode() if it['type'] == 'mime' else b'') + it.get('tail', b'')) for it in items)
        iinf = full(b'iinf', 0, n(len(items), 2) + infes)
        w = 2 if iloc < 2 else 4; body = bytes([off << 4 | ln, base << 4 | (idx if iloc else 0)]) + n(len(items), w)
        at_m, at_i = mdat_start, 0
        for it in items:
            method = it.get('method', 0); parts = it.get('split', 1); d = it['data']; cut = [len(d) * k // parts for k in range(parts + 1)]
            pos = at_i if method == 1 else at_m; b0 = pos if use_base else 0
            ext = [[pos - b0 + cut[k], cut[k + 1] - cut[k]] for k in range(parts)]
            if patch: ext = patch(it, ext, b0)
            if method == 1: at_i += len(d)
            else: at_m += len(d)
            body += n(it['id'], w) + (n(method, 2) if iloc else b'') + n(it.get('ref', 0), 2) + n(b0, base) + n(len(ext), 2) + b''.join(n(0, idx if iloc else 0) + n(o, off) + n(l, ln) for o, l in ext)
        il = full(b'iloc', iloc, body + iloc_tail)
        iref = full(b'iref', 0, b''.join(box(t.encode(), n(fr, 2) + n(len(to), 2) + b''.join(n(x, 2) for x in to) + (iref_tail if t == 'cdsc' else b'')) for t, fr, to in refs)) if refs else b''
        ipco = box(b'ipco', b''.join(props))
        ipma = full(b'ipma', 0, n(len(items), 4) + b''.join(n(it['id'], 2) + bytes([len(it.get('props', []))]) + bytes(0x80 | (props.index(p) + 1) for p in it.get('props', [])) for it in items) + ipma_tail)
        idat = box(b'idat', idat_data) if idat_data else b''
        return full(b'meta', 0, hd + pitm + iinf + il + iref + box(b'iprp', ipco + ipma) + idat + meta_extra)
    ft = box(b'ftyp', ftyp); m0 = meta(0, 0); head = 16 if largesize else 8
    mdat_at = len(ft) + len(top_before) + len(m0) * (2 if two_meta else 1) + head
    m = meta(mdat_at, 0); assert len(m) == len(m0)
    body = b''.join(it['data'] for it in items if it.get('method', 0) != 1) + mdat_extra
    mdat = (struct.pack('>I', 1) + b'mdat' + struct.pack('>Q', 16 + len(body)) if largesize else struct.pack('>I', 0 if size0 else 8 + len(body)) + b'mdat') + body
    return ft + top_before + m + (m if two_meta else b'') + mdat + top_after + trailer

# ---------------------------------------------------------------------------------------------------- the photos

def exif_bytes(make, model, place=True):
    e = Image.Exif(); e[0x010F] = make; e[0x0110] = model; e[0x0132] = '2026:12:24 10:11:12'
    if place: e[0x8825] = {1: 'N', 2: (0.0, 30.0, 0.0), 3: 'W', 4: (0.0, 30.0, 0.0)}          # the open sea, made up
    return struct.pack('>I', 6) + e.tobytes()

XMP_PLACE = b'<?xpacket begin="" id="x"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF><rdf:Description exif:GPSLatitude="0,30.0N" exif:GPSLongitude="0,30.0W" photoshop:City="Madeupton"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>'

def picture(w, h, seed):
    im = Image.new('RGB', (w, h), (seed * 7 % 256, 90, 200))
    for x in range(w): im.putpixel((x, (x * seed) % h), (x * 4 % 256, seed % 256, 255 - x * 3 % 256))
    return im

def ispe(w, h): return full(b'ispe', 0, n(w, 4) + n(h, 4))

def sps_says(props, w, h, second=False):
    """The properties with the SPS in hvcC changed to say w by h, and no cut of its own (no decoder ever reads it: only shownSize); with second, the
    first SPS stays and one that says w by h comes after it."""
    def bits(b): return ''.join(f'{x:08b}' for x in b)
    def ue(v): v += 1; return '0' * (v.bit_length() - 1) + f'{v:b}'
    def resize(nal):
        raw, z = bytearray(), 0
        for x in nal[2:]:
            if z >= 2 and x == 3: z = 0; continue
            raw.append(x); z = z + 1 if x == 0 else 0
        b, at = bits(raw), 0
        def read_ue():
            nonlocal at; k = 0
            while b[at] == '0': k += 1; at += 1
            v = int(b[at:at + k + 1], 2) - 1; at += k + 1; return v
        subs = int(b[4:7], 2); at = 8 + 96
        has = [(b[at + 2 * i] == '1', b[at + 2 * i + 1] == '1') for i in range(subs)]; at += 2 * subs + (2 * (8 - subs) if subs else 0)
        at += sum((88 if pr else 0) + (8 if lv else 0) for pr, lv in has)
        read_ue(); chroma = read_ue()
        if chroma == 3: at += 1
        head = b[:at]; read_ue(); read_ue()
        if b[at] == '1': at += 1; [read_ue() for _ in range(4)]
        else: at += 1
        out = head + ue(w) + ue(h) + '0' + b[at:]
        out += '0' * (-len(out) % 8); data = bytes(int(out[i:i + 8], 2) for i in range(0, len(out), 8)).rstrip(b'\0')
        esc, z = bytearray(nal[:2]), 0
        for x in data:
            if z >= 2 and x <= 3: esc.append(3); z = 0
            esc.append(x); z = z + 1 if x == 0 else 0
        return bytes(esc)
    def hvcc(p):
        d = bytearray(p[8:22 + 8]); q = 8 + 22; arrays = p[q]; d.append(arrays); q += 1
        for _ in range(arrays):
            t, cnt = p[q] & 63, int.from_bytes(p[q + 1:q + 3], 'big'); d += p[q:q + 1] + n(cnt + (1 if t == 33 and second else 0), 2); q += 3
            for _ in range(cnt):
                ln = int.from_bytes(p[q:q + 2], 'big'); nal = p[q + 2:q + 2 + ln]; q += 2 + ln
                if t == 33 and second: d += n(len(nal), 2) + nal
                if t == 33: nal = resize(nal)
                d += n(len(nal), 2) + nal
        return box(b'hvcC', bytes(d))
    return [hvcc(p) if p[4:8] == b'hvcC' else p for p in props]

def make(out):
    out = Path(out); out.mkdir(parents=True, exist_ok=True); cases = {}
    main, thumb, tile = coded(picture(64, 48, 3)), coded(picture(16, 12, 5)), coded(picture(32, 48, 9))
    rgba = picture(64, 48, 3).convert('RGBA'); rgba.putalpha(140); alpha = coded(rgba)
    EX, XM = exif_bytes('MadeUpPhone', 'MU Phone 15'), XMP_PLACE
    def base_items(): return [{'id': 1, 'type': 'hvc1', 'data': main['data'], 'props': main['props']}, {'id': 2, 'type': 'Exif', 'data': EX}, {'id': 3, 'type': 'mime', 'mime': 'application/rdf+xml', 'data': XM}]
    REFS = [('cdsc', 2, [1]), ('cdsc', 3, [1])]
    def put(name, data, want, **more): (out / name).write_bytes(data); cases[name] = {'want': want, **more}
    # valid: cleaned
    put('heic-simple.heic', build(base_items(), REFS, 1), 'clean')
    put('heic-iloc1.heic', build(base_items(), REFS, 1, iloc=1, off=8, ln=8, base=8, idx=4, use_base=True), 'clean')
    put('heic-iloc2.heic', build(base_items(), REFS, 1, iloc=2, off=4, ln=8, base=4, use_base=True), 'clean')
    put('heic-split.heic', build([{**i, 'split': 3} for i in base_items()], REFS, 1), 'clean')
    put('heic-largesize.heic', build(base_items(), REFS, 1, largesize=True), 'clean')
    put('heic-size0.heic', build(base_items(), REFS, 1, size0=True), 'clean')
    put('heic-free.heic', build(base_items(), REFS, 1, top_before=box(b'free', b'\0' * 20)), 'clean')
    put('heic-trailer.heic', build(base_items(), REFS, 1, trailer=b'MadeUpTrailer' * 8), 'clean', cut=len(b'MadeUpTrailer' * 8))
    put('heic-exif-only.heic', build(base_items()[:2], REFS[:1], 1), 'clean')
    put('heic-nothing.heic', build(base_items()[:1], [], 1), 'same')
    desc = bytes([0, 0, 0, 1]) + n(64, 2) + n(48, 2)          # a grid of one row, two columns, 64 by 48
    grid = [{'id': 1, 'type': 'grid', 'data': desc, 'props': [ispe(64, 48)], 'method': 1}, {'id': 4, 'type': 'hvc1', 'data': tile['data'], 'props': tile['props'], 'hidden': True}, {'id': 5, 'type': 'hvc1', 'data': tile['data'], 'props': tile['props'], 'hidden': True}] + base_items()[1:]
    put('heic-grid.heic', build(grid, [('dimg', 1, [4, 5])] + REFS, 1, iloc=1), 'clean')
    put('heic-alpha.heic', build([{'id': 1, 'type': 'hvc1', 'data': alpha['data'], 'props': alpha['props']}, {'id': 6, 'type': 'hvc1', 'data': alpha['alpha']['data'], 'props': alpha['alpha']['props']}] + base_items()[1:], [('auxl', 6, [1])] + REFS, 1), 'clean')
    depth_props = [p.replace(b'urn:mpeg:hevc:2015:auxid:1', b'urn:mpeg:hevc:2015:auxid:2') for p in alpha['alpha']['props']]
    put('heic-depth.heic', build(base_items() + [{'id': 6, 'type': 'hvc1', 'data': alpha['alpha']['data'], 'props': depth_props}], [('auxl', 6, [1])] + REFS, 1), 'clean')
    thumb_item = {'id': 7, 'type': 'hvc1', 'data': thumb['data'], 'props': thumb['props']}
    put('heic-thumb.heic', build(base_items() + [thumb_item], [('thmb', 7, [1])] + REFS, 1), 'clean', preview=True)
    plain_exif = Image.Exif(); plain_exif[0x0112] = 1; plain_exif = struct.pack('>I', 6) + plain_exif.tobytes()          # only which way is up: says nothing
    put('heic-thumb-only.heic', build([base_items()[0], thumb_item], [('thmb', 7, [1])], 1), 'same', preview=True)
    put('heic-thumb-plain-exif.heic', build([base_items()[0], {'id': 2, 'type': 'Exif', 'data': plain_exif}, thumb_item], [('thmb', 7, [1]), ('cdsc', 2, [1])], 1), 'clean', preview=True, nothing=True)
    put('heic-thumb-exif.heic', build(base_items() + [thumb_item, {'id': 8, 'type': 'Exif', 'data': exif_bytes('MadeUpPhone', 'MU Phone 15')}], [('thmb', 7, [1]), ('cdsc', 8, [7])] + REFS, 1), 'clean', preview=True)
    # an auxiliary picture whose XMP holds only names of a made-up technical namespace (the keep-list is given by the test), and its own Exif
    AUX = b'<?xpacket begin="\xef\xbb\xbf" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:mua="http://ns.example.invalid/made-up-aux/1.0/" mua:Version="1.0"><mua:Headroom>2.5</mua:Headroom></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>'
    put('heic-aux-technical.heic', build(base_items() + [{'id': 6, 'type': 'hvc1', 'data': alpha['alpha']['data'], 'props': depth_props}, {'id': 10, 'type': 'mime', 'mime': 'application/rdf+xml', 'data': AUX}, {'id': 11, 'type': 'Exif', 'data': exif_bytes('MadeUpPhone', 'MU Phone 15')}], [('auxl', 6, [1]), ('cdsc', 10, [6]), ('cdsc', 11, [6])] + REFS, 1), 'unchanged', why='auxiliary', say='cannot', withKeep='clean', auxXmp=AUX.decode('utf-8'))
    # round 82: data that no item points to is zeroed; properties, names and groups by a keep-list
    put('heic-free-exif.heic', build(base_items(), REFS, 1, top_before=box(b'free', EX)), 'clean', zeroed=True)
    put('heic-orphan.heic', build(base_items(), REFS, 1, mdat_extra=EX + XM), 'clean', zeroed=True)
    put('heic-meta-free.heic', build(base_items(), REFS, 1, meta_extra=box(b'skip', EX)), 'clean', zeroed=True)
    put('heic-orphan-only.heic', build(base_items()[:1], [], 1, mdat_extra=EX), 'clean', zeroed=True)
    put('heic-hdlr-name.heic', build(base_items(), REFS, 1, hdlr_name=b'Picture handler'), 'clean')
    put('heic-mime-coding.heic', build(base_items()[:2] + [{**base_items()[2], 'tail': b'\0'}], REFS, 1), 'clean')
    put('heic-turned.heic', build([{**base_items()[0], 'props': main['props'] + [box(b'irot', bytes([1]))]}] + base_items()[1:], REFS, 1), 'clean', shown=[48, 64])          # a quarter turn: shown 48 wide, 64 high
    put('heic-mirror.heic', build([{**base_items()[0], 'props': main['props'] + [box(b'imir', bytes([0]))]}] + base_items()[1:], REFS, 1), 'jpeg-test')          # for #461: kept out of the cases above
    put('heic-half.heic', build([{**base_items()[0], 'props': main['props'] + [box(b'irot', bytes([2]))]}] + base_items()[1:], REFS, 1), 'jpeg-test')
    put('heic-huge.heic', build([{**base_items()[0], 'props': sps_says([p if p[4:8] != b'ispe' else ispe(8064, 6048) for p in main['props'] if p[4:8] != b'clap'], 8064, 6048)}] + base_items()[1:], REFS, 1), 'jpeg-test')          # says 48 MP
    # sizes read before any decode (security round 105): kept out of the cases above
    put('heic-claims-huge.heic', build([{**base_items()[0], 'props': sps_says([p if p[4:8] != b'ispe' else ispe(60000, 60000) for p in main['props'] if p[4:8] != b'clap'], 60000, 60000)}] + base_items()[1:], REFS, 1), 'size-test')
    # the SPS in hvcC is what a decoder uses: one that says more than ispe, and a picture with no hvcC (security, issue 467)
    put('heic-sps-larger.heic', build([{**base_items()[0], 'props': sps_says(main['props'], 16384, 16384)}] + base_items()[1:], REFS, 1), 'size-test')
    put('heic-sps-second.heic', build([{**base_items()[0], 'props': sps_says(main['props'], 16384, 16384, second=True)}] + base_items()[1:], REFS, 1), 'size-test')          # round 113: a second SPS that says more
    put('heic-no-hvcc.heic', build([{**base_items()[0], 'props': [p for p in main['props'] if p[4:8] != b'hvcC']}] + base_items()[1:], REFS, 1), 'size-test')
    tall = [{**g, 'props': sps_says(g['props'], 32, 4096)} if g['id'] == 5 else g for g in grid]
    put('heic-grid-sps.heic', build(tall, [('dimg', 1, [4, 5])] + REFS, 1, iloc=1), 'size-test')
    many = bytes([0, 0, 255, 255]) + n(64, 2) + n(48, 2)          # says 256 by 256 tiles, and points to two
    put('heic-grid-many.heic', build([{**grid[0], 'data': many}] + grid[1:], [('dimg', 1, [4, 5])] + REFS, 1, iloc=1), 'size-test')
    large = bytes([0, 1, 0, 1]) + n(60000, 4) + n(60000, 4)          # a small ispe, and a grid that says 60,000 by 60,000
    put('heic-grid-large.heic', build([{**grid[0], 'data': large}] + grid[1:], [('dimg', 1, [4, 5])] + REFS, 1, iloc=1), 'size-test')
    # and from round 109: a second tile that says another size than the first; and 10,000 entries of iloc with 65,535 extents of no bytes each, the grid's own last
    odd = [{**g, 'props': [p if p[4:8] != b'ispe' else ispe(60000, 60000) for p in g['props']]} if g['id'] == 5 else g for g in grid]
    put('heic-grid-odd.heic', build(odd, [('dimg', 1, [4, 5])] + REFS, 1, iloc=1), 'size-test')
    slow = build(grid, [('dimg', 1, [4, 5])] + REFS, 1, iloc=1); i, k = slow.index(b'iloc') - 4, slow.index(b'meta') - 4; was = int.from_bytes(slow[i:i + 4], 'big')
    many = full(b'iloc', 1, bytes([0, 0]) + n(10001, 2) + (n(9, 2) + n(0, 4) + n(65535, 2)) * 10000 + n(1, 2) + n(0, 4) + n(1, 2))
    put('heic-iloc-slow.heic', slow[:k] + n(int.from_bytes(slow[k:k + 4], 'big') + len(many) - was, 4) + slow[k + 4:i] + many + slow[i + was:], 'size-test')
    put('heic-plain-name.heic', build([{**base_items()[0], 'name': 'Primary image'}] + base_items()[1:], REFS, 1), 'clean')
    # unchanged: odd, or data that we cannot read
    def hostile(name, why, say='odd', **opt): put(name, build(opt.pop('items', base_items()), opt.pop('refs', REFS), 1, **opt), 'unchanged', why=why, say=say)
    def exif_patch(f): return lambda it, ext, b0: f(ext, b0) if it['type'] == 'Exif' else ext
    hostile('heic-bad-overlap.heic', 'overlapping', patch=lambda it, ext, b0: [[ext[0][0] - 10, ext[0][1]]] if it['type'] == 'Exif' else ext)
    hostile('heic-bad-overlap-thumb.heic', 'overlapping', items=base_items() + [thumb_item, {'id': 8, 'type': 'Exif', 'data': b'\0\0\0\0' + b'\0' * 30}], refs=[('thmb', 7, [1]), ('cdsc', 8, [7])] + REFS, patch=lambda it, ext, b0: [[ext[0][0] - 20, ext[0][1]]] if it['id'] == 8 else ext)
    hostile('heic-bad-method1.heic', 'Exif or XMP in idat', items=[{**i, 'method': 1} if i['type'] == 'Exif' else i for i in base_items()], iloc=1)
    hostile('heic-bad-method2.heic', 'construction_method 2', items=[{**i, 'method': 2} if i['type'] == 'Exif' else i for i in base_items()], iloc=1)
    hostile('heic-bad-past-end.heic', 'an extent outside the file', patch=exif_patch(lambda ext, b0: [[ext[0][0] + 100000, ext[0][1]]]))
    hostile('heic-bad-zero.heic', 'a length of 0', patch=exif_patch(lambda ext, b0: [[ext[0][0], 0]]))
    hostile('heic-bad-huge.heic', 'a number above 2^53', off=8, patch=exif_patch(lambda ext, b0: [[2 ** 60, ext[0][1]]]))
    hostile('heic-bad-outside.heic', 'outside an mdat', patch=exif_patch(lambda ext, b0: [[0, 20]]))
    hostile('heic-bad-hdlr.heic', 'not a picture handler', hdlr=b'vide')
    hostile('heic-bad-two-meta.heic', 'more than one meta', two_meta=True)
    hostile('heic-bad-uuid.heic', 'a box uuid', say='cannot', top_after=box(b'uuid', b'\x11' * 16 + b'MadeUp'))
    hostile('heic-bad-moov.heic', 'a box moov', say='kind', top_after=box(b'moov', b'\0' * 8))
    hostile('heic-bad-mime.heic', 'a mime item', say='cannot', items=base_items() + [{'id': 9, 'type': 'mime', 'mime': 'text/plain', 'data': b'made up'}])
    hostile('heic-bad-unknown.heic', 'an item', say='cannot', items=base_items() + [{'id': 9, 'type': 'mkr1', 'data': b'made-up maker data'}])
    hostile('heic-bad-protected.heic', 'a protected item', say='cannot', items=[{**i, 'protection': 1} if i['type'] == 'Exif' else i for i in base_items()])
    hostile('heic-bad-dimg.heic', 'as a target of dimg', refs=[('dimg', 1, [2])] + REFS)
    hostile('heic-bad-auxl.heic', 'as a target of auxl', refs=[('auxl', 1, [3])] + REFS)
    hostile('heic-bad-loop.heic', 'a loop in dimg', items=grid, refs=[('dimg', 1, [4, 5]), ('dimg', 4, [1])] + REFS, iloc=1)
    hostile('heic-bad-ref.heic', 'a data reference', items=[{**i, 'ref': 1} if i['type'] == 'Exif' else i for i in base_items()])
    hostile('heic-bad-infe1.heic', 'item info before version 2', infe_version=1)
    hostile('heic-bad-aux-xmp.heic', 'auxiliary', say='cannot', items=base_items() + [{'id': 6, 'type': 'hvc1', 'data': alpha['alpha']['data'], 'props': depth_props}, {'id': 10, 'type': 'mime', 'mime': 'application/rdf+xml', 'data': XM}], refs=[('auxl', 6, [1]), ('cdsc', 10, [6])] + REFS)
    hostile('heic-bad-trailer-used.heic', 'behind the last box', trailer=b'X' * 1024, patch=exif_patch(lambda ext, b0: [[ext[0][0] + len(EX) + len(XM) + 8, ext[0][1]]]))
    hostile('heic-bad-avif.heic', 'the brand avif', say='kind', ftyp=b'avif\0\0\0\0mif1avif')
    hostile('heic-bad-sequence.heic', 'the brand msf1', say='kind', ftyp=b'msf1\0\0\0\0msf1heic')
    hostile('heic-bad-sizes.heic', 'iloc sizes', off=2)
    hostile('heic-bad-many.heic', 'too many', items=base_items() + [{'id': 100 + i, 'type': 'iden', 'data': b'\0'} for i in range(4100)], iloc=2)
    udes = full(b'udes', 0, b'en-GB\0' + b'Holiday in Madeupton\0' + b'made-up words\0' + b'\0')
    hostile('heic-bad-udes.heic', 'a property udes', say='cannot', items=[{**base_items()[0], 'props': main['props'] + [udes]}] + base_items()[1:])
    hostile('heic-bad-name.heic', 'a name on the item hvc1', say='cannot', items=[{**base_items()[0], 'name': 'At Madeupton, made up'}] + base_items()[1:])
    hostile('heic-bad-long-name.heic', 'a name on the item Exif', say='cannot', items=[base_items()[0], {**base_items()[1], 'name': 'x' * 40}, base_items()[2]])
    hostile('heic-bad-group.heic', 'a group xmad', say='cannot', meta_extra=box(b'grpl', full(b'xmad', 0, n(1, 4) + n(1, 4) + n(1, 4))))
    hostile('heic-bad-hdlr-name.heic', 'a name in hdlr', say='cannot', hdlr_name=b'At Madeupton, by a made-up person')
    hostile('heic-bad-hdlr-slack.heic', 'bytes after the name in hdlr', say='cannot', meta_extra=b'', hdlr_name=b'\0Madeupton')
    hostile('heic-bad-infe-slack.heic', 'bytes after the fields of the item Exif', say='cannot', items=[base_items()[0], {**base_items()[1], 'tail': b'Madeupton'}, base_items()[2]])
    hostile('heic-bad-mime-slack.heic', 'a content encoding on the item mime', say='cannot', items=base_items()[:2] + [{**base_items()[2], 'tail': b'At Madeupton\0'}])
    hostile('heic-bad-iloc-slack.heic', 'bytes after the entries of iloc', say='cannot', iloc_tail=b'Madeupton')
    hostile('heic-bad-iref-slack.heic', 'bytes after the entries of a reference cdsc', say='cannot', iref_tail=b'Madeupton')
    hostile('heic-bad-ipma-slack.heic', 'bytes after the entries of ipma', say='cannot', ipma_tail=b'Madeupton')
    (out / 'heic-cases.json').write_text(json.dumps(cases, indent=1))
    return cases

# ---------------------------------------------------------------------------------------------------- the check

def check(a, b):
    A, B = Path(a).read_bytes(), Path(b).read_bytes(); out = {}
    def pictures(d):
        f = pillow_heif.open_heif(io.BytesIO(d), convert_hdr_to_8bit=True); got = []
        for im in f: got.append(im.to_pillow().tobytes()); got += [x.to_pillow().tobytes() for x in im.info.get('depth_images', [])]
        return got, f.info.get('exif') or b'', f.info.get('xmp') or b''
    try: pa, ea, xa = pictures(A); pb, eb, xb = pictures(B); out['opens'] = True; out['samePictures'] = pa == pb
    except Exception as e: out['opens'] = False; out['error'] = str(e); return out
    ex = Image.Exif()
    if eb:
        try: ex.load(eb[eb.find(b'II*') if b'II*' in eb else 0:])
        except Exception: pass
    out['exifLeft'] = {'gps': len(ex.get_ifd(0x8825)) if eb else 0, 'make': ex.get(0x010F), 'time': ex.get(0x0132)}
    out['xmpLeft'] = bool(xb and xb.strip(b' \0').count(b'GPS'))
    items, _, _ = parse(A); blanked = [e for it in items.values() if it['type'] in ('Exif', 'mime') for e in it['extents']]
    diff = [i for i in range(min(len(A), len(B))) if A[i] != B[i]]
    pictures_at = [e for it in items.values() if it['type'] not in ('Exif', 'mime') for e in it['extents']]          # a byte of a picture never changes
    out['outside'] = [i for i in diff if not any(s <= i < e for s, e in blanked) and not (B[i] == 0 and not any(s <= i < e for s, e in pictures_at))][:10]
    out['pictureBytes'] = [i for i in diff if any(s <= i < e for s, e in pictures_at)][:10]
    out['sizes'] = [len(A), len(B)]
    def entries(d):          # the number of tags in IFD0 of every Exif item, read by Pillow
        e = Image.Exif(); t = d[4 + int.from_bytes(d[:4], 'big'):]; e.load(t); return len(e)
    itemsB, _, _ = parse(B); out['exifItems'] = [entries(data_of(B, it)) for it in itemsB.values() if it['type'] == 'Exif']
    return out

if __name__ == '__main__':
    if sys.argv[1] == 'make': print(len(make(sys.argv[2])), 'HEIC photos')
    else: print(json.dumps(check(sys.argv[2], sys.argv[3])))

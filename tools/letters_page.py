#!/usr/bin/env python3
"""letters_page.py: the pictures of /learn/letters/, from website/data/letters.json, and what is wrong with that list (Issues__Send #571).

The pictures and the PDF are in the public vault of the media centre. The first two pictures and the card to open are on the site: the page has something to show before a server is asked, and while the vault opens (6 seconds, tried on 27 December)."""
import html, json
from pathlib import Path
import media
ROOT = Path(__file__).resolve().parents[1]

def load(root=ROOT): return json.loads((root / 'website/data/letters.json').read_text(encoding='utf-8'))

def problems(data, root=ROOT):
    """A sentence for everything that is wrong with the list."""
    out, pages, pdf = [], data['pages'], data['pdf']; every = [*pages, *pdf['parts']]
    for n, p in enumerate(pages, 1):
        out += [f'picture {n} has no {k}' for k in ('kicker', 'title', 'text', 'alt') if not p.get(k)]
        if not p['file'].endswith(f'/{n:02}.webp'): out.append(f'picture {n} is not in its place')
    if len({p['file'] for p in every}) != len(every): out.append('a file is there twice')
    if any(len(p['sha256']) != 64 for p in [*every, pdf]): out.append('a file has no SHA-256')
    if sum(p['bytes'] for p in pdf['parts']) != pdf['bytes']: out.append('the parts of the PDF are not as large as the PDF')
    if 'sgit_public_read_' not in data['key']: out.append('the key is not a read key')
    out += [f'website/assets/letters/{f} is missing' for f in ('01.webp', '02.webp', 'open-this-one.webp') if not (root / 'website/assets/letters' / f).exists()]
    return [f'letters: {x}' for x in out]

def page(data):
    e, n, pdf = html.escape, len(data['pages']), data['pdf']
    def one(i, p):
        pic = f'<img src="/assets/letters/{i:02}.webp" width="864" height="1080" alt="{e(p["alt"])}">' if i <= 2 else ''
        return f'''<li class="l-one"><div class="l-pic" data-file="{e(p['file'])}" data-alt="{e(p['alt'])}">{pic}</div>
<div class="l-words"><p class="l-kicker">{e(p['kicker'])}</p><h2>{e(p['title'])}</h2><p>{e(p['text'])}</p></div></li>'''
    sums = {p['file']: p['sha256'] for p in [*data['pages'], *pdf['parts']]}
    return f'''<section id="letters" class="l-show" aria-label="How it works, in {n} pictures" data-key="{e(data['key'])}" data-sums="{e(json.dumps(sums, separators=(',', ':')))}">
<div class="l-strip" id="strip" tabindex="0" role="group" aria-label="{n} pictures. Slide sideways, or use the arrow keys"><ol>
{chr(10).join(one(i, p) for i, p in enumerate(data['pages'], 1))}
</ol></div>
<div class="l-row" id="moves" hidden><button type="button" class="h-btn h-btn--two" id="back">Back</button><p id="at" role="status">1 of {n}</p><button type="button" class="h-btn" id="next">Next</button></div>
<div class="l-row l-wrong"><p class="l-says" id="says" role="status"></p><button type="button" class="h-btn h-btn--two" id="again" hidden>Try this picture again</button></div>
<p class="l-pdf"><button type="button" class="h-btn h-btn--two" id="pdf" data-parts="{e(' '.join(p['file'] for p in pdf['parts']))}" data-as="{e(pdf['name'])}">Download as a PDF <small>{media.size(pdf['bytes'])}</small></button></p>
<p class="l-says" id="pdf-says" role="status"></p>
</section>'''

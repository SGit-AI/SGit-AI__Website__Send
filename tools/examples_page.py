#!/usr/bin/env python3
"""examples_page.py: the cards of /examples/, from website/data/examples.json, and what is wrong with that list (Issues__Send #493).

The pictures are in a public vault, because each is 2.6 MB. tools/examples/make.mjs makes them and the list; tools/examples/check.mjs asks the real vault, every day."""
import html, json, re
from pathlib import Path
import media
ROOT = Path(__file__).resolve().parents[1]
ALT = {'photo': 'Houses and boats at a harbour in the evening', 'gallery': 'A gallery: a train on a bridge, a harbour', 'notes': 'A page of notes with a table of six days', 'table': 'A table with days, tickets and prices', 'folder': 'A folder with folders in it',
       'drawing': 'A map with a lake, a station and a harbour', 'film': 'A film of a harbour, ready to play', 'sound': 'A player for a sound', 'contract': 'A contract with four points'}

def load(root=ROOT): return json.loads((root / 'website/data/examples.json').read_text(encoding='utf-8'))

def problems(data, root=ROOT):
    """A sentence for everything that is wrong with the list."""
    out, js, ids = [], (root / 'website/assets/app/example-list.js').read_text(encoding='utf-8'), [e['id'] for e in data['examples']]
    if f"'{data['key']}'" not in js: out.append('example-list.js has another vault than examples.json')
    if dict(re.findall(r"^    (\w+): '([0-9a-f]{64})',$", js, re.M)) != {e['id']: e['sha256'] for e in data['examples']}: out.append('example-list.js and examples.json do not name the same pictures')
    if len(set(ids)) != len(ids): out.append('an example is there twice')
    for i in ids:
        if i not in ALT: out.append(f'{i}: no words for people who cannot see it, in tools/examples_page.py')
    files, said = set(ids), {m['id'] for m in data['messages'] + data['closed']}; have = {f.stem for f in (root / 'website/assets/examples').glob('*.webp')}; want = files | said | {f'send-example-{i}' for i in files}
    if have != want: out.append(f'website/assets/examples: {", ".join(sorted(have ^ want))} is missing, or no example uses it')
    if f"MESSAGES = {json.dumps([m['id'] for m in data['messages']])}".replace('"', "'") not in js: out.append('example-list.js and examples.json do not name the same messages')
    if f"CLOSED = {json.dumps([m['id'] for m in data['closed']])}".replace('"', "'") not in js: out.append('example-list.js and examples.json do not name the same closed ones')
    if files & said: out.append('a file and a message have the same name')
    return [f'examples: {x}' for x in out]

def page(data):
    e = html.escape
    def message(x, n):
        return f'''<li class="m-one" id="x-{x['id']}"><a class="x-art" href="/open/?example={x['id']}" tabindex="-1"><img src="/assets/examples/{x['id']}.webp" width="720" height="900" alt="A picture from Send: A secret for you, {e(x['says'][0].lower() + x['says'][1:])}"{' loading="lazy"' if n > 3 else ''}></a>
<div class="x-words"><h3>{e(x['title'])}</h3><p>{e(x['says'])}</p>
<p class="x-row"><a class="h-btn" href="/open/?example={x['id']}" aria-label="Open it here: {e(x['title'])}">Open it here</a> <a class="m-get" href="/assets/examples/{x['id']}.webp" download="send-{x['id']}.webp" aria-label="Download the picture: {e(x['title'])}, {media.size(x['picture'])}">Download</a></p></div></li>'''
    def one(x):
        return f'''<li class="m-one" id="x-{x['id']}"><div class="x-two"><a class="x-art" href="/open/?example={x['id']}" tabindex="-1"><img src="/assets/examples/send-example-{x['id']}.webp" width="420" height="560" alt="A picture from Send: A file for you, {media.size(x['bytes'])}. {e(x['title'])}." loading="lazy"></a><img class="x-look" src="/assets/examples/{x['id']}.webp" width="640" height="480" alt="What is in it. {e(ALT[x['id']])}." loading="lazy" draggable="false"></div>
<div class="x-words"><h3>{e(x['title'])}</h3><p>{e(x['says'])}</p><p class="x-in">Inside: {e(x['file'])}, {media.size(x['bytes'])}.</p>
<p class="x-row"><a class="h-btn" href="/open/?example={x['id']}" aria-label="Open it here: {e(x['title'])}">Open it here</a> <button type="button" class="m-get" data-get="/{x['id']}.png" data-as="send-{x['id']}.png" aria-label="Download the picture: {e(x['title'])}, {media.size(x['picture'])}">Download <small>{media.size(x['picture'])}</small></button></p><p class="m-says" role="status"></p></div></li>'''
    def closed(x):
        return f'''<li class="m-one" id="x-{x['id']}"><a class="x-art" href="/open/?example={x['id']}" tabindex="-1"><img src="/assets/examples/{x['id']}.webp" width="720" height="900" alt="A picture from Send that does not open. {e(x['title'])}." loading="lazy"></a>
<div class="x-words"><h3>{e(x['title'])}</h3><p>{e(x['says'])}</p>
<p class="x-row"><a class="h-btn h-btn--two" href="/open/?example={x['id']}" aria-label="Try to open it: {e(x['title'])}">Try to open it</a></p></div></li>'''
    sums = json.dumps({f'/{x["id"]}.png': x['sha256'] for x in data['examples']}, separators=(',', ':'))
    return f'''<section class="x-part" id="files"><h2>A file, inside a picture</h2><p>A photo, a film, a whole folder. On the left is the picture that you send, on the right what your friend sees.</p>
<ul class="x-list" id="media" data-key="{e(data['key'])}" data-sums="{e(sums)}">
{chr(10).join(map(one, data['examples']))}
</ul></section>
<section class="x-part" id="messages"><h2>A password or a few words, inside a drawing</h2><p>Nothing is hidden behind the drawing: its small marks are the encrypted message. These seven are all the drawings that you can choose.</p>
<ul class="x-list x-list--4">
{chr(10).join(message(x, n) for n, x in enumerate(data['messages']))}
</ul></section>
<section class="x-part" id="closed"><h2>When it does not open</h2><p>These three stay closed. Try one, and see what the page says and what you can do.</p>
<ul class="x-list x-list--4">
{chr(10).join(map(closed, data['closed']))}
</ul></section>'''

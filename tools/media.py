#!/usr/bin/env python3
"""media.py: the page /admin/media/, from website/data/media.json, and what is wrong with that list (Issues__Send #501).

  python3 tools/media.py        says what is wrong. tools/check.py asks the same, so a line that is not complete stops the gate

The large files are in a public vault. tools/media-files.mjs writes down which files are there, and the gate looks in that list, because it uses no network."""
import html, json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
STATES = {'waiting': ('Waiting for you', 'Look at it, and copy your answer into your session with Claude. The newest answer is written on the issue, and then this page shows it.'),
          'approved': ('Approved', 'You said yes. It may be used.'), 'posted': ('Posted', 'It is out, with the place and the day.'), 'old': ('Old, do not use', 'Kept to compare. Each one says why.')}
EMPTY = {'waiting': 'Nothing waits for you.', 'approved': 'Nothing yet, but for the brand above. What you say yes to comes here.', 'posted': 'Nothing is posted yet.', 'old': 'Nothing.'}
KINDS = {'film': 'Films', 'animation': 'Animations', 'carousel': 'Carousels', 'picture': 'Pictures', 'logo': 'Logo'}
NEEDS = ('id', 'kind', 'state', 'version', 'date', 'title', 'for', 'by', 'licence', 'issue', 'about')
AI = re.compile(r'\bAI\b')

def load(root=ROOT):
    read = lambda name: json.loads((root / 'website' / 'data' / name).read_text(encoding='utf-8'))
    return read('media.json'), read('media-files.json')['files']

def files_of(i): return [f['file'] for k in ('play', 'get', 'pictures') for f in i.get(k, [])] + i.get('show', [])

def problems(data, files, root=ROOT):
    """A sentence for everything that is wrong with the list."""
    out, seen = [], set()
    for i in data['items']:
        at = f"media.json, {i.get('id', 'a piece with no id')}"; say = lambda what: out.append(f'{at}: {what}')
        for k in NEEDS:
            if not i.get(k): say(f'no {k}')
        if i.get('id') in seen or not re.fullmatch(r'[a-z0-9-]+', str(i.get('id'))): say('the id is there twice, or it is not small letters, digits and hyphens')
        seen.add(i.get('id'))
        if not re.fullmatch(r'\d{1,5}', str(i.get('issue'))): say('the issue is a number')
        for u in ([i['open']] if i.get('open') else []) + i.get('used', []):
            if not re.match(r'https://|/(?!/)', str(u.get('href'))): say('a link begins with https:// or with one /')
        if i.get('state') not in STATES: say(f"the state is one of {', '.join(STATES)}")
        if i.get('kind') not in KINDS: say(f"the kind is one of {', '.join(KINDS)}")
        if not re.fullmatch(r'20\d\d-\d\d-\d\d', str(i.get('date'))): say('the date is like 2026-12-26')
        if type(i.get('ai')) is not bool: say('ai is true or false: was it made with the help of AI?')
        elif i['ai'] and i.get('text') and not AI.search(i['text']): say('it was made with AI, and the text for the post does not say so')
        if i.get('state') == 'waiting' and not i.get('ask'): say('it waits for Dinis, and does not say what the question is')
        if i.get('state') == 'posted' and not i.get('used'): say('it is posted, and does not say where')
        if i.get('state') == 'old' and not i.get('out'): say('it is old, and does not say why')
        if i.get('state') in ('approved', 'posted') and i.get('out'): say('it is out of date, so it is old, or waits for a new yes')
        shown = i.get('pictures') or [i]
        for p in shown:
            if not p.get('preview') or not (root / 'website' / 'assets' / 'media' / p['preview']).is_file(): say(f"no small picture website/assets/media/{p.get('preview')}")
            if not p.get('alt'): say('the small picture has no words for people who cannot see it')
        if not files_of(i): say('there is nothing to see or to download')
        for f in files_of(i):
            if f not in files: say(f'{f} is not in the vault. Put it there, and run tools/media-files.mjs')
    used = {p['preview'] for i in data['items'] for p in i.get('pictures', [i]) if p.get('preview')}
    for f in sorted((root / 'website' / 'assets' / 'media').glob('*')):
        if f.name not in used: out.append(f'website/assets/media/{f.name}: no piece uses it')
    return out

def size(n): return f'{max(1, round(n / 1024))} KB' if n < 1000 * 1024 else f'{n / 1048576:.1f} MB'

def page(data, files):
    """The page, whole, so that it can be read with no script. assets/app/media.js gets the files, and copies."""
    e, items = html.escape, data['items']
    words = lambda xs: xs[0] if len(xs) == 1 else f"{', '.join(xs[:-1])} and {xs[-1]}"
    get = lambda f: f'<button type="button" class="m-get" data-get="{e(f["file"])}" data-as="{e(f.get("as") or f["file"].rsplit("/", 1)[-1])}">{e(f.get("label") or "Download")} <small>{size(files[f["file"]]["bytes"])}</small></button>'
    image = lambda p, lazy: f'<img src="/assets/media/{e(p["preview"])}" alt="{e(p["alt"])}"{" loading=" + chr(34) + "lazy" + chr(34) if lazy else ""}>'
    def one(i, n):
        name = f'{i["title"]} ({i["id"]}, version {i["version"]})'; out = [f'<article class="m-one" id="m-{i["id"]}" data-kind="{i["kind"]}">']
        if i.get('pictures'): out.append('<ul class="m-seven">' + ''.join(f'<li>{image(p, True)}<b>{e(p["name"])}</b>{get({**p, "label": "Download"})}</li>' for p in i['pictures']) + '</ul>')
        else: out.append(f'<div class="m-see">{image(i, n > 1)}</div>')
        out.append(f'<div class="m-words"><h3>{e(i["title"])}</h3>\n<p class="m-meta">{e(KINDS[i["kind"]].rstrip("s"))}{", " + e(i["length"]) if i.get("length") else ""}. For: {e(words(i["for"]))}.</p>')
        if i.get('ask'): out.append(f'<p class="m-ask">{e(i["ask"])}</p>')
        if i.get('out'): out.append(f'<p class="m-out"><b>Out of date.</b> {e(i["out"])}</p>')
        out.append(f'<p>{e(i["about"])}{" " + e(i["note"]) if i.get("note") else ""}</p>')
        see = [f'<button type="button" class="h-btn h-btn--two" data-play="{e(f["file"])}">Play, {e(f["label"])}</button>' for f in i.get('play', [])]
        if i.get('show'): see.append(f'<button type="button" class="h-btn h-btn--two" data-show="{e(" ".join(i["show"]))}">See {"both" if len(i["show"]) == 2 else f"all {len(i["show"])}"}, large</button>')
        if i.get('open'): see.append(f'<a class="h-btn h-btn--two" href="{e(i["open"]["href"])}">{e(i["open"]["title"])}</a>')
        if see: out.append(f'<p class="m-row">{" ".join(see)}</p>')
        out.append('<p class="m-says" role="status"></p>')
        yes = i.get('yes', 'Yes, use it')
        if i['state'] == 'waiting': out.append(f'<p class="m-row"><button type="button" class="h-btn" data-say="{e(name)}: {e(yes[0].lower() + yes[1:])}.">{e(yes)}</button> <button type="button" class="h-btn h-btn--two" data-say="{e(name)}: please change this: ">Change this</button></p>')
        if i.get('get') and i['state'] != 'old': out.append(f'<details{" open" if i.get("brand") else ""}><summary>Download</summary><p class="m-row">{" ".join(map(get, i["get"]))}</p></details>')
        if i.get('text') and i['state'] != 'old': out.append(f'<details><summary>Text for the post</summary><p id="t-{i["id"]}">{e(i["text"])}</p><p class="m-row"><button type="button" class="m-get" data-copy="t-{i["id"]}">Copy the text</button></p></details>')
        if i.get('used'): out.append('<p class="m-meta">Used on: ' + ', '.join(f'<a href="{e(u["href"])}">{e(u["title"])}</a>' + (f', {e(u["date"])}' if u.get('date') else '') for u in i['used']) + '.</p>')
        out.append(f'<p class="m-meta">Version {e(i["version"])}. Made by {e(i["by"])}{", with the help of AI" if i["ai"] else ""}. Licence: {e(i["licence"])}. <a href="https://github.com/SovereignWebsite/Issues__Send/issues/{e(str(i["issue"]))}">Issue {e(str(i["issue"]))}</a></p></div></article>')
        return '\n'.join(out)
    parts, jump = [], []
    def section(key, title, note, body, count):
        jump.append(f'<li><a href="#{key}">{e(title)} <b>{count}</b></a></li>'); parts.append(f'<section class="m-part" id="{key}"><h2>{e(title)}</h2><p>{e(note)}</p>\n{body}</section>')
    for s, (title, note) in STATES.items():
        of = [i for i in items if i['state'] == s and not i.get('brand')]
        section(s, title, note, '\n'.join(one(i, n) for n, i in enumerate(of)) or f'<p class="m-none">{e(EMPTY[s])}</p>', len(of))
        if s == 'waiting':
            brand = [i for i in items if i.get('brand')]
            colours = '<h3>The colours</h3><ul class="m-colours">' + ''.join(f'<li><svg viewBox="0 0 60 40" preserveAspectRatio="none" aria-hidden="true"><rect width="60" height="40" fill="{e(c["hex"])}"/></svg><b>{e(c["name"])}</b> <code id="c-{n}">{e(c["hex"])}</code><span>{e(c["for"])}</span><button type="button" class="m-get" data-copy="c-{n}">Copy</button></li>' for n, c in enumerate(data['colours'])) + '</ul>'
            later = (colours, brand)
    colours, brand = later
    section('brand', 'The brand', 'The logo, the colours and the drawings. All of it is in use, and you may use it.', '\n'.join(one(i, 9) for i in brand) + colours + '<p>To draw a new carousel in the same look: <a href="https://github.com/SovereignWebsite/Issues__Send/tree/dev/issues/send-187/work">the kit of issue 187</a>.</p>', len(brand))
    kinds = [k for k in KINDS if any(i['kind'] == k for i in items)]
    order = ['waiting', 'brand', 'approved', 'posted', 'old']; keys = [re.search(r'id="([\w-]+)"', p)[1] for p in parts]
    pick = lambda xs: '\n'.join(xs[keys.index(k)] for k in order)
    return f'''<nav class="m-jump" aria-label="The parts of this page"><ul>{pick(jump)}</ul></nav>
<div class="m-kinds" id="kinds" role="group" aria-label="Show only" hidden><button type="button" aria-pressed="true" data-only="">All</button> {" ".join(f'<button type="button" aria-pressed="false" data-only="{k}">{KINDS[k]}</button>' for k in kinds)}</div>
<div id="media" data-key="{e(data["vault"]["key"])}" data-sums="{e(json.dumps({f: files[f]["sha256"] for i in items for f in files_of(i)}, separators=(",", ":")))}">
{pick(parts)}
</div>'''

if __name__ == '__main__':
    wrong = problems(*load())
    print('\n'.join(wrong) or 'media.json: every piece is complete'); sys.exit(1 if wrong else 0)

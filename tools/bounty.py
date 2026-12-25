#!/usr/bin/env python3
"""bounty.py: who found what (website/data/findings.json), and /.well-known/security.txt (issue 318).

  python3 tools/bounty.py --check [<day>] [<folder>]    the gate runs this: the data, and the security.txt in <folder> (www/) by
                                                        RFC 9116, as it is on <day> (today). It fails 30 days before the file ends

security.txt is website/static/.well-known/security.txt. To renew it: look if each line is still right, and give Expires a new day,
less than a year away. sitekit.py puts the lists of this file in place of <!-- finders: team -->, <!-- finders: outside -->,
<!-- findings --> and <!-- finders: count -->.
"""
import datetime
import html
import json
import re
import sys

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'website' / 'data' / 'findings.json'
LEVELS = ['Critical', 'High', 'Medium', 'Low to medium', 'Low', 'Info']
KINDS = {'agent': 'an AI agent', 'person': 'a person'}
FINDER = {'id', 'name', 'kind', 'team', 'line', 'href'}
FINDING = {'id', 'found', 'severity', 'title', 'what', 'repair', 'version', 'finder', 'repaired_by', 'proof', 'checked', 'left'}
OPTIONAL = {'href', 'version', 'left'}
DAYS = 30                                                      # so long before its end the gate asks for a new one
PAGES = {'Canonical': '/.well-known/security.txt', 'Policy': '/learn/security/bounty/', 'Acknowledgments': '/learn/security/found/'}
ONCE = {'expires', 'preferred-languages'}                      # RFC 9116: these must not appear twice
KNOWN = {n.lower() for n in ('Acknowledgments', 'Canonical', 'Contact', 'Encryption', 'Expires', 'Hiring', 'Policy', 'Preferred-Languages')}


# ---------- the lists ----------

def read(): return json.loads(DATA.read_text(encoding='utf-8'))


def ranked(data, team):
    """The finders of our team, or those from outside, with what each found. Who found most stands first."""
    rows = [(f, [x for x in data['findings'] if x['finder'] == f['id']]) for f in data['finders'] if f['team'] is team]
    return sorted(rows, key=lambda r: (-len(r[1]), r[0]['name']))


def level(word, more=''): return f'<span class="b-level b-{word.split()[0].lower()}">{html.escape(word)}{more}</span>'


def who(f): return KINDS[f['kind']] + (' on our own team' if f['team'] else '')


def finders_html(data, team):
    out = []
    for f, found in ranked(data, team):
        e, of = html.escape, [(w, sum(x['severity'] == w for x in found)) for w in LEVELS]
        name = f'<a href="{e(f["href"])}">{e(f["name"])}</a>' if f.get('href') else e(f['name'])
        out.append(f'<article class="b-finder">\n<p class="b-count"><strong>{len(found)}</strong> <span>found and repaired</span></p>\n<div>\n<h3>{name}, <span class="b-kind">{who(f)}</span></h3>\n'
                   f'<p>{e(f["line"])}</p>\n<p class="b-levels">{" ".join(level(w, f": {n}") for w, n in of if n)}</p>\n</div>\n</article>')
    return '\n'.join(out)


def count_html(data):
    """The short form for the page with the invitation."""
    rows = [f'<li><span><b>{html.escape(f["name"])}</b>, <span class="b-kind">{who(f)}</span></span> <strong>{len(found)}</strong></li>' for team in (False, True) for f, found in ranked(data, team)]
    if not ranked(data, False): rows.append('<li class="b-you"><span><b>Your name</b>, <span class="b-kind">from outside our team</span></span> <strong>?</strong></li>')
    return '<ul class="b-board">\n' + '\n'.join(rows) + '\n</ul>'


def findings_html(data):
    e, finders, out = html.escape, {f['id']: f for f in data['finders']}, []
    for x in sorted(data['findings'], key=lambda x: (LEVELS.index(x['severity']), int(re.search(r'\d+$', x['id']).group(0)))):
        f, inside = finders[x['finder']], f' in <a href="/versions/">{e(x["version"])}</a>' if x.get('version') else ''
        left = f', a {e(x["left"])} part is left' if x.get('left') else ''
        out.append(f'<article class="b-found" id="{x["id"].lower()}">\n<h3>{e(x["title"])}</h3>\n<p class="b-line">{level(x["severity"])} <span class="b-id">{e(x["id"])}</span></p>\n'
                   f'<p>{e(x["what"])}</p>\n<p><strong>Repaired{inside}{left}.</strong> {e(x["repair"])}</p>\n'
                   f'<p class="b-who">Found by {e(f["name"])}, {who(f)}, on {day(x["found"])}. Repaired by {e(x["repaired_by"])}. '
                   f'Proof: <a href="{e(x["proof"])}">the report of {e(x["id"])}</a> and <a href="{e(x["checked"])}">the check of its repair</a>.</p>\n</article>')
    return '\n'.join(out)


def day(iso):
    d = datetime.date.fromisoformat(iso); return f'{d.day} {d:%B %Y}'


def put(body):
    """The lists in the place of their comments, on a page that asks for them."""
    if '<!-- find' not in body: return body
    data = read()
    for name, made in (('finders: outside', lambda: finders_html(data, False)), ('finders: team', lambda: finders_html(data, True)), ('finders: count', lambda: count_html(data)), ('findings', lambda: findings_html(data))):
        body = body.replace(f'<!-- {name} -->', made())
    # What stands between these two is only there while nobody from outside is on the list.
    return re.sub(r'<!-- while empty -->\n?(.*?)<!-- /while empty -->\n?', '' if ranked(data, False) else r'\1', body, flags=re.S)


# ---------- the checks ----------

def data_problems(data, versions):
    ids, finders = [x.get('id') for x in data['findings']], {f.get('id') for f in data['finders']}
    for f in data['finders']:
        if not FINDER - OPTIONAL <= set(f) <= FINDER: yield f"{f.get('id')}: a finder has the fields {sorted(FINDER)}"; continue
        if f['kind'] not in KINDS or f['team'] not in (True, False): yield f"{f['id']}: kind is agent or person, and team is true or false"
        if f['id'] not in {x.get('finder') for x in data['findings']}: yield f"{f['id']}: is a finder, and found nothing"
    if len(set(ids)) != len(ids): yield 'an id stands twice'
    for x in data['findings']:
        if not FINDING - OPTIONAL <= set(x) <= FINDING or not all(x.values()): yield f"{x.get('id')}: a finding has the fields {sorted(FINDING)}, each with something in it; only {sorted(OPTIONAL & FINDING)} can be left out"; continue
        if x['severity'] not in LEVELS or x.get('left', 'Low') not in LEVELS: yield f"{x['id']}: a level is one of {LEVELS}"
        if x['finder'] not in finders: yield f"{x['id']}: nobody has the id {x['finder']}"
        if 'version' in x and x['version'] not in versions: yield f"{x['id']}: there is no version {x['version']}"
        if not all(x[k].startswith('https://') for k in ('proof', 'checked')): yield f"{x['id']}: proof and checked are https links"
        try: datetime.date.fromisoformat(x['found'])
        except ValueError: yield f"{x['id']}: found is a day, as 2026-12-22"


def txt_problems(raw, host, today):
    """What is wrong with the bytes of a security.txt, by RFC 9116 and by what this site needs."""
    try: text = raw.decode('utf-8')
    except UnicodeDecodeError: yield 'is not UTF-8'; return
    got = {}
    for n, line in enumerate(text.splitlines(), 1):
        if not line.strip() or line.startswith('#'): continue
        m = re.fullmatch(r'([A-Za-z][A-Za-z-]*): (\S.*)', line)
        if not m: yield f'line {n} is not a comment and not "Name: value"'; continue
        if m.group(1).lower() not in KNOWN: yield f'line {n}: {m.group(1)} is not a field of RFC 9116'
        got.setdefault(m.group(1).lower(), []).append(m.group(2).strip())
    if text and not text.endswith('\n'): yield 'the last line has no end'
    for name in ('Contact', 'Expires', 'Preferred-Languages', *PAGES):
        if name.lower() not in got: yield f'no {name}'
    for name in ONCE:
        if len(got.get(name, [])) > 1: yield f'{name} stands more than once'
    for c in got.get('contact', []):
        if not re.fullmatch(r'mailto:[^@\s]+@[^@\s]+\.[^@\s]+|https://\S+|tel:\+[\d-]+', c): yield f'Contact: {c} is not a mailto:, https: or tel: address'
    for name, path in PAGES.items():
        if name.lower() in got and host + path not in got[name.lower()]: yield f'{name} is not {host + path}'
    for tag in (t.strip() for t in ','.join(got.get('preferred-languages', [])).split(',')):
        if 'preferred-languages' in got and not re.fullmatch(r'[a-z]{2,3}(-[A-Za-z0-9]{2,8})*', tag): yield f'Preferred-Languages: "{tag}" is not a language'
    for value in got.get('expires', [])[:1]:
        try:
            if not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', value): raise ValueError
            left = (datetime.datetime.strptime(value, '%Y-%m-%dT%H:%M:%SZ') - datetime.datetime.combine(today, datetime.time())).days
        except ValueError: yield f'Expires: {value} is not a time as 2027-12-01T00:00:00Z'; continue
        if left < DAYS: yield f'Expires: {left} days are left, and the gate wants {DAYS}. Look if each line of website/static/.well-known/security.txt is still right, and give it a new day'
        if left >= 365: yield f'Expires: {left} days away, and it has to be less than a year'


def problems(www, today):
    site = json.loads((ROOT / 'website' / 'site.json').read_text(encoding='utf-8'))
    versions = {v['version'] for v in json.loads((ROOT / 'website' / 'data' / 'versions.json').read_text(encoding='utf-8'))['versions']}
    yield from (f'website/data/findings.json: {p}' for p in data_problems(read(), versions))
    f = www / '.well-known' / 'security.txt'
    if not f.is_file(): yield '/.well-known/security.txt is not there'; return
    yield from (f'/.well-known/security.txt: {p}' for p in txt_problems(f.read_bytes(), site['host'], today))
    for path in PAGES.values():
        if not (www / path.lstrip('/')).exists(): yield f'{path} is not there'
    # A folder that starts with a dot is only served when nothing takes it out on the way.
    if not (www / '.nojekyll').exists(): yield 'www/.nojekyll is not there, and then GitHub Pages can leave out .well-known/'
    deploy = (ROOT / '.github' / 'workflows' / 'deploy-pages.yml').read_text(encoding='utf-8')
    if not re.search(r'upload-pages-artifact@(v3\b|56afc609e74202658d3ffba0e8f6dda462b719fa\b)', deploy) and 'include-hidden-files: true' not in deploy: yield 'deploy-pages.yml: a newer upload-pages-artifact can leave out .well-known/; it needs include-hidden-files: true'          # the commit is v3.0.1


if __name__ == '__main__':
    if sys.argv[1:2] != ['--check']: sys.exit(__doc__)
    when = datetime.date.fromisoformat(sys.argv[2]) if sys.argv[2:] else datetime.datetime.now(datetime.timezone.utc).date()
    bad = list(problems(Path(sys.argv[3]) if sys.argv[3:] else ROOT / 'www', when))
    print('\n'.join(bad) or 'the findings and security.txt are right')
    sys.exit(bool(bad))

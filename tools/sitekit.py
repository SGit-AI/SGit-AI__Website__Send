#!/usr/bin/env python3
"""sitekit.py: the static site generator the send.sgit.ai sites share, standard library only.

Content lives in website/pages/ as markdown (or an HTML fragment) with front matter; the build writes www/: a full
page per source with the family chrome (header, nav, footer) injected so it cannot drift, a markdown twin beside every
page, llms.txt and llms-full.txt, sitemap.xml and robots.txt. website/site.json holds the site's name, host, nav and
footer; tools/version.json the version every page shows. Nothing is fetched at build time.
"""
import base64
import datetime
import hashlib
import html
import sys
import json
import re
import shutil

from pathlib import Path


ROOT  = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bounty
import files
import free
import lang
import examples_page, letters_page, media
import modules
import people
import rsakey
import usage
import versions
PAGES = ROOT / 'website' / 'pages'
WWW   = ROOT / 'www'


# --- front matter and markdown ---------------------------------------------------------------------------------------

def parse_front_matter(text):
    meta = {}
    if text.startswith('---\n'):
        end = text.find('\n---', 4)
        if end > 0:
            for line in text[4:end].splitlines():
                m = re.match(r'^([a-zA-Z_][\w-]*):\s*(.*)$', line)
                if m:
                    v = m.group(2).strip()
                    if v.startswith('[') and v.endswith(']'):
                        v = [x.strip().strip('"\'') for x in v[1:-1].split(',') if x.strip()]
                    elif len(v) >= 2 and v[0] == v[-1] and v[0] in '"\'':
                        v = v[1:-1]
                    meta[m.group(1)] = v
            text = text[end + 4:].lstrip('\n')
    return meta, text


RE_INLINE = re.compile(r'(`[^`]+`)|(!\[([^\]]*)\]\(([^)\s]+)\))|(\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\))|(\*\*(.+?)\*\*)|(\*(?!\s)(.+?)(?<!\s)\*)|(<(https?://[^>\s]+)>)|(\[\[(shipped|trial|coming|proposed|absent)\]\])')
RE_HEADING = re.compile(r'^(#{1,6})\s+(.+?)\s*(?:\{#([\w-]+)\})?\s*$')
RE_FENCE   = re.compile(r'^(`{3,})\s*(\w+)?\s*$')
RE_LIST    = re.compile(r'^(\s*)([-*]|\d+[.)])\s+(.*)$')
RE_TABLE_SEP = re.compile(r'^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$')
PART       = r'^<!-- part: ([\w-]+)((?: \w+=[\w-]+)*) -->$'
RE_SHOT    = re.compile(r'^!shot\s+(\S+)\s*\|\s*(\S*)\s*\|\s*(.*?)\s*(?:\|\s*(\w+))?\s*$')


def inline(text):
    out, pos = [], 0
    for m in RE_INLINE.finditer(text):
        out.append(html.escape(text[pos:m.start()], quote=False))
        if m.group(1):   out.append('<code>' + html.escape(m.group(1)[1:-1], quote=False) + '</code>')
        elif m.group(2): out.append(f'<img src="{html.escape(m.group(4))}" alt="{html.escape(m.group(3))}" loading="lazy">')
        elif m.group(5): out.append(f'<a href="{html.escape(m.group(7))}">{inline(m.group(6))}</a>')
        elif m.group(8): out.append('<strong>' + inline(m.group(9)) + '</strong>')
        elif m.group(10): out.append('<em>' + inline(m.group(11)) + '</em>')
        elif m.group(12): out.append(f'<a href="{html.escape(m.group(13))}">{html.escape(m.group(13))}</a>')
        elif m.group(14): out.append(f'<span class="sg-status sg-status-{m.group(15)}">{m.group(15)}</span>')
        pos = m.end()
    out.append(html.escape(text[pos:], quote=False))
    return ''.join(out)


def slug(text):
    s = re.sub(r'<[^>]+>', '', text).lower()
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    return s or 'section'


def folder_id(path):
    """The id that git gives a folder with these files, as `git rev-parse HEAD:<folder>` says it."""
    rows = []
    for f in path.iterdir():
        if f.name == '__pycache__': continue
        if f.is_dir(): mode, name = '40000', folder_id(f)
        else:
            data = f.read_bytes(); mode, name = '100755' if f.stat().st_mode & 0o100 else '100644', hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest()
        rows.append((f.name.encode() + (b'/' if f.is_dir() else b''), mode.encode() + b' ' + f.name.encode() + b'\0' + bytes.fromhex(name)))
    data = b''.join(row for _, row in sorted(rows))
    return hashlib.sha1(b'tree %d\0' % len(data) + data).hexdigest()


def md_to_html(text, ctx=None):
    """A small, predictable markdown: headings (with {#anchor}), paragraphs, lists, fences, tables, quotes, rules,
    images, !shot figures, and raw HTML blocks (a line starting with <). Returns (html, headings)."""
    lines = text.split('\n')
    out, headings, i, n = [], [], 0, len(lines)
    para = []

    def flush():
        if para:
            out.append('<p>' + inline(' '.join(s.strip() for s in para)) + '</p>')
            para.clear()

    while i < n:
        line = lines[i]
        f = RE_FENCE.match(line)
        if f:
            flush(); fence, lang = f.group(1), f.group(2) or ''
            buf = []; i += 1
            while i < n and not lines[i].startswith(fence):
                buf.append(lines[i]); i += 1
            cls = f' class="language-{html.escape(lang)}"' if lang else ''
            out.append(f'<pre><code{cls}>' + html.escape('\n'.join(buf)) + '</code></pre>'); i += 1; continue
        if not line.strip():
            flush(); i += 1; continue
        h = RE_HEADING.match(line)
        if h:
            flush(); level = len(h.group(1)); body = inline(h.group(2)); anchor = h.group(3) or slug(h.group(2))
            headings.append((level, anchor, re.sub(r'<[^>]+>', '', body)))
            out.append(f'<h{level} id="{anchor}">{body}</h{level}>'); i += 1; continue
        s = RE_SHOT.match(line)
        if s:
            flush(); src = (s.group(2) or '') + s.group(1); cap = s.group(3)
            out.append(f'<figure class="shot"><img src="{html.escape(src)}" alt="{html.escape(cap)}" loading="lazy"><figcaption>{inline(cap)}</figcaption></figure>'); i += 1; continue
        if re.match(r'^(-{3,}|\*{3,})\s*$', line):
            flush(); out.append('<hr>'); i += 1; continue
        if line.startswith('>'):
            flush(); buf = []
            while i < n and lines[i].startswith('>'):
                buf.append(lines[i][1:].lstrip()); i += 1
            inner, _ = md_to_html('\n'.join(buf), ctx)
            out.append('<blockquote>' + inner + '</blockquote>'); continue
        if line.lstrip().startswith('<') and not line.lstrip().startswith('<http'):
            flush(); buf = []
            while i < n and lines[i].strip():
                buf.append(lines[i]); i += 1
            out.append('\n'.join(buf)); continue
        if '|' in line and i + 1 < n and RE_TABLE_SEP.match(lines[i + 1]):
            flush()
            cells = lambda r: [c.strip() for c in r.strip().strip('|').split('|')]
            head = cells(line); i += 2; rows = []
            while i < n and lines[i].strip().startswith('|') or (i < n and '|' in lines[i] and lines[i].strip()):
                rows.append(cells(lines[i])); i += 1
            t = ['<table><thead><tr>' + ''.join(f'<th>{inline(c)}</th>' for c in head) + '</tr></thead><tbody>']
            for r in rows: t.append('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>')
            t.append('</tbody></table>'); out.append(''.join(t)); continue
        l = RE_LIST.match(line)
        if l:
            flush(); out.append(render_list(lines, i, len(l.group(1)))[0]); i = render_list(lines, i, len(l.group(1)))[1]; continue
        para.append(line); i += 1
    flush()
    return '\n'.join(out), headings


def render_list(lines, i, indent):
    n = len(lines); items = []; ordered = None
    while i < n:
        l = RE_LIST.match(lines[i])
        if not l or len(l.group(1)) < indent: break
        if len(l.group(1)) > indent:
            sub, i = render_list(lines, i, len(l.group(1)))
            if items: items[-1] += sub
            continue
        if ordered is None: ordered = l.group(2)[0].isdigit()
        text = l.group(3); i += 1
        while i < n and lines[i].strip() and not RE_LIST.match(lines[i]) and lines[i].startswith(' ' * (indent + 2)):
            text += ' ' + lines[i].strip(); i += 1
        items.append(inline(text))
    tag = 'ol' if ordered else 'ul'
    return f'<{tag}>' + ''.join(f'<li>{it}</li>' for it in items) + f'</{tag}>', i


def html_to_md(fragment):
    """A plain markdown reading of an HTML fragment, for the twin of a page authored as HTML."""
    s = fragment
    s = re.sub(r'<script\b.*?</script>', '', s, flags=re.S)
    s = re.sub(r'<style\b.*?</style>', '', s, flags=re.S)
    s = re.sub(r'<svg\b.*?</svg>', '', s, flags=re.S)
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    for k in range(6, 0, -1):
        s = re.sub(rf'<h{k}[^>]*>(.*?)</h{k}>', lambda m: '\n' + '#' * k + ' ' + m.group(1).strip() + '\n', s, flags=re.S)
    s = re.sub(r'<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', lambda m: f'[{m.group(2).strip()}]({m.group(1)})', s, flags=re.S)
    s = re.sub(r'<(strong|b)>(.*?)</\1>', r'**\2**', s, flags=re.S)
    s = re.sub(r'<(em|i)>(.*?)</\1>', r'*\2*', s, flags=re.S)
    s = re.sub(r'<code>(.*?)</code>', r'`\1`', s, flags=re.S)
    s = re.sub(r'<li[^>]*>(.*?)</li>', lambda m: '- ' + m.group(1).strip() + '\n', s, flags=re.S)
    s = re.sub(r'<(p|div|section|article|figure|figcaption|tr|table|ul|ol|blockquote|pre|header|footer|form|label)[^>]*>', '\n', s)
    s = re.sub(r'</(p|div|section|article|figure|figcaption|tr|table|ul|ol|blockquote|pre|header|footer|form|label)>', '\n', s)
    s = re.sub(r'<br\s*/?>', '\n', s)
    s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s)
    s = re.sub(r'[ \t]+\n', '\n', s)
    s = re.sub(r'\n{3,}', '\n\n', s)
    return s.strip() + '\n'


# --- the script in the head ------------------------------------------------------------------------------------------

STARTS = 'assets/policy.js', 'assets/boot.js', 'assets/app/open-first.js', 'assets/designs.js', 'assets/theme.js', 'assets/persona-paint.js', 'assets/lang-first.js'          # what runs before the first paint, in this order. policy.js is always the first

def start_code(website, files):
    """The text of these files as one script, without the lines that are only a comment. The files stay the source, and what somebody reads."""
    text = ''.join((website / f).read_text(encoding='utf-8').rstrip('\n') + '\n;\n' for f in files)          # the semicolon: without it (function () {}()) after another one would be a call of it
    text = re.sub(r'^[ \t]*(?://[^\n]*|/\*(?:(?!\*/).)*\*/[ \t]*)\n', '', text, flags=re.M | re.S)
    if '</script' in text.lower() or '<!--' in text: raise SystemExit(f'{", ".join(files)}: these letters would end the script in the page')
    return text

def start_script(page, website):
    """A browser fetched these files one after another before it painted anything. On a page with a policy they stand in the page, as one script, and the policy has the
    hash of exactly that script. So nothing else that is inline runs. policy.js then adds the second policy, which has no hash: after it no inline script runs at all, not even this one again."""
    lines = {f: m for f in STARTS if (m := re.search(r'<script src="/' + re.escape(f) + r'"([^>]*)></script>\n', page))}
    if '<script src="/assets/app/google-return.js">' in page or '<script src="/assets/app/credit-back.js">' in page: return page          # /google/ and /use/credit/thanks/ do one thing, before all others
    code, first = start_code(website, lines), page.index('<script src=')
    if page[first:].startswith(tuple(f'<script src="/{f}"' for f in lines)) is False: raise SystemExit('another script stands before the ones of the head')
    tag = f'<script{"".join(m[1] for m in lines.values())}>{code}</script>\n'
    for m in lines.values(): page = page.replace(m[0], '', 1)
    page = page[:first] + tag + page[first:]
    return re.sub(r"(script-src [^;]*)", lambda m: f"{m[1]} 'sha256-{base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()}'", page, count=1)


# --- the site --------------------------------------------------------------------------------------------------------

# the three short lists at the top of /about/reality/: a title, a sentence, and the status words of features.json that belong there
REALITY = [('Works today', 'It has been here for a while, and it has tests.', ('shipped',)), ('On trial', 'It works and it has tests, and it is new. Please try it with something made up first.', ('trial',)),
           ('Not there', 'Please do not plan with these. For some there is an idea, and for others not even that.', ('proposed', 'absent', 'coming'))]


class Site:

    def __init__(self, root=ROOT, free_key=None):
        self.root    = root
        self.free    = free.checked(free_key) if free_key else free.read(root)        # free_key: other data, for a test
        self.cfg     = json.loads((root / 'website' / 'site.json').read_text(encoding='utf-8'))
        self.version = json.loads((root / 'tools' / 'version.json').read_text(encoding='utf-8'))
        self.pages   = []

    def words(self, file):
        """The text of a file of ours, as it is while there is a free access key, or while there is none (free.py)."""
        return free.words(file.read_text(encoding='utf-8'), self.free)

    # --- discovery

    def collect(self):
        self.pages = []
        for p in sorted((self.root / 'website' / 'pages').rglob('*')):
            if p.suffix not in ('.md', '.html') or p.name.startswith('_'): continue
            raw = self.words(p)
            meta, body = parse_front_matter(raw)
            rel = p.relative_to(self.root / 'website' / 'pages').with_suffix('')
            if rel.name == 'index':
                parent = rel.parent.as_posix()
                url = '/' if parent == '.' else '/' + parent + '/'
            else:
                url = '/' + rel.as_posix() + '.html'
            out_html = rel.as_posix() + '.html'
            self.pages.append({'src': p, 'kind': p.suffix[1:], 'meta': meta, 'body': body, 'url': url, 'out': out_html, 'twin': rel.as_posix() + '.md',
                               'title': meta.get('title', rel.name), 'description': meta.get('description', meta.get('summary', '')), 'section': rel.parts[0] if len(rel.parts) > 1 else ''})
        self.pages.sort(key=lambda p: p['url'])
        return self.pages

    def articles(self, folder='/articles/'):
        """The dated pages of a folder, newest first: /articles/ for everybody, /admin/debriefs/ about how we work."""
        arts = [p for p in self.pages if p['url'].startswith(folder) and p['url'] != folder and p['kind'] == 'md' and p['meta'].get('date')]
        return sorted(arts, key=lambda p: (p['meta'].get('date', ''), p['meta'].get('time', '')), reverse=True)

    # --- rendering

    def parts(self, body, twin=False):
        """A part is one piece of a page that stands on several pages: website/parts/<name>.html or .md, on a line of its own as
        `<!-- part: name -->`. The product on a page is such a part, so there is one source of it. With level=2 its headings go one
        level down, under the title of the page. With text=<guide> the markdown twin has website/data/guides/<guide>.md in its place,
        because a product shows one screen at a time. A .md part is itself in the twin."""
        def put(m):
            more = dict(x.split('=') for x in m.group(2).split())
            f = next(f for f in ((self.root / 'website' / 'parts' / (m.group(1) + end)) for end in ('.html', '.md')) if f.exists())
            text = self.words(f).strip('\n')
            if twin and f.suffix == '.md': return hold(text)
            if twin and 'text' in more: return hold(self.guide(more['text'], self.parts(body)))
            # These guides start by choosing several files together (#303, #888).
            if m.group(1) == 'send' and more.get('text') in ('several-files', 'send-a-quote', 'send-pictures'):
                text = text.replace('>Choose a file</span>', '>Choose files</span>')
            if f.suffix == '.md': text = md_to_html(text)[0]
            text = re.sub(PART, put, text, flags=re.M)              # a part can have a part in it
            for n in range(5, 0, -1) if more.get('level') == '2' else (): text = re.sub(rf'(</?h){n}\b', rf'\g<1>{n + 1}', text)
            return text
        held = []
        def hold(text): held.append(text.strip()); return f'<p>@@part {len(held) - 1}@@</p>'
        body = re.sub(PART, put, body, flags=re.M)
        return re.sub(r'@@part (\d+)@@', lambda m: held[int(m.group(1))], html_to_md(body)) if twin else body

    def render_body(self, page):
        if page['kind'] == 'html':
            page['source'], page['body'] = page['body'], self.parts(page['body'])
            if page['meta'].get('agents'): return self.agents_page(page), []
            if page['meta'].get('prompt'): return self.prompt_page(page), []
            if page['meta'].get('people'): self.people_module(page)
            if page['meta'].get('names'): self.names_module(page)
            if page['meta'].get('steps'): self.steps_module(page)
            if '<!-- designs -->' in page['body']: self.designs_page(page)
            if '<!-- prices -->' in page['body']: page['body'] = page['body'].replace('<!-- prices -->', self.prices_html())
            if '<!-- media -->' in page['body']: page['body'] = page['body'].replace('<!-- media -->', media.page(*media.load(self.root)))          # website/data/media.json (Issues__Send #501)
            if '<!-- examples -->' in page['body']: page['body'] = page['body'].replace('<!-- examples -->', examples_page.page(examples_page.load(self.root)))          # website/data/examples.json (Issues__Send #493)
            if '<!-- letters -->' in page['body']: page['body'] = page['body'].replace('<!-- letters -->', letters_page.page(letters_page.load(self.root)))          # website/data/letters.json (Issues__Send #571)
            return bounty.put(page['body']).replace('<!-- languages -->', lang.links(self.root)).replace('<!-- logo -->', self.logo()).replace('<!-- admin -->', self.admin_html()).replace('<!-- review -->', self.review_html()).replace('<!-- media waiting -->', str(sum(i['state'] == 'waiting' for i in media.load(self.root)[0]['items']))).replace('<!-- version -->', self.version['version']), []
        body = self.expand(page['body'])
        h, headings = md_to_html(body)
        if page['url'].startswith(('/articles/', '/admin/debriefs/')) and page['meta'].get('date'):
            h = self.byline(page) + h
        return h, headings

    def expand(self, body):
        if '<!-- articles -->' in body: body = body.replace('<!-- articles -->', self.articles_index_md())
        if '<!-- debriefs -->' in body: body = body.replace('<!-- debriefs -->', self.articles_index_md('/admin/debriefs/'))
        body = re.sub(r'<!-- versions (\d+\.\d+) -->', lambda m: self.versions_md(m[1]), body)
        body = body.replace('<!-- this version -->', self.version['version'])          # the tag of this release, for who gets the code (Issues__Send #713)
        body = re.sub(r'<!-- folder (website/[\w/-]+) -->', lambda m: folder_id(self.root / m[1]), body)          # a tag can be moved. The id of the commit cannot stand in the commit itself, and that of a folder can
        if '<!-- reality -->'  in body: body = body.replace('<!-- reality -->',  self.reality_md())
        if '<!-- releases -->' in body: body = body.replace('<!-- releases -->', self.releases_md())
        if '<!-- rest -->' in body: body = body.replace('<!-- rest -->', self.rest_md()[0]).replace('<!-- rest fields -->', self.rest_md()[1])
        return body

    def rest_md(self):
        """The addresses of the REST API and the fields of create, as two tables, from the file that programs read: openapi.json (Issues__Send #289)."""
        api = json.loads((self.root / 'website' / 'static' / 'use' / 'rest-api' / 'openapi.json').read_text(encoding='utf-8'))
        rows = [f"| {method.upper()} **{path.removeprefix('/api/transfers/').replace('{transfer_id}', '{id}')}** | {what['summary']} | {'yes' if what.get('security') else 'no'} | {', '.join(c for c in what['responses'] if c != '200') or 'none'} |"
                for path, ways in api['paths'].items() for method, what in ways.items()]
        fields = [f"| **{name}** | {f['description']} |" for name, f in api['components']['schemas']['Create']['properties'].items()]
        return ('| Address | What it does | Access key | Errors |\n|---|---|---|---|\n' + '\n'.join(rows), '| Field | What it is |\n|---|---|\n' + '\n'.join(fields))

    def admin_menu(self, url):
        """The menu beside every page of /admin/, from website/data/admin.json. On a phone it is behind one button (assets/admin-menu.js); with no script it is open. A link that leaves this site is marked."""
        e, out = html.escape, []
        waits = {'media': sum(i['state'] == 'waiting' for i in media.load(self.root)[0]['items'])}          # the other count, of decisions, comes with their file (assets/app/admin.js)
        def one(l):
            count = f' <span class="a-n" data-count="{l["count"]}"{"" if waits.get(l["count"]) else " hidden"}>{waits.get(l["count"], "")}</span>' if l.get('count') else ''
            here = ' aria-current="page"' if l['href'] == url else ' aria-current="true"' if l['href'].count('/') > 2 and url.startswith(l['href']) else ''
            return f'<li><a href="{e(l["href"])}"{here}{"" if l["href"].startswith("/") else " class=" + chr(34) + "a-out" + chr(34)}>{e(l["title"])}{count}</a></li>'
        for g in json.loads((self.root / 'website' / 'data' / 'admin.json').read_text(encoding='utf-8'))['menu']:
            out.append((f'<p>{e(g["title"])}</p>' if g.get('title') else '') + '<ul>' + ''.join(map(one, g['links'])) + '</ul>')
        return '<nav class="a-nav" aria-label="Admin"><button type="button" class="a-menu" aria-expanded="false" aria-controls="a-list" hidden>Admin menu</button><div id="a-list">' + ''.join(out) + '</div></nav>'

    def admin_html(self):
        """The cards of /admin/links/, from website/data/admin.json. A link to our own site starts with a slash."""
        e, out = html.escape, []
        for sec in json.loads((self.root / 'website' / 'data' / 'admin.json').read_text(encoding='utf-8'))['sections']:
            links = ''.join(f'<li><a class="{"h-in" if l["href"].startswith("/") else "h-out"}" href="{e(l["href"])}"><b>{e(l["title"])}</b> <span>{e(l["note"])}</span></a></li>\n' for l in sec['links'])
            note = f'<p>{e(sec["note"])}</p>' if sec.get('note') else ''
            out.append(f'<section class="{"h-first" if sec.get("first") else "h-more"}"><h2 id="{slug(sec["title"])}">{e(sec["title"])}</h2>{note}\n<ul class="h-links">\n{links}</ul></section>')
        return '\n'.join(out)

    def review_html(self):
        """The workflows of /admin/review/, from website/data/review.json: each step leads to its real page, and names the agent who makes that part (Issues__Send #1045)."""
        e, data = html.escape, lambda f: json.loads((self.root / 'website' / 'data' / f).read_text(encoding='utf-8')); names, out = {p['id']: p['name'] for p in data('people.json')['people']}, []
        for w in data('review.json')['workflows']:
            steps = ''.join(f'<li><a data-step="{e(w["id"])}/{n}" href="{e(s["page"])}"><span>{n}.</span><b>{e(s["title"])}</b><small>{e(names[s["agent"]])}</small><small class="r-said"></small></a></li>' for n, s in enumerate(w['steps'], 1))
            out.append(f'<section class="r-card"><h2 id="{e(w["id"])}">{e(w["title"])}</h2><p>{e(w["who"])}</p><ol>{steps}</ol><p class="r-go"><a class="h-btn" data-step="{e(w["id"])}/1" href="{e(w["steps"][0]["page"])}">Start</a></p></section>')
        return '<div class="r-cards">' + '\n'.join(out) + '</div>'

    def prompt_page(self, page):
        """A page with a prompt from website/data/prompts/: to read, to copy, and as prompt.md beside it, which is the file as it is."""
        raw = (self.root / 'website' / 'data' / 'prompts' / f"{page['meta']['prompt']}.md").read_text(encoding='utf-8')
        page['files'] = {page['out'].replace('index.html', 'prompt.md'): raw}
        page['twin_md'] = f"# {page['title']}\n\n> {page['description']}\n\n---\n\n{raw}"
        return page['body'].replace('<!-- prompt -->', self.with_links(raw)).replace('<!-- prompt raw -->', html.escape(raw))

    def with_links(self, raw):
        """A prompt to read on a page: its markdown as HTML, with the bare addresses in it as links."""
        return re.sub(r'(?<![">])https://[^\s<]+?(?=[.,;:)]*(?:\s|<|$))', lambda m: m.group(0) if m.group(0).rstrip('/') == self.cfg['host'] else f'<a href="{m.group(0)}">{m.group(0)}</a>', md_to_html(raw)[0])

    def people_module(self, page):
        """The people and agents that /contacts/ offers, as a module, because that page can make no request. From website/data/people.json
        and agents.json; one that waits for its key is not in it. The test agents come with their public keys only."""
        read = lambda name: json.loads((self.root / 'website' / 'data' / name).read_text(encoding='utf-8'))
        tests = [{'name': a['name'], 'line': a['character'], 'fingerprint': a['fingerprint'], 'key': a['publicKey']} for a in read('agents.json')['agents']]
        page['files'] = {'assets/app/people-to-add.js': '/* Made by tools/sitekit.py from website/data/people.json and agents.json: who /contacts/ offers. Public keys only. */\n'
            f"export const PEOPLE = {json.dumps(people.shown(read('people.json')), indent=1, ensure_ascii=False)}\nexport const TESTS = {json.dumps(tests, indent=1, ensure_ascii=False)}\n"}

    def names_module(self, page):
        """The names of our agents for Messages, as a module, because /feedback/ may reach only the lane and the answers: "the Send conductor", and not cl-1.send.conductor. From people.json; no key is in it."""
        who = [p for p in json.loads((self.root / 'website' / 'data' / 'people.json').read_text(encoding='utf-8'))['people'] if p.get('agent')]
        page['files'] = {'assets/feedback/names.js': '/* Made by tools/sitekit.py from website/data/people.json: the names of our agents, for Messages. */\n' f"export const NAMES = {json.dumps({p['agent'].split('@')[0]: p['name'] for p in who}, indent=1, ensure_ascii=False)}\n"}

    def steps_module(self, page):
        """The steps of /admin/review/ for Messages, as a module, because /feedback/ may reach only the lane and the answers (Issues__Send #1045). From review.json and people.json."""
        read = lambda name: json.loads((self.root / 'website' / 'data' / name).read_text(encoding='utf-8')); who = {p['id']: p for p in read('people.json')['people']}
        steps = {f"{w['id']}/{n}": {'workflow': w['title'], 'title': s['title'], 'page': s['page'], 'n': n, 'of': len(w['steps']), 'id': s['agent'], 'agent': who[s['agent']]['agent'].split('@')[0], 'name': who[s['agent']]['name']} for w in read('review.json')['workflows'] for n, s in enumerate(w['steps'], 1)}
        page['files'] = {**page.get('files', {}), 'assets/feedback/review-steps.js': '/* Made by tools/sitekit.py from website/data/review.json and people.json: the steps of a review, for Messages. */\n' f"export const STEPS = {json.dumps(steps, indent=1, ensure_ascii=False)}\n"}

    def designs(self):
        """website/data/designs.json: the designs of the home page. One entry there is one design, everywhere."""
        data = json.loads((self.root / 'website' / 'data' / 'designs.json').read_text(encoding='utf-8'))
        for d in data['tabs'][0]['designs']: d['made'] = ', '.join(x for x in ('New, a proposal' if d.get('new') else '', f'by {d["by"]}' if d.get('by') else '') if x)
        return data, data['tabs'][0]['designs']

    def designs_page(self, page):
        """The list on /designs/, which works without JavaScript, and the same list as a module for the pop-up (assets/designs/popup.js)."""
        e, (data, all_of_them) = html.escape, self.designs()
        made = lambda d: f'<small>{e(d["made"])}</small>' if d['made'] else ''
        page['body'] = page['body'].replace('<!-- designs -->', '<ol class="designs">\n' + '\n'.join(
            f'<li><a href="{e(d["href"])}" data-design="{d["n"]}" data-designs="{d["n"]}"><img src="/assets/designs/{d["n"]}.webp" width="800" height="500" alt="{e(d["alt"])}"><b>{d["n"]}. {e(d["name"])}</b></a>{made(d)}<p>{e(d["line"])}</p></li>' for d in all_of_them) + '\n</ol>')
        page['files'] = {'assets/designs/list.js': '/* Made by tools/sitekit.py from website/data/designs.json: what the pop-up of the designs shows. */\n'
            f"export const KEY = {json.dumps(data['key'])}\nexport const TABS = {json.dumps(data['tabs'], indent=1, ensure_ascii=False)}\n"}

    def designs_script(self, page):
        """assets/designs.js, in the head of every page that offers the designs. A strict page does not: it reads and stores no choice."""
        data, all_of_them = self.designs()
        return '' if page['meta'].get('strict') == 'yes' else f'<script src="/assets/designs.js" data-key="{html.escape(data["key"])}" data-others="{" ".join(str(d["n"]) for d in all_of_them if d["href"] != "/")}"></script>\n'

    def agents_page(self, page):
        """/test-agents/, all of it from website/data/agents.json: the cards, the prompt with the program in it, the keys as raw files,
        and the names and fingerprints for the pages that warn. The private keys are published on purpose, see tools/agents.mjs."""
        data = (self.root / 'website' / 'data' / 'agents.json').read_text(encoding='utf-8')
        agents, e, folder, files = json.loads(data)['agents'], html.escape, 'test-agents/', {'test-agents/agents.json': data}
        card, cards = re.search(r'<!-- card -->\n(.*?)<!-- /card -->\n', page['body'], re.S), []
        for a in agents:
            p, q = rsakey.primes(a['privateKey'])
            if rsakey.fingerprint(p * q) != a['fingerprint'] or rsakey.b64url(a['publicKey'][3:])[:-2] != rsakey.spki(p * q): raise SystemExit(f"website/data/agents.json: the keys of {a['id']} do not belong together")
            for which in ('public', 'private'):
                files[f'{folder}{a["id"]}/{which}-key.txt'] = a[f'{which}Key'] + '\n'
            cards.append(re.sub(r'\{(\w+)\}', lambda m: e(a[m.group(1)]), card.group(1)))
        files['assets/app/test-agents.js'] = ('/* Made by tools/sitekit.py from website/data/agents.json. The test agents by the fingerprint of their key: everybody can open what is sent to them. */\n'
            f"export const TEST_AGENTS = {json.dumps({a['fingerprint']: a['name'] for a in agents})}\n")
        files['assets/app/test-private-keys.js'] = ('/* Made by tools/sitekit.py from website/data/agents.json. The PRIVATE keys of the test agents, public on purpose. Only as-agent.js loads this, after a press. */\n'
            'export const TEST_PRIVATE_KEYS = {}\n' + ''.join(f"TEST_PRIVATE_KEYS[{json.dumps(a['fingerprint'])}] = {json.dumps(a['privateKey'])}\n" for a in agents))          # one on a line, so that tools/keyscan.py reads each and knows it
        prompt = (self.root / 'website' / 'data' / 'prompts' / f"{page['meta']['prompt']}.md").read_text(encoding='utf-8').replace('<!-- agents -->',
            '| Agent | Fingerprint of the key | Who you are |\n|---|---|---|\n' + '\n'.join(f"| {a['name']} | `{a['fingerprint']}` | {a['character']} |" for a in agents))
        raw = prompt.replace('<!-- agent.py -->', (self.root / 'website' / 'static' / folder / 'agent.py').read_text(encoding='utf-8').rstrip())
        files[f'{folder}prompt.md'] = raw
        read = self.with_links(re.sub(r'```python\n<!-- agent.py -->\n```', '[agent.py](/test-agents/agent.py) stands here, whole, in the text that the button copies.', prompt))
        body = page['body'].replace(card.group(0), ''.join(cards)).replace('<!-- prompt -->', read)
        page['files'] = files
        page['twin_md'] = f"# {page['title']}\n\n> {page['description']}\n\n---\n\n{html_to_md(re.sub(r'<details class=.raw.>.*?</details>|<button.*?</button>', '', body, flags=re.S))}"
        return body.replace('<!-- prompt raw -->', html.escape(raw))

    def versions_md(self, line):
        """The versions of one line, as 0.2, from website/data/versions.json. One that went live has a tag of its own ("released"; the newest gets its tag from the deploy), and the one
        before it to compare with. "released" is the minute, or true while the minute is not known yet: then the row shows the day, and the version after it fills the minute in (Issues__Send #1276). One that never went live by itself says in which it came."""
        data, repo = json.loads((self.root / 'website' / 'data' / 'versions.json').read_text(encoding='utf-8'))['versions'], self.cfg['source']
        live = [i for i, v in enumerate(data) if i == 0 or v.get('released')]
        words = {k: a for k, a in json.loads((self.root / 'website' / 'data' / 'versions.json').read_text(encoding='utf-8'))['links'].items() if k != 'about'}
        pages = {p['url'] for p in self.pages}
        for k, a in words.items():
            if a not in pages and a != '/storyboards/': raise SystemExit(f'versions.json: "{k}" leads to {a}, and there is no such page')
        def linked(text):
            """The notes with their links: issue numbers, the addresses of our pages, and the words of "links", each once. The longest words first, and never inside another link."""
            made = []
            def keep(label, to): made.append(f'[{label}]({to})'); return f'\x00{len(made) - 1}\x00'
            text = re.sub(r'\b[Ii]ssues? \d+(?:(?:, | and |, and )\d+)*', lambda m: re.sub(r'\d+', lambda n: keep(n[0], f'https://sovereignwebsite.github.io/Issues__Send/issues/send-{n[0]}/'), m[0]), text)
            text = re.sub(r'`?(?<![\w.])(/(?:[a-z0-9-]+/)+)`?(?![\w.])', lambda m: keep(m[1], m[1]) if m[1] in pages else m[0], text)
            for k in sorted(words, key=len, reverse=True): text = re.sub(rf'(?<![\w-]){re.escape(k)}(?![\w-])', lambda m: keep(k, words[k]), text, count=1)
            return re.sub(r'\x00(\d+)\x00', lambda m: made[int(m[1])], text)
        rows = ['| Version | Date and time (UTC) | What changed, and why | The code |', '|---|---|---|---|']
        for i, v in enumerate(data):
            if not v['version'].startswith(f'v{line}.'): continue
            name, came = v['version'], next(data[k]['version'] for k in reversed(live) if k <= i)
            before = next((data[k]['version'] for k in live if k > i), None)
            code = (f"[{name}]({repo}/tree/{name})" + (f", [what changed]({repo}/compare/{before}...{name})" if before else '')) if i in live else f"with [{came}]({repo}/tree/{came})"
            # "released" is the moment at which the deploy ended, in UTC. The newest one cannot know it before it is live: the page asks its own file (live-time.js).
            at = v.get('released'); when = f"{at[:10]}, {at[11:16]}" if isinstance(at, str) else v['date']
            rows.append(f"| **{name}** | {when} | **{v['title']}.** {linked(v['notes'])} | {code} |")
        return '\n'.join(rows)

    def reality_md(self):
        f = self.root / 'website' / 'data' / 'features.json'
        if not f.exists(): return '*No features file.*'
        data = json.loads(self.words(f))
        out = ['What you can do with Send, and what you cannot, in three short lists. Under them is every single thing, with its evidence. **If it is not listed on this page, it does not exist.**\n']
        for title, says, kinds in REALITY:          # from the same rows, by their status, so that the short lists cannot say something else than the long one
            out.append(f'## {title}\n\n{says}\n')
            out += [f"- [{f['short']}]({f['at']})" if f.get('at') else f"- {f['short']}" for s in data['sections'] for f in s['features'] if f.get('short') and f['status'] in kinds]
            out.append('')
        out.append('## Everything, with its evidence\n')
        out.append(f"Generated from `website/data/features.json` on every build. We checked this list ourselves, against the code, on {data.get('audited', '')}. "
               "Status words: *shipped* (code, tests, served), *trial* (it works and has tests, and it is new), *coming* (the code and its tests are here, and it is switched off until something outside the code is ready), *proposed* (described in a brief, no code), *absent* (asked about, not built, not planned yet).")
        for section in data['sections']:
            out.append(f"\n### {section['title']}\n")
            out.append('| Feature | Status | Since | Evidence |')
            out.append('|---|---|---|---|')
            for ft in section['features']:
                out.append(f"| {ft['feature']} | [[{ft['status']}]] | {ft.get('since', '')} | {ft.get('evidence', '')} |")
        counts = {}
        for section in data['sections']:
            for ft in section['features']: counts[ft['status']] = counts.get(ft['status'], 0) + 1
        out.append('\n**Counted, not remembered:** ' + ', '.join(f"{n} {k}" for k, n in sorted(counts.items())) + '.')
        return '\n'.join(out)

    def releases_md(self):
        rel = self.root / 'releases'
        if not rel.exists(): return ''
        import re as _re
        names = sorted((d.name for d in rel.iterdir() if d.is_dir() and _re.match(r'^v\d+\.\d+\.\d+$', d.name)), key=lambda v: tuple(int(x) for x in v[1:].split('.')), reverse=True)
        rows = ['| Release | Date | Files | Bytes | Manifest | README |', '|---|---|---|---|---|---|']
        for n in names:
            m = json.loads((rel / n / 'manifest.json').read_text(encoding='utf-8'))
            rows.append(f"| **{n}** | {m['date']} | {m['files']} | {m['bytes']:,} | [manifest.json](/{n}/manifest.json) | [README](/{n}/README.md) |")
        return '\n'.join(rows)

    def articles_index_md(self, folder='/articles/'):
        rows = []
        for a in self.articles(folder):
            m = a['meta']
            rows.append(f"- **[{m['title']}]({a['url']})**, {m.get('date', '')}, by {m.get('author', '')}. {m.get('summary', '')[:220].rsplit(' ', 1)[0]}…")
        return '\n'.join(rows) if rows else '*No articles yet.*'

    def byline(self, page):
        m = page['meta']
        author = f'<a href="{html.escape(m["author_url"])}">{html.escape(m["author"])}</a>' if m.get('author_url') else html.escape(m.get('author', ''))
        tags = ' '.join(f'<span class="tag">{html.escape(t)}</span>' for t in (m.get('tags') or []))
        summary = f'<p class="summary"><em><strong>Summary:</strong> {inline(m["summary"])}</em></p>' if m.get('summary') else ''
        title = '' if page['body'].lstrip().startswith('# ') else f'<h1>{html.escape(page["title"])}</h1>'          # an article whose text starts without its title
        return (f'{title}<p class="byline">By {author} · {html.escape(m.get("date", ""))} · published with {html.escape(self.cfg["name"])} {html.escape(m.get("version", self.version["version"]))}'
                f' · <span class="status">{html.escape(m.get("status", "draft"))}</span></p><p class="tags">{tags}</p>{summary}')

    def nav_html(self, page):
        items, url = [], {'/use/credit/': '/use/pricing/', '/use/credit/thanks/': '/use/pricing/'}.get(page['url'], page['url'])          # the number at the top belongs to Prices
        bare = lambda h: h.removesuffix('share/')                 # the menu goes straight to /secret/share/, and /secret/ belongs there too
        def fits(group):                                        # how well a page belongs to a group: its own entry, or the start of its address
            hrefs = [bare(s['href']) for s in group.get('items', [])] + [group['href']]
            return max((len(h) + (1000 if h == url else 0) + url.startswith(group['href']) for h in hrefs if url.startswith(h)), default=0)          # a card stands under Send too, and belongs to Tools
        best = max(self.cfg['nav'], key=fits)
        for group in self.cfg['nav']:
            here = ' here' if group is best and fits(group) else ''
            subs = ''.join(f'<a class="sl{" here" if page["url"] in (s["href"], bare(s["href"])) else ""}" href="{html.escape(s["href"])}"{"" if s["href"].startswith("/") else " rel=" + chr(34) + "noreferrer" + chr(34)}>{html.escape(s["title"])}</a>' for s in group.get('items', []))
            if subs:
                items.append(f'<div class="ni ni-has"><a class="nl{here}" href="{html.escape(group["href"])}">{html.escape(group["title"])}<span class="caret">&#9662;</span></a><div class="sub">{subs}</div></div>')
            else:
                items.append(f'<div class="ni">{self.credit_html(page).strip() if group["href"] == "/use/pricing/" else ""}<a class="nl{here}" href="{html.escape(group["href"])}">{html.escape(group["title"])}</a></div>')
        return ''.join(items)

    def prices_html(self):
        """The table of /use/credit/, from the one place for prices (assets/app/prices.mjs) and the words of the list (credit-page.mjs), so that it is there with no JavaScript too."""
        at = self.root / 'website/assets/app'; code = (at / 'prices.mjs').read_text(encoding='utf-8'); start, prices = int(re.search(r'START = (\d+)', code)[1]), re.findall(r'(\w+): (\d+)', re.search(r'PRICES = \{([^}]*)\}', code)[1])
        says = dict(re.findall(r"(\w+): '([^']+)'", re.search(r'SAYS = \{([^}]*)\}', (at / 'credit-page.mjs').read_text(encoding='utf-8'))[1]))
        around = {'page': 'A page that you open, also again', 'press': 'A press'}; units = {u['id']: u['price'] for u in json.loads((self.root / 'website/data/usage-units.json').read_text(encoding='utf-8'))['around']}          # in tenths of a penny (tools/usage.py)
        more = ''.join(f'<tr><td>{says_it}</td><td translate="no">{units[u] / 10:g}p</td><td>{start * 10 // units[u]} for £{start // 100}</td></tr>' for u, says_it in around.items())
        return ''.join(f'<tr><td>{html.escape(says[k])}</td><td translate="no">{p}p</td><td>{start // int(p)} for £{start // 100}</td></tr>' if int(p) else f'<tr><td>{html.escape(says[k])}</td><td>Free</td><td></td></tr>' for k, p in prices) + more

    AMOUNT_IN_THE_BAR = True          # False: the amount stands only in the menu "You", and on the line of Prices on a phone (#1331, not decided)

    def credit_html(self, page):
        """The number of the honesty box (Issues__Send #82), beside one's own name; and in the menu, on the line of Prices, for a narrow screen, where the bar has no room; nav.js puts the number of this browser there, and until it is known no amount stands there (site.css keeps its width). Not on a closed page, nor where something is opened: there it is not shown, and nothing is noted."""
        if self.copied() or not self.counted(page) or page['url'] in ('/open/', '/briefing/', '/feedback/', '/404.html'): return ''          # and what somebody else runs is not paid to us
        return '<a class="cr" href="/use/credit/" aria-label="The number of what you used"><noscript>£5.00</noscript></a>\n'

    def yours_html(self, page):
        """The corner at the end of the bar: "You", the same on every page, before and after there is a persona (#1331). nav.js puts the letters of the persona in place of the drawing, and a press opens the one menu (app/persona-menu.mjs). What stands below is for a browser where that code does not run."""
        links = ''.join(f'<a class="sl{" here" if page["url"] == s["href"] else ""}" href="{html.escape(s["href"])}">{html.escape(s["title"])}</a>' for s in self.cfg['yours'])
        theme = ('<div class="ni-theme" role="group" aria-label="Theme">'
                 '<button class="sl" type="button" data-theme-pick="night" aria-pressed="false"><b>Night</b><small>Dark, teal</small></button>'
                 '<button class="sl" type="button" data-theme-pick="day" aria-pressed="false"><b>Day</b><small>Light, teal</small></button>'
                 '<a class="sl ni-designs" href="/designs/" data-designs>All designs</a>'
                 f'<small class="sub-note">Your choice is kept in this browser only, as <code>{html.escape(self.cfg["theme_key"])}</code>.</small></div>')
        if page['meta'].get('strict') == 'yes': theme = ''      # a strict page stores nothing, so it follows the theme and does not offer it, nor the designs
        return f'<div class="ni ni-has ni-you"><a class="nl sign" href="/login/"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="3.6"/><path d="M5.5 19.2c1.2-3 3.6-4.4 6.5-4.4s5.3 1.4 6.5 4.4"/></svg><span>You</span></a><div class="sub">{links}{theme}</div></div>'

    def copied(self):
        """In a copy that tools/own.mjs builds for somebody's own address, and nowhere else: whose site it is not. It stands in the foot of every page, and at the top of each one that is not the tool itself,
        because those speak of send.sgit.ai, its privacy and its prices (security, 30 December 2026)."""
        return f'This is a copy of SGit Send at {html.escape(self.cfg["cname"])}, and SGit does not run it. What these pages say of this site, its privacy and its prices, SGit says of send.sgit.ai alone.' if self.cfg.get('copy') else ''

    def foot_html(self):
        return ''.join(f'<div><h2>{html.escape(col["title"])}</h2><ul>' + ''.join(f'<li><a href="{html.escape(i["href"])}">{html.escape(i["title"])}</a></li>' for i in col['items']) + '</ul></div>\n' for col in self.cfg['foot'])

    def preview_for(self, url):
        """The picture of a link: one for the whole site, and one of its own for the pages in `previews`, where somebody arrives who got something."""
        return next((p for p in self.cfg.get('previews', []) if url in p['pages']), self.cfg['preview'])

    def preview_tags(self, title, desc, url):
        """What a chat or a post shows for a link. The pictures are drawn by tools/preview.mjs."""
        c, p = self.cfg, self.preview_for(url)
        tags = [('property', 'og:image', c['host'] + p['image']), ('property', 'og:image:type', 'image/jpeg'), ('property', 'og:image:width', p['width']), ('property', 'og:image:height', p['height']), ('property', 'og:image:alt', p['alt']),
                ('name', 'twitter:card', 'summary_large_image'), ('name', 'twitter:title', title), ('name', 'twitter:description', desc), ('name', 'twitter:image', c['host'] + p['image']), ('name', 'twitter:image:alt', p['alt'])]
        return '\n'.join(f'<meta {k}="{n}" content="{html.escape(str(v))}">' for k, n, v in tags)

    # What a page may talk to, as `policy: [server, drive]` in its front matter; `policy: []` is a page that talks to nobody.
    DRAWER = tuple(f'/admin/{p}' for p in ('', 'decisions/', 'status/', 'agents/', 'numbers/', 'links/', 'requests/', 'review/', 'timeline/', 'issues/', 'activity/'))
    # These pages may talk to few or none, and still hold the drawer of messages, which is of the same origin and can read the page around it (security, 30 December 2026). So: a page stands here only while it holds in memory
    # nothing but what is public or what the storage of this site gives to every page of ours. No key, no token, no secret that somebody types. A page that holds one is taken off, and Messages opens there in a second window
    HOSTS = {'self':          "'self'",                           # the files of this site, read again to check them: /check/ only (Issues__Send #528)
             'drive':         'https://www.googleapis.com',       # a file in somebody's own Google Drive
             'drive-sign-out': 'https://oauth2.googleapis.com',   # ends a sign-in with Google
             'drive-photo':   'https://lh3.googleusercontent.com',  # the photo of whoever is signed in, fetched and drawn, never an <img> (Issues__Send #385)
             'vault-files':   'https://*.amazonaws.com',          # a Send server hands out addresses there for the large files of a vault
             'notes':         'https://dev.send.sgraph.ai/api/vault/append/write/ug9ljyzp',
             'admin-data':    'https://conductor.agents.sovereignweb.site/factory/dinis-cruz/cl-1/send/',   # the files of what waits, who works and the numbers, to read, on five pages of Admin only (Issues__Send #521)
             'admin-issues':  'https://sovereignwebsite.github.io/Issues__Send/',   # the published files of our issues, to read, on /admin/issues/ alone (Issues__Send #515)
             'admin-comments': 'https://api.github.com/repos/SovereignWebsite/Issues__Send/issues/',   # the comments of the issue that is open, to read, with no token, on /admin/issues/, and of those with a question for Dinis on /admin/ (Issues__Send #515, #521)
             'admin-search':  'https://api.github.com/search/issues',   # which of our issues have a question for Dinis, to read, with no token, on /admin/ alone (Issues__Send #521)
             'admin-activity': 'https://maestro.agent.sovereignweb.site/observatory/data/activity.json',   # one file, exactly: what our agents did on GitHub, to read, on /admin/activity/ alone (Issues__Send #1052)
             'feedback':      'https://dev.send.sgraph.ai/api/vault/append/write/lryfuxhaazw6',   # the feedback lane, exactly: only /feedback/ may write to it (Issues__Send #228)
             'feedback-new':  'https://dev.send.sgraph.ai/api/vault/append/write/2jf9zxr7',   # the lane and the vault of answers of cl-2.send.feedback: beside the old pair until that one is empty (Issues__Send #963)
             'answers-new':   'https://dev.send.sgraph.ai/api/vault/read/6p3bxsyt/',
             'answers':       'https://dev.send.sgraph.ai/api/vault/read/fiyd2udj/'}   # the vault with the answers, to read, on /feedback/ alone (Issues__Send #654)   # the write-only box of the counting, exactly (no slash at the end), on counted pages only: not the host, so that nothing else can be sent there (Issues__Send #206)
    QUIET = ('/secret/', '/briefing/', '/contacts/', '/tools/', '/use-cases/ask-for-a-secret/', '/use-cases/between-agents/', '/use-cases/for-one-person/', '/use-cases/send-a-password/', '/use-cases/wifi-for-a-guest/', '/use-cases/write-to-each-other/', '/use-cases/brief-a-board/', '/use-cases/send-an-invitation/', '/use/credit/thanks/')   # closed pages: their policy stays shut (Issues__Send #206, group B)
    NO_WORKER = "worker-src 'none'"          # no page needs a worker, so none may start: no Worker, no SharedWorker, no service worker. It is in every policy, and a page to read, which has no other rule, has this one alone (OPEN). tools/check.py compares every page, and its WORKERS names the exceptions
    OPEN = f'<meta http-equiv="Content-Security-Policy" content="{NO_WORKER}">\n'
    SILENT = ('/use/credit/thanks/',)          # closed, and not even counted: its address comes with the id of a payment (Issues__Send #82, security 30 Dec)

    def closed(self, page):
        """A closed page (QUIET) counts through a sandboxed frame: the word that names it, or None (Issues__Send #206, group B)."""
        if page['url'] in ('/secret/done/', *self.SILENT) or not page['url'].startswith(self.QUIET): return None
        return page['url'].strip('/').replace('/', '-')

    def count_frame(self, page):
        """The frame of a closed page: sg-obs and its config, and a policy that reaches the note host and nothing else. It takes nothing from the page
        that frames it; its address names the page. .htm, not .html: a frame, not a page of the site (no preview, no sitemap)."""
        return ('<!doctype html>\n<html lang="en-GB"><head><meta charset="utf-8">\n'
                f'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; {self.NO_WORKER}; connect-src {self.HOSTS['notes']}; base-uri \'none\'; form-action \'none\'; require-trusted-types-for \'script\'; trusted-types \'none\'">\n'
                '<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">\n'
                f'<title>Counting: {html.escape(page["url"])}</title>\n'
                '<script src="/assets/obs/count-config.js"></script>\n<script src="/assets/obs/sg-obs.js"></script>\n</head><body></body></html>\n')

    ASK = "default-src 'none'; script-src 'self'; worker-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'"
    ASKS = ('/', '/send/', '/sent/', '/open/', '/vaults/')          # the pages with a policy of their own where Ask Send with a model may stand; never Keys and Settings (tests/test_ask.mjs). The pages to read, such as How it works, have no policy, so there mayAsk() of assets/ask/tools.mjs alone decides
    def ask_frame(self):
        """The panel of Ask Send (Issues__Send #951): a frame that the page beside it opens in a sandbox without allow-same-origin, so that it can read nothing of the site, and whose policy
        lets it reach nothing at all: its answers are in its own code. .htm, not .html: a frame, and not a page of the site. website/assets/ask/page.mjs makes the frame."""
        return ('<!doctype html>\n<html lang="en-GB" class="product"><head><meta charset="utf-8">\n'
                f'<meta http-equiv="Content-Security-Policy" content="{self.ASK}">\n'
                '<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1">\n'
                '<title>Ask Send</title>\n<link rel="stylesheet" href="/assets/themes.css"><link rel="stylesheet" href="/assets/ask/panel.css">\n'
                '<script type="module" src="/assets/ask/panel.mjs"></script>\n</head><body></body></html>\n')

    def counted(self, page):
        """Counting (Issues__Send #206): every page but the closed ones under QUIET. A design inside a frame counts nothing (assets/obs/config.js)."""
        if page['url'] == '/secret/done/': return True                                  # the one page after /secret/ that counts its step, once
        return not page['url'].startswith(self.QUIET)                                  # every other page counts its views (Dinis, 24 Dec 2026, 04:19Z); strict ones too, with the note host only

    def policy(self, page):
        """The policy of a page, first in the head, before any script. No inline script or style, and no string can become markup.

        `strict: yes`     scripts from this site and from the pinned release; the page can make no request with fetch.
        `policy: [...]`   an app page. With `server` in the list it loads the API and talks to the Send server that is chosen
                          in Settings. That can be any https address, so this policy has to allow all of them, and
                          assets/policy.js adds a second one that names the server of this browser and the release it runs.
        `fonts: yes`      letters from this site, for a design that has its own.
        `pictures: blob`  /open/, the home page and /send/: a picture, a movie or a sound, from an address that is made in this browser. On /open/ it is what somebody sent
                          (issues 393 and 399). On the other two it is the person's own file, to look at before it goes, and the picture that they hand over (issue 418).
                          assets/app/file-look.js decides what it is, by its first bytes. A blob: address can hold nothing else there:
                          scripts, frames and styles have rules of their own, and those do not take it.
        `pictures: own`   the pages where a secret becomes a picture (issue 406): the card stands in an img, from an address that this browser made from bytes
                          that our own code drew, so that it can be copied, saved and dragged like any picture. No data: address, no movie, no sound, no other site.
        `frames: designs` the home page and the other designs of it: the pop-up shows a design live, in a frame, and only those
                          pages can be in it. Not for a page where somebody gives a file, a secret or a key: there it shows a picture."""
        strict, hosts = page['meta'].get('strict') == 'yes', page['meta'].get('policy')
        if not strict and hosts is None: return ''
        if hosts is not None and self.counted(page): hosts = list(hosts) + ['notes']     # the counter's one address, on counted pages only
        closed = self.closed(page)
        read = lambda f: json.loads((self.root / 'tools' / f).read_text(encoding='utf-8'))
        pin, server = read('api.json'), 'server' in (hosts or [])
        release = f"{pin.get('served', pin['host'])}/{pin['release']}/"          # served from this site, byte for byte: 'self' covers it
        scripts, extra = ["'self'"], ''
        if (strict or server or page['meta'].get('api') == 'yes') and release.startswith('https:'): scripts.append(release)
        hashes = {}
        if server or page['meta'].get('api') == 'yes':            # the browser checks every module of the API against its hash, static or dynamic
            hashes = {release + f: 'sha256-' + base64.b64encode(bytes.fromhex(e['sha256'])).decode() for f, e in read('api-manifest.json')['entries'].items() if f.endswith(('.js', '.mjs')) and not f.startswith('tests/')}
        table = self.import_map(hashes)
        scripts.append("'sha256-" + base64.b64encode(hashlib.sha256(table.encode()).digest()).decode() + "'")
        extra = f'<script type="importmap">{table}</script>\n'
        if server:
            default = re.search(r"id: 'prod',.*?endpoint: '([^']+)'", (self.root / 'website/assets/app/api.js').read_text(encoding='utf-8')).group(1)
            keyring = ' data-keyring' if 'keyring' in hosts else ''
            extra += f'<script src="/assets/policy.js" data-api="{release if release.startswith("https:") else ""}" data-server="{default}" data-connect="{" ".join(self.HOSTS[h] for h in hosts if h in self.HOSTS)}"{keyring}></script>\n'
        rules = ["default-src 'none'", 'script-src ' + ' '.join(scripts), "style-src 'self'", "img-src 'self'" + {'blob': " blob:; media-src blob:", 'own': ' blob:'}.get(page['meta'].get('pictures'), ''), "manifest-src 'self'", self.NO_WORKER] + (["font-src 'self'"] if page['meta'].get('fonts') == 'yes' else []) + (['connect-src https:'] if server else ['connect-src ' + ' '.join(self.HOSTS[h] for h in hosts)] if hosts else []) + (
                ['frame-src ' + ' '.join(self.cfg['host'] + ('/index.html' if d['href'] == '/' else d['href']) for d in self.designs()[1])] if page['meta'].get('frames') == 'designs' else []) + [
                 "base-uri 'none'", "form-action 'none'", "require-trusted-types-for 'script'", 'trusted-types ' + ('send-vault' if {'vault-files', 'answers'} & set(hosts or []) else "'none'")]     # the vault library loads its own files, see send-vault.js
        if page['meta'].get('frames') == 'secret': rules.insert(-4, 'frame-src ' + self.cfg['host'] + '/secret/')     # /open/: the page for secrets in a hidden frame, which shows a secret with no connection (Issues__Send #749, security 29 Dec)
        cases = json.loads((self.root / 'website/data/use-cases.json').read_text(encoding='utf-8')); cases = cases if isinstance(cases, list) else cases.get('cases') or next(iter(cases.values()))
        boxes = {f"/use-cases/{c['id']}/" for c in cases if isinstance(c, dict) and (c.get('page') or {}).get('product') == 'file'}          # the use cases that hold the box of /send/ ask whom it can, and no other
        if page['url'] in {'/', '/open/', '/send/', '/feedback/'} | boxes:          # a picture with a briefing in it is shown in a frame of a page that can talk to nobody (Issues__Send #857, security 29 Dec)
            at = next((i for i, r in enumerate(rules) if r.startswith('frame-src ')), None)
            if at is None: rules.insert(-4, 'frame-src ' + self.cfg['host'] + '/briefing/')
            else: rules[at] += ' ' + self.cfg['host'] + '/briefing/'
        if closed: rules.insert(-4, 'frame-src ' + self.cfg['host'] + '/count/')     # the counting frame only; connect-src stays shut (Issues__Send #206)
        elif (server or page['url'] in self.DRAWER) and not strict and page['url'] not in {'/feedback/', '/admin/drive-check/'}:          # the drawer of messages (Issues__Send #654): a frame of /feedback/ and nothing else, only where the page may talk to any server already, so that it adds no reach (security round 277), and on the pages of Admin that DRAWER names, where Dinis answers (#228, 30 December 2026). Not on Drive check: it holds a key of Google in memory, which the drawer could read
            drawer, at = f"{self.cfg['host']}/feedback/" + (f" {self.cfg['host']}/ask/panel.htm" if server else '') + (' https://ask.send.sgit.ai/' if server and page['url'] in self.ASKS else ''), next((i for i, r in enumerate(rules) if r.startswith('frame-src ')), None)
            if at is None: rules.insert(-4, 'frame-src ' + drawer)
            else: rules[at] += ' ' + drawer
        referrer = '<meta name="referrer" content="no-referrer">\n' if strict else ''        # an app page keeps the default: Google checks where a request with our key comes from
        return f'<meta http-equiv="Content-Security-Policy" content="{"; ".join(rules)}">\n{referrer}{extra}'

    def import_map(self, hashes=None):
        """An import of /assets/ from this page, import() included, finds this build's copy (tools/versions.py); with the hashes of the API."""
        return json.dumps({'imports': {'/assets/': f'/r/{self.rid}/assets/'}, **({'integrity': hashes} if hashes else {})}, separators=(',', ':'))

    def breadcrumbs(self, page):
        parts = [x for x in page['url'].split('/') if x]
        trail = [('Home', '/')]
        for i, part in enumerate(parts[:-1]):
            url = '/' + '/'.join(parts[:i + 1]) + '/'
            sec = next((q for q in self.pages if q['url'] == url), None)
            trail.append((sec['title'], url) if sec else (part, ''))
        trail.append((page['title'], ''))

        # Issue 224: mark the two links to a short answer. Keep the final " / title" together for translation.
        marked = len(parts) == 2 and parts[0] == 'answers' and bool(trail[1][1])
        schema = ' itemscope itemtype="https://schema.org/BreadcrumbList"' if marked else ''
        def crumb(position, name, url):
            label = html.escape(name)
            if not url: return label
            if not marked: return f'<a href="{url}">{label}</a>'
            return (f'<span itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">'
                    f'<a itemprop="item" href="{url}"><span itemprop="name">{label}</span></a>'
                    f'<meta itemprop="position" content="{position}"></span>')
        items = [crumb(i, name, url) for i, (name, url) in enumerate(trail, 1)]
        return f'<nav class="sg-crumbs" aria-label="Breadcrumb"{schema}>' + ' / '.join(items) + '</nav>'

    def chrome(self, page, body_html, headings):
        c, v = self.cfg, self.version
        title = page['title'] if page['url'] == '/' else f'{page["title"]}, {c["name"]}'
        desc  = page['description'] or c['description']
        crumbs = ''
        product = page['meta'].get('look') == 'product'           # the wide look of assets/product.css
        design = str(page['meta'].get('design') or '')            # one of the home pages of /designs/: its own top, main part and foot, and its own CSS file
        if page['url'] != '/' and not product and page['meta'].get('crumbs') != 'no':          # the doors of /secret/ change the address with no load
            crumbs = self.breadcrumbs(page)
        toc = ''
        hs = [h for h in headings if h[0] == 2]
        if len(hs) >= 3 and page['url'] != '/':
            toc = '<nav class="sg-toc" aria-label="On this page"><p>On this page</p><ul>' + ''.join(f'<li><a href="#{a}">{html.escape(t)}</a></li>' for _, a, t in hs) + '</ul></nav>'
        twin = '/' + page['twin']
        policy = self.policy(page)
        first = ('<script src="/assets/boot.js"></script>\n' if page['meta'].get('boot') == 'yes' else '') + (page['meta']['first'] + '\n' if page['meta'].get('first') else '')   # boot.js first: never a page dead in silence; a script that must run before anything else on the page
        robots = '<meta name="robots" content="noindex">\n' if page['meta'].get('index') == 'no' else ''
        look = '<link rel="stylesheet" href="/assets/product.css">\n' if product or page['url'].startswith('/admin/') else ''
        if page['url'].startswith('/tools/') and page['url'] != '/tools/':       # the tools have a menu of their own: back to all of them, and from one to the next
            each = ''.join(f'<a href="{s["href"]}"{" aria-current=" + chr(34) + "page" + chr(34) if s["href"] == page["url"] else ""}>{html.escape(s["title"])}</a>' for s in self.cfg['tools'])
            body_html = f'<nav class="t-nav" aria-label="Tools"><a class="t-all" href="/tools/">All tools</a><div>{each}</div></nav>\n{body_html}'
        admin = page['url'].startswith('/admin/')               # the menu of Admin stays beside every page of it (Issues__Send #521)
        main = (f'<main id="main" class="h" tabindex="-1">\n{body_html}\n</main>' if product else
                f'{crumbs}\n<div class="sg-page{" with-toc" if toc else ""}">\n<main id="main" tabindex="-1">\n{body_html}\n</main>\n{toc}\n</div>')
        if self.copied() and not page['url'].strip('/').split('/')[0] in c['copy']['tool']: main = f'<aside class="sg-warn copy-says" aria-label="Whose site this is"><p>{self.copied()}</p></aside>\n{main}'
        if admin: main = f'<div class="a-frame">\n{self.admin_menu(page["url"])}\n<div class="a-in">\n{main}\n</div>\n</div>'
        styles = '/assets/themes.css', f'/assets/designs/{design}.css' if design else '/assets/site.css'
        counting = ('<script src="/assets/obs/config.js" defer></script>\n<script src="/assets/obs/sg-obs.js" defer></script>\n' if self.counted(page) else
                    f'<script src="/assets/obs/frame.js" data-count="/count/{self.closed(page)}.htm" data-host="{self.cfg["host"].split("//")[1]}" defer></script>\n' if self.closed(page) else '')
        counts = (self.copied() + ' This copy counts nothing.') if self.copied() else ('This site counts page views, six steps, the files chosen and sent, what was begun and not finished, and when its own code does not load, without cookies, with a random number for this browser and without knowing who you are: <a href="/about/privacy/">what it counts, and the switch</a> · <span data-sg-obs-panel></span>' if self.counted(page) else
                  'This page counts nothing: <a href="/about/privacy/">what this site counts, and the switch</a>.' if page['url'] in self.SILENT else
                  'This page counts that it was opened, and nothing that you type, choose or make on it: <a href="/about/privacy/">what this site counts, and the switch</a>.')
        wide = '\n<script src="/assets/wide.js" defer></script>' if re.search(r'<(table|pre)[ >]', body_html) and not page['url'].startswith(('/open/', '/secret/')) else ''          # a table or some code that is wider than the screen, with the keyboard. On those two what they have fits, and tests/test_pages.mjs says when it does not
        whole = f'<a class="d-skip" href="#main">Skip to the page</a>\n{self.designs_bar(design)}\n{body_html}\n<aside class="d-legal" aria-label="About this site"><p>{c["footer"]} <a href="{twin}">This page as markdown</a></p><p class="counts">{counts}</p></aside>' if design else ''
        langs = ' '.join(lang.languages(self.root)) if 'data-lang lang=' in body_html else ''; own_words = f' data-langs="{langs}"' if langs else ''          # it changes its language by itself: lang-first.js
        page_html = f'''<!doctype html>
<html lang="en-GB"{own_words}{' class="product"' if product or admin else f' class="d d{design}"' if design else ''}>
<head>
<meta charset="utf-8">
{policy or self.OPEN + f'<script type="importmap">{self.import_map()}</script>' + chr(10)}{first}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
{robots}<link rel="canonical" href="{html.escape(c['host'] + page['url'])}">
<link rel="alternate" type="text/markdown" href="{twin}">
<link rel="license" href="https://creativecommons.org/licenses/by/4.0/">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/app-icon-180.png">
<link rel="manifest" href="/assets/app.webmanifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{html.escape(c['name'])}">
<meta property="og:title" content="{html.escape(page['title'])}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{html.escape(c['host'] + page['url'])}">
{self.preview_tags(title, desc, page['url'])}
{self.designs_script(page)}<script src="/assets/theme.js"></script>
<script src="/assets/persona-paint.js"></script>{chr(10) + '<script src="/assets/lang-first.js"></script>' if langs else ''}
{lang.others(page['url'], self.root)}
<link rel="stylesheet" href="{styles[0]}">
{'<link rel="stylesheet" href="/assets/designs/bar.css">' + chr(10) if design else ''}<link rel="stylesheet" href="{styles[1]}">
{look}{'' if design else '<script src="/assets/nav.js" defer></script>'}
{counting}{wide}
{'<link rel="stylesheet" href="/assets/admin.css">' + chr(10) + '<script src="/assets/admin-menu.js" defer></script>' + chr(10) if admin else ''}{page['meta'].get('head', '')}
{self.MODULES if '<script type="module"' in body_html else ''}</head>
<body data-page="{html.escape(page['url'])}">
{whole or self.frame(page, main, twin)}
</body>
</html>
'''
        return start_script(page_html, self.root / 'website') if policy else page_html

    MODULES = '<!-- modules -->\n'         # build() puts one line here for each module of the page, when all of them are written

    def frame(self, page, main, twin):
        """The top, the main part and the foot of every page that is not a design of its own."""
        counts = (self.copied() + ' This copy counts nothing.') if self.copied() else ('This site counts page views, six steps, the files chosen and sent, what was begun and not finished, and when its own code does not load, without cookies, with a random number for this browser and without knowing who you are: <a href="/about/privacy/">what it counts, and the switch</a> · <span data-sg-obs-panel></span>' if self.counted(page) else
                  'This page counts nothing: <a href="/about/privacy/">what this site counts, and the switch</a>.' if page['url'] in self.SILENT else
                  'This page counts that it was opened, and nothing that you type, choose or make on it: <a href="/about/privacy/">what this site counts, and the switch</a>.')
        c, v = self.cfg, self.version
        return f'''<a class="sg-skip" href="#main">Skip to the page</a>
<header class="sg-header">
<nav class="site" aria-label="Site">
<div class="row">
{self.logo('/', f'<a class="sg-badge ver" href="/versions/" data-version="{html.escape(v["version"])}" title="released {html.escape(v["date"])}">{html.escape(v["version"])} <b>{html.escape(c["stage"])}</b></a>')}
<button class="nav-toggle" type="button" aria-expanded="false">Menu</button>
<div class="nav-items">{self.nav_html(page)}</div>
{lang.bar(page['url'], root=self.root)}
{self.credit_html(page) if self.AMOUNT_IN_THE_BAR else ''}{self.yours_html(page)}
</div>
</nav>
</header>
{main}
<footer class="sg-footer"><div class="sg-foot">
<div class="sg-foot__cols">
{self.foot_html()}</div>
<p class="counts">{counts}</p>
<p>{c['footer']}</p>
<p>{lang.foot(page['url'], self.root)}<a href="{twin}">This page as markdown</a> · <a href="/llms.txt">llms.txt</a> · {c['network']}</p>
</div></footer>'''

    def logo(self, home='', beside=''):
        """The logo and, small below it, the address of the site, so that people still read where they are. "brand" in site.json has the name and the file of the logo,
        which is in the page itself: no request, and it is there with the first paint. Without a "logo" the name stands in letters, so another name never has our bird.
        home: with one link to that page, which covers the address too, for the top of a page. beside: the version, small and beside the address. Without a home: for <!-- logo --> in a design of the home page."""
        name, file, site = html.escape(self.cfg['brand']['name']), self.cfg['brand'].get('logo'), f'<span class="sg-logo__site">{html.escape(self.cfg["cname"])}</span>'
        sign = (self.root / file).read_text(encoding='utf-8').strip().replace('<svg ', '<svg aria-hidden="true" ' if home else f'<svg role="img" aria-label="{name}" ', 1) if file else f'<b class="sg-logo__name">{name}</b>'
        return f'<div class="sg-logo"><a class="brand" href="{home}" aria-label="{name}, home">{sign}</a><span class="sg-logo__line">{site}{beside}</span></div>' if home else f'<span class="sg-logo">{sign}{site}</span>'

    def designs_bar(self, here):
        """The slim bar that leads from one design of the home page to the next."""
        names = self.designs()[1]
        links = ''.join(f'<a href="{html.escape(d["href"])}" data-design="{d["n"]}"{" aria-current=" + chr(34) + "page" + chr(34) if str(d["n"]) == here else ""} title="{html.escape(d["name"])}">{d["n"]}<span> {html.escape(d["name"])}</span></a>' for d in names)
        return f'<nav class="d-bar" aria-label="Choose a design"><b>Choose a design</b>{links}<a href="/designs/" data-designs>See all</a><a class="ver" href="/versions/" data-version="{html.escape(self.version["version"])}">{html.escape(self.version["version"])}</a></nav>'

    def twin_text(self, page, body_html):
        c, v = self.cfg, self.version
        if page.get('twin_md'):
            return (f"*Source: <{c['host']}{page['url']}> · {c['name']} {v['version']} · generated from the same data as the page, so the two cannot drift.*\n\n" + page['twin_md'])
        head = (f"# {page['title']}\n\n"
                + (f"> {page['description']}\n\n" if page['description'] else '')
                + f"*Source: <{c['host']}{page['url']}> · {c['name']} {v['version']} · this file is generated from the same content as the page, "
                  f"so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*\n\n---\n\n")
        if page['kind'] == 'md':
            body = re.sub(r'\[\[(\w+)\]\]', r'\1', self.expand(page['body']))
            if page['meta'].get('date'):
                m = page['meta']
                body = f"By {m.get('author', '')} · {m.get('date', '')} · {m.get('status', '')}\n\n" + (f"**Summary:** {m['summary']}\n\n" if m.get('summary') else '') + body
            body = re.sub(r'^!shot\s+(\S+)\s*\|\s*(\S*)\s*\|\s*(.*?)\s*(?:\|\s*\w+)?\s*$', lambda mm: f'![{mm.group(3)}]({mm.group(2)}{mm.group(1)})\n\n*{mm.group(3)}*', body, flags=re.M)
            return head + body.strip() + '\n'
        if page['meta'].get('guide'): return head + self.guide(page['meta']['guide'], body_html)
        return head + (self.parts(page['source'], twin=True) if '<!-- part: ' in page.get('source', '') else html_to_md(body_html))

    def guide(self, name, body_html):
        """The text of a page, or of a product on it, that shows one screen at a time: read from top to bottom, its screens do not follow each other. So the twin has
        website/data/guides/<name>.md, and the build stops when that quotes a button or a sentence, in `backticks`, that the page does not have."""
        text = (self.root / 'website' / 'data' / 'guides' / f'{name}.md').read_text(encoding='utf-8')
        have = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', body_html))) + ''.join(f.read_text(encoding='utf-8') for folder in (('secret',) if name == 'secret' else ('secret', 'app')) for f in (self.root / 'website' / 'assets' / folder).glob('*.*js'))
        gone = [q for q in re.findall(r'`([^`]+)`', text) if q not in have]
        if gone: raise SystemExit(f"website/data/guides/{name}.md quotes what the page does not say: {gone}")
        return text

    # --- build

    def preview_problem(self):
        """Why a preview picture cannot be used, or ''."""
        for p in [self.cfg['preview'], *self.cfg.get('previews', [])]:
            for image in [p['image'], *p.get('local', {}).values()]:
                problem = self.picture_problem(dict(p, image=image))
                if problem: return problem
        return ''

    def picture_problem(self, p):
        """Chats want a JPEG of 1200 by 630, and give up on a heavy one."""
        f = self.root / 'website' / p['image'].lstrip('/')
        if not f.exists():
            tool = 'preview-pt' if 'letters-pt' in p['image'] else 'preview'
            return f'{p["image"]} is missing: node tools/{tool}.mjs'
        b, at = f.read_bytes(), 2
        if b[:2] != b'\xff\xd8': return f'{p["image"]} is not a JPEG'
        if len(b) > 300_000: return f'{p["image"]} is over 300 KB'
        while b[at + 1] not in (0xc0, 0xc1, 0xc2): at += 2 + int.from_bytes(b[at + 2:at + 4], 'big')
        size = int.from_bytes(b[at + 7:at + 9], 'big'), int.from_bytes(b[at + 5:at + 7], 'big')
        return '' if size == (p['width'], p['height']) else f'{p["image"]} is {size[0]} by {size[1]}'

    def build(self, out=WWW):
        if self.preview_problem(): raise SystemExit('the preview picture: ' + self.preview_problem())
        self.collect()
        try:
            from storyboards import Storyboards
            sbs = Storyboards(self)
            problems = sbs.problems(self.pages)
            if problems: raise SystemExit('storyboards:\n  ' + '\n  '.join(problems))
            extra = sbs.pages()
        except ImportError:
            extra = []
        self.pages += extra
        self.pages.sort(key=lambda p: p['url'])
        old = versions.save_old(WWW)                                # the release before and the frozen code, from the committed www/
        if out.exists(): shutil.rmtree(out)
        out.mkdir(parents=True)
        shutil.copytree(self.root / 'website' / 'assets', out / 'assets')
        (out / free.FILE).write_text(free.module(self.free), encoding='utf-8')
        lang.write(out, self.root)                                  # the other languages, from website/lang/ (tools/lang.py)
        usage.write(out, self)                                      # what the log of usage may write (tools/usage.py)
        rendered = []
        for page in self.pages:                                    # first every body, for the files that pages make (people-to-add.js), which are code too
            body, headings = self.render_body(page); rendered.append((page, body, headings))
            for rel, data in page.get('files', {}).items():
                (out / rel).parent.mkdir(parents=True, exist_ok=True)
                (out / rel).write_text(data, encoding='utf-8')
        listed = []
        self.rid = rid = versions.place(out, old, listed)           # one version of the code for each page (tools/versions.py)
        files.write(out, self.version, rid, listed)                 # its list, with the size and SHA-256 of each file, hashed as they were written (tools/files.py, Issues__Send #528)
        previews = versions.preview_urls(out, self.cfg)
        static = self.root / 'website' / 'static'
        if static.exists():
            shutil.copytree(static, out, dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__'))
            for f in static.rglob('*.html'): (out / f.relative_to(static)).write_text(versions.rewrite(f.read_text(encoding='utf-8'), rid, previews), encoding='utf-8')
        full = []
        for page, body, headings in rendered:
            (out / page['out']).parent.mkdir(parents=True, exist_ok=True)
            (out / page['out']).write_text(versions.rewrite(self.chrome(page, body, headings), rid, previews), encoding='utf-8')
            twin = (f'> {self.copied()}\n\n' if self.copied() else '') + self.twin_text(page, body)
            (out / page['twin']).write_text(twin, encoding='utf-8')
            if page['url'] not in self.SILENT and not page['url'].startswith('/designs/'): full.append(twin)          # the old designs of the home page say what was true when they were drawn, as "Opening is free" (#82)
        for page in self.pages:
            f = out / page['out']; text = f.read_text(encoding='utf-8')
            if self.MODULES in text: f.write_text(text.replace(self.MODULES, modules.links(text, lambda a: (out / a).read_text(encoding='utf-8'))), encoding='utf-8')
        other = lang.write_pages(out, lambda t, images: versions.rewrite(t, rid, images), lambda t: modules.links(t, lambda a: (out / a).read_text(encoding='utf-8')), self.root)          # /pt/examples/ and the others
        self.other_twins(out, other)
        for page in self.pages:                                    # the counting frames of the closed pages (Issues__Send #206, group B)
            if self.closed(page): (out / 'count').mkdir(exist_ok=True); (out / 'count' / f'{self.closed(page)}.htm').write_text(versions.rewrite(self.count_frame(page), rid), encoding='utf-8')
        (out / 'ask').mkdir(exist_ok=True); (out / 'ask/panel.htm').write_text(versions.rewrite(self.ask_frame(), rid), encoding='utf-8')          # the panel of Ask Send (Issues__Send #951)
        self.ask_texts(out); self.ask_versions(out)
        (out / 'version.json').write_text(json.dumps(self.version) + '\n', encoding='utf-8')
        (out / 'version.js').write_text(f'export default {json.dumps(self.version["version"])}\n', encoding='utf-8')          # the same as code: the policy of our main pages lets them load that from here, and not read version.json (obs/missing.js)
        (out / 'llms.txt').write_text(self.llms_txt(), encoding='utf-8')
        (out / 'llms-full.txt').write_text(self.llms_txt() + '\n\n' + ('\n\n' + '=' * 78 + '\n\n').join(full), encoding='utf-8')
        (out / 'sitemap.xml').write_text(self.sitemap(), encoding='utf-8')
        (out / 'robots.txt').write_text(f"User-agent: *\nAllow: /\nSitemap: {self.cfg['host']}/sitemap.xml\n", encoding='utf-8')
        (out / '.nojekyll').write_text('', encoding='utf-8')
        if self.cfg.get('cname'): (out / 'CNAME').write_text(self.cfg['cname'] + '\n', encoding='utf-8')
        return self.pages

    def ask_texts(self, out):
        """/ask/text/<language>/<page>.mjs: the text copy (index.md) of each page that Ask Send may read to a model, as a module. The policy of /send/ and the other app pages lets them ask nothing of our own
        site, and that stays so; a script of our own they may load (Issues__Send #933). The pages are those of PAGES in website/assets/ask/tools.mjs."""
        code = (self.root / 'website/assets/ask/tools.mjs').read_text(encoding='utf-8'); listed = re.search(r'export const PAGES = \{(.*?)\n\}', code, re.S)[1]
        for url, more in re.findall(r"'(/[a-z/-]*)': (\{[^}]*\}|w\()", listed):
            for lang_ in ('en', 'pt'):
                f = out / ('' if lang_ == 'en' or 'one: true' in more else lang_) / url.strip('/') / 'index.md'
                if not f.exists(): raise SystemExit(f'Ask Send can read {url}, and {f.relative_to(out)} is not there')
                to = out / 'ask/text' / lang_ / f"{url.strip('/').replace('/', '-') or 'home'}.mjs"; to.exists() and sys.exit(f'Ask Send: two pages would have the text {to.relative_to(out)}'); to.parent.mkdir(parents=True, exist_ok=True)
                to.write_text(f'/* Made by the build from {f.relative_to(out).as_posix()}. */\nexport default {json.dumps(f.read_text(encoding="utf-8"), ensure_ascii=False)}\n', encoding='utf-8')

    def ask_versions(self, out):
        """/ask/text/versions.mjs: the newest thirty of our versions, for a model that is asked what changed (Issues__Send #1051). Only what /versions/ shows to everybody."""
        data = json.loads((self.root / 'website/data/versions.json').read_text(encoding='utf-8'))['versions'][:30]
        (out / 'ask/text/versions.mjs').write_text('/* Made by the build from website/data/versions.json. */\nexport default ' + json.dumps([{k: v.get(k, '') for k in ('version', 'date', 'title', 'notes')} for v in data], ensure_ascii=False) + '\n', encoding='utf-8')

    def other_twins(self, out, made):
        """Issues__Send #951: each page in another language has its own text copy beside it (/pt/tools/index.md), read from its own translated page, and that page
        points to it, not to the English one; /pt/llms.txt lists them, and the llms.txt of the site names it. Nothing new to translate: the words are the page's own."""
        c, v, by = self.cfg, self.version, {}
        for url in made:
            f = out / url.strip('/') / 'index.html'; t = f.read_text(encoding='utf-8'); code = url.split('/')[1]
            main, en = re.search(r'<main\b[^>]*>(.*)</main>', t, re.S), re.search(r'<link rel="alternate" type="text/markdown" href="([^"]+)">', t)
            if not main: continue
            title, desc = html.unescape(re.search(r'<title>(.*?)</title>', t, re.S)[1]), html.unescape(re.search(r'<meta name="description" content="([^"]*)"', t)[1])
            md = url + 'index.md'
            (out / md.strip('/')).write_text(f"*<{c['host']}{url}> · {c['name']} {v['version']}*\n\n# {title}\n\n> {desc}\n\n---\n\n" + re.sub(r'\n{3,}', '\n\n', '\n'.join(l.strip() for l in html_to_md(main[1]).split('\n'))).strip() + '\n', encoding='utf-8')          # an app page indents its lines, which markdown would read as code
            if en: f.write_text(t.replace(f'type="text/markdown" href="{en[1]}">', f'type="text/markdown" href="{md}">').replace(f'<a href="{en[1]}">', f'<a href="{md}">'), encoding='utf-8')
            by.setdefault(code, []).append(f'- [{title}]({md}): {desc}')
        for code, lines in by.items():
            (out / code / 'llms.txt').write_text(f"# {c['name']} ({code})\n\n> {c['host']}/{code}/\n\nSite version: {v['version']} ({v['date']}). Every page below has its text copy at the same path, index.md in place of the page.\n\n## Pages\n\n" + '\n'.join(lines) + '\n', encoding='utf-8')
        self.other_llms = sorted(by)

    def llms_txt(self):
        c, v = self.cfg, self.version
        lines = [f"# {c['name']}", '', f"> {c['description']}", '', f"Site version: {v['version']} ({v['date']}). {c['llms_intro']}", '',
                 'Every HTML page has a markdown twin at the same path with the extension swapped; links inside the markdown point at pages. '
                 'If your tooling cannot follow links, fetch /llms-full.txt: every page in one request, but for the old designs of the home page.', '', '## Pages', '']
        for p in self.pages:
            if p['url'] in self.SILENT: continue
            lines.append(f"- [{p['title']}]({'/' + p['twin']}): {p['description']}")
        for extra in c.get('llms_extra', []):
            lines.append(f"- {extra}")
        for code in getattr(self, 'other_llms', []):
            lines.append(f"- [The pages in {code}](/{code}/llms.txt): each with its own text copy (#951)")
        return '\n'.join(lines) + '\n'

    def sitemap(self):
        today = self.version['date']
        urls = ''.join(f"<url><loc>{html.escape(self.cfg['host'] + u)}</loc><lastmod>{today}</lastmod></url>" for u in [*(p['url'] for p in self.pages if p['meta'].get('index') != 'no'), *(f'/{c}{u}' for c in lang.languages(self.root) for u in lang.whole(self.root))])
        return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n'


if __name__ == '__main__':
    import sys
    s = Site(); pages = s.build()
    print(f'built {len(pages)} pages into {WWW.relative_to(ROOT)}')

"""usage.py: what the log of usage may write (Issues__Send #82): the units and their prices, from website/data/usage-units.json, and the pages of the site. The build writes them as assets/usage/units.mjs,
so that no page asks for a file, and a closed page can use it too. The file of units is a copy of the one that cl-1.send.billing keeps; its SHA-256 stands beside it, and the gate compares them (cl-1.security.semgrep, 31 December 2026)."""
import hashlib
import json
import re

# what stands in the log as "a private page", with the price and no name (cl-1.security.semgrep, 31 December 2026)
PRIVATE = ('/secret/', '/open/', '/tools/read-a-key/', '/keys/', '/login/', '/contacts/')
UNITS = ('page', 'press')          # of the units that stand around the jobs, the ones that are written down today
JOBS = ('send-a-file', 'pass-a-password')          # the jobs whose steps the pages tell (app/send.js). The others in the file are not built yet


def wrong(root):
    """What is not right with the copy, or None."""
    data, said = (root / 'website/data/usage-units.json').read_bytes(), (root / 'website/data/usage-units.sha256').read_text(encoding='utf-8').strip()
    return None if hashlib.sha256(data).hexdigest() == said else 'website/data/usage-units.json is not the file that was read: its SHA-256 is another one than in website/data/usage-units.sha256'


def write(out, site):
    """assets/usage/units.mjs. A page is '' (open), 'closed' (one line, and no press) or 'private' (the same, with no name)."""
    if problem := wrong(site.root): raise SystemExit(problem)
    around = {u['id']: u['price'] for u in json.loads((site.root / 'website/data/usage-units.json').read_text(encoding='utf-8'))['around']}
    prices = {u: around[u] for u in UNITS}
    if not all(isinstance(p, int) and 0 <= p <= 1000 for p in prices.values()): raise SystemExit('usage-units.json: a price is 0 to 1000 tenths of a penny')
    every, jobs = {j['id']: j for j in json.loads((site.root / 'website/data/usage-units.json').read_text(encoding='utf-8'))['jobs']}, {}
    for j in (every[i] for i in JOBS):
        if sum(s['price'] for s in j['steps']) > j['price']: raise SystemExit(f"usage-units.json: the steps of {j['id']} cost more than the job")
        jobs[j['id']] = {'name': j['name'], 'price': j['price'], 'steps': [[s['id'].split('.')[-1], s['name'], s['price']] for s in j['steps']]}
    pages = {}
    for p in site.pages:
        url = p['url']
        if url in site.SILENT or not re.fullmatch(r'/(?:[a-z0-9._-]+/)*', url): continue
        pages[url] = 'private' if url.startswith(PRIVATE) else 'closed' if site.closed(p) or not site.counted(p) else ''
    (out / 'assets/usage/units.mjs').write_text('/* Made by the build (tools/usage.py). Prices in tenths of a penny. */\n' f'export const PRICE = {json.dumps(prices)}\nexport const JOBS = {json.dumps(jobs)}\nexport const PAGES = {json.dumps(pages, separators=(",", ":"))}\n', encoding='utf-8')

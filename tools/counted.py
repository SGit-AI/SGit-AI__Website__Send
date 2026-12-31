"""counted.py: every new feature says what is counted of it (Issues__Send #855; Dinis, 29 December 2026: "a recurring check to make sure that we are capturing the stats").

  python3 tools/counted.py [<features.json>]    says what is wrong. tools/check.py asks the same, so a version without it stops the gate

A row of website/data/features.json that names v0.2.50 or a later version has a field `counted`. It is one of these:
  "file.sent"                  a step of website/assets/obs/count.js; several with a comma between them
  "no: the page is closed"     nothing is counted, and why, in one sentence
A step is in STEPS of count.js (or APART of app/files-count.js, the five file counts of #853 and #1108), and /about/privacy/ says it: a line of its list has data-step with the name. So nothing is counted that the page does not say, and it says nothing that is not counted.

The same for the list of jobs and steps that a browser writes for its person (website/data/usage-units.json, the copy of cl-1.send.billing's catalogue): each step, and each thing around the jobs, has a field `count`. It is "page view", a step as above, or "no: " and why. A job says in its `count` how it begins and ends, each in the same way (Dinis, 31 December 2026: the count is to be aligned with the billing).
"""
import json
import re
import sys
from pathlib import Path

ROOT, FROM = Path(__file__).resolve().parent.parent, (0, 2, 50)


def steps(code, files=''):
    """The names in STEPS of count.js, and those of APART in app/files-count.js: the five file counts that go on their own (Issues__Send #853, #1108)."""
    found = re.search(r'^export const STEPS = \[([^\]]*)\]', code, re.M)
    apart = re.search(r'^export const APART = \{([^}]*)\}', files, re.M)
    names = re.findall(r"'([\w.-]+)'", found[1]) if found else []
    return names + [n for n in (re.findall(r"'([\w.-]+)'\s*:", apart[1]) if apart else []) if n not in names]


def named(page):
    """The steps that /about/privacy/ says, each on the line of its list that says it."""
    return [s for line in re.findall(r'<li data-step="([^"]*)"', page) for s in line.split()]


def wrong(features, code, page, files=''):
    known, said = steps(code, files), named(page)
    if not steps(code): yield 'website/assets/obs/count.js: no list of STEPS was found'
    for s in known:
        if said.count(s) != 1: yield f'/about/privacy/ has to say the step {s} once: <li data-step="{s}">. It counts, and the page has it {said.count(s)} times'
    for s in sorted(set(said) - set(known)): yield f'/about/privacy/ says the step {s}, and website/assets/obs/count.js does not count it'
    for row in (f for part in features['sections'] for f in part['features']):
        text = f"{row['feature']} {row.get('since', '')} {row.get('evidence', '')}"
        new = any(tuple(map(int, v)) >= FROM for v in re.findall(r'\bv(\d+)\.(\d+)\.(\d+)\b', text)); at, has = f'website/data/features.json: "{row["feature"][:60]}"', row.get('counted')
        if has is None:
            if new: yield f'{at} is new and does not say what is counted. Give it "counted": a step of assets/obs/count.js, or "no: " and why'
        elif not isinstance(has, str): yield f'{at}: "counted" is a text'
        elif re.match(r'no\b', has):
            why = has[3:].strip() if has.startswith('no:') else ''
            if len(why) < 15 or ' ' not in why: yield f'{at} counts nothing, and does not say why. Write "no: " and one sentence'
        else:
            for s in (x.strip() for x in has.split(',')):
                if s not in known: yield f'{at} is counted by "{s}", and that is no step of assets/obs/count.js: {", ".join(known)}'



def units(catalogue, known):
    """The list of jobs and steps: each `count` is true, and no step is without one."""
    def one(at, has):
        if not isinstance(has, str): return f'{at} does not say what is counted. Give it "count": "page view", a step that is counted, or "no: " and why'
        if has.startswith('no:'): return None if len(has[3:].strip()) >= 10 and ' ' in has[3:].strip() else f'{at} is not counted, and does not say why. Write "no: " and some words'
        if has != 'page view' and has not in known: return f'{at} is counted by "{has}", and nothing counts that: {", ".join(known)}'

    def walk(step, at):
        inside = step.get('steps')
        if not inside: yield one(at, step.get('count'))
        for s in inside or []: yield from walk(s, f'website/data/usage-units.json: "{s.get("id")}"')
    jobs = catalogue.get('jobs')
    if not jobs or not catalogue.get('around'): yield 'website/data/usage-units.json: no jobs, or nothing around them, was found'
    for job in jobs or []:
        at, has = f'website/data/usage-units.json: the job "{job.get("id")}"', job.get('count')
        if not isinstance(has, dict) or not has: yield f'{at} does not say in "count" how its beginning and its end are counted'
        else: yield from filter(None, (one(f'{at}, "{k}",', v) for k, v in has.items()))
        yield from filter(None, walk(job, at)) if job.get('steps') else [f'{at} has no steps']
    for a in catalogue.get('around') or []: yield from filter(None, [one(f'website/data/usage-units.json: "{a.get("id")}"', a.get('count'))])


def main(args):
    read = lambda p: (ROOT / p).read_text(encoding='utf-8')
    known = steps(read('website/assets/obs/count.js'), read('website/assets/app/files-count.js'))
    return list(units(json.loads(read('website/data/usage-units.json')), known)) + list(wrong(json.loads(Path(args[0]).read_text(encoding='utf-8') if args else read('website/data/features.json')), read('website/assets/obs/count.js'), read('website/pages/about/privacy/index.html'), read('website/assets/app/files-count.js')))


if __name__ == '__main__':
    found = main(sys.argv[1:]); print('\n'.join(found) or 'every new feature says what is counted'); sys.exit(1 if found else 0)

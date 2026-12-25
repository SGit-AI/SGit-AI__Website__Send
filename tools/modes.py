#!/usr/bin/env python3
"""modes.py: the four ways to use Send (website/data/modes.json, issue 63).

  python3 tools/modes.py --check [<modes.json>] [<features.json>]    the gate runs this
  python3 tools/modes.py                                             the table, to read

What exists is said by features.json alone. A way that is live cannot have a feature that is not, and a way that is coming cannot
have one that nobody has planned.
"""
import json
import sys

from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'website' / 'data'
WAYS = ['tab', 'device', 'google', 'service']
WAY = {'id', 'name', 'entry', 'keeps', 'lasts', 'needs'}
WORKS = ('shipped', 'trial')
SHAPES = {'on': {'on', 'when', 'entry'}, 'off': {'on', 'why'}, 'size': {'is', 'plan', 'entry'}}


def read(path): return json.loads(Path(path).read_text(encoding='utf-8'))
def states(features): return {f['id']: f['status'] for s in features['sections'] for f in s['features'] if f.get('id')}
def sentence(text): return isinstance(text, str) and len(text) > 7 and text[0].isupper() and text[-1] == '.'
def shape(cell): return 'on' if cell is True or cell.get('on') is True else 'off' if cell.get('on') is False else 'size'


def cell_problems(cell):
    if cell is True: return
    if not isinstance(cell, dict): yield 'is neither true nor a description. When it is off, say why'; return
    kind = shape(cell)
    if set(cell) - SHAPES[kind]: yield f"has {', '.join(sorted(set(cell) - SHAPES[kind]))}, which does not belong there"
    if kind == 'off' and not sentence(cell.get('why')): yield 'is off, with no reason. Write a sentence that a visitor can read'
    if kind == 'size' and not cell.get('is'): yield 'has no size'
    if 'when' in cell and not sentence(cell['when']): yield 'has a condition that is not a sentence'


def problems(modes, features):
    known, ways, seen = states(features), {m.get('id'): m for m in modes['modes']}, set()
    if [m.get('id') for m in modes['modes']] != WAYS: yield f"the ways are not {', '.join(WAYS)}"; return
    for m in modes['modes']:
        if set(m) != WAY: yield f"{m['id']}: needs exactly {', '.join(sorted(WAY))}"; return
        for k in ('keeps', 'lasts', 'needs'):
            if not sentence(m[k]): yield f"{m['id']}: {k} is not a sentence"
        if m['entry'] not in known: yield f"{m['id']}: {m['entry']} is not an id in features.json"
    if not any(known.get(m['entry']) in WORKS for m in modes['modes']): yield 'no way to use Send is live'
    for f in modes['features']:
        name = f.get('id') or '(no id)'
        if name in seen: yield f'{name}: twice'
        seen.add(name)
        if not f.get('name'): yield f'{name}: no name'
        if set(f) - {'id', 'name', 'entry', *WAYS}: yield f"{name}: {', '.join(sorted(set(f) - {'id', 'name', 'entry', *WAYS}))} is not a way"
        for w in WAYS:
            if w not in f: yield f'{name}: nothing for {w}'; continue
            bad = list(cell_problems(f[w]))
            yield from (f'{name}: {w} {b}' for b in bad)
            if bad: continue
            entry = f[w].get('entry', f.get('entry')) if f[w] is not True else f.get('entry')
            if entry not in known: yield f'{name}: {w} names {entry}, which is not an id in features.json'; continue
            if shape(f[w]) == 'off': continue
            if known[ways[w]['entry']] in WORKS and known[entry] not in WORKS: yield f'{name}: {w} is live, and {entry} is {known[entry]}'
            if known[entry] == 'absent': yield f'{name}: {w} has it, and features.json says that {entry} does not exist'


def table(modes, features):
    known, words = states(features), lambda c: 'yes' if c is True else c.get('is') or ('yes. ' + c['when'] if 'when' in c else 'yes') if shape(c) != 'off' else 'no. ' + c['why']
    rows = [['', *(f"{m['name']} ({known[m['entry']]})" for m in modes['modes'])], ['---'] * 5]
    rows += [[k.capitalize(), *(m[k] for m in modes['modes'])] for k in ('keeps', 'lasts', 'needs')]
    rows += [[f['name'], *(words(f[w]) for w in WAYS)] for f in modes['features']]
    return '\n'.join('| ' + ' | '.join(r) + ' |' for r in rows)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--check']
    data = read(args[0] if args else DATA / 'modes.json'), read(args[1] if args[1:] else DATA / 'features.json')
    bad = list(problems(*data))
    print('\n'.join(f'website/data/modes.json: {b}' for b in bad) or ('the four ways are right' if '--check' in sys.argv else table(*data)))
    sys.exit(bool(bad))

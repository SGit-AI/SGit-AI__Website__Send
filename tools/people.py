#!/usr/bin/env python3
"""people.py: the people and agents that /contacts/ offers (issue 243), in website/data/people.json. Only public keys.

  python3 tools/people.py                 reads each key again from its published file on GitHub, and writes the data. It needs the network
  python3 tools/people.py --check [file]  the gate runs this: the format, the fingerprint computed from the key, nothing private, no two
                                          the same. No network, so it cannot say whether a key has ended since

An entry with a key is on the page: { id, name, agent, line, published: { repository, path, commit }, fingerprint, key }. To add one,
write the first five, without the commit, and run this. An entry with "key": null is prepared and is not on the page: { id, name, key,
waits }, and waits says for what. Nobody makes a key here: it comes from the file that its owner published, or it is not there.
"""
import base64
import binascii
import json
import re
import subprocess
import sys
import tempfile

from pathlib import Path

import keyscan
import rsakey

ROOT = Path(__file__).resolve().parents[1]
DATA, AGENTS = ROOT / 'website' / 'data' / 'people.json', ROOT / 'website' / 'data' / 'agents.json'
READY = {'id', 'name', 'agent', 'line', 'published', 'fingerprint', 'key'}
WAITS = {'id', 'name', 'key', 'waits'}
BITS = 4096                                                    # what the pages make and lock for


def print_of(key):
    """The fingerprint of a public key in the short form "to.…", or ValueError. A key for signing is not RSA, so it ends here too."""
    try:
        data = rsakey.b64url(key.removeprefix('to.'))
        if not re.fullmatch(r'to\.[\w-]+', key, re.A) or binascii.crc_hqx(data, 0xffff): raise ValueError
        der = data[:-2]
        n, e = (int.from_bytes(b, 'big') for _, b in rsakey.parts(rsakey.parts(rsakey.parts(rsakey.parts(der)[0][1])[1][1][1:])[0][1]))
        if n.bit_length() != BITS or rsakey.spki(n, e) != der: raise ValueError
        return rsakey.fingerprint(n, e)
    except (IndexError, ValueError, AttributeError, TypeError): raise ValueError('not a whole public key for locking') from None


def key_from(text, agent):
    """(key, fingerprint) from the text of a published key file. It stops when the key has ended, or is not what the file says."""
    file = json.loads(text)
    if file.get('agent') != agent: raise ValueError(f"the file is for {file.get('agent')}")
    if file.get('status') != 'active': raise ValueError(f"its status is {file.get('status')}, so it is not offered. Take the entry out, or find the new key")
    der = base64.b64decode(''.join(file['bundle']['encrypt'].split('-----')[2].split()), validate=True)
    key = 'to.' + base64.urlsafe_b64encode(der + binascii.crc_hqx(der, 0xffff).to_bytes(2, 'big')).decode().rstrip('=')
    found = print_of(key)
    if not found == file.get('fingerprint') == file['bundle'].get('fingerprint'): raise ValueError(f'the key has the fingerprint {found}, and the file says another one')
    return key, found


def shown(data):
    """The entries that are on the page, with only what the page needs. One that waits for its key is not among them, and neither is its name."""
    return [{**{k: p[k] for k in ('name', 'agent', 'line', 'fingerprint', 'key')}, 'file': f"https://github.com/{p['published']['repository']}/blob/dev/{p['published']['path']}"} for p in data['people'] if p['key']]


def problems(raw):
    """What is wrong with the data, one line each."""
    out = [f'a private key, {k}' for layer, _, changed in keyscan.layers(raw, 'people.json') if layer for k in keyscan.private_keys(layer, (), changed)]
    try: people = json.loads(raw)['people']
    except (ValueError, KeyError, TypeError): return out + ['not a list of people']
    seen = {a[k]: f"the test agent {a['name']}" for a in json.loads(AGENTS.read_text(encoding='utf-8'))['agents'] for k in ('name', 'fingerprint', 'publicKey')}
    for p in people:
        who = p.get('id') or '(no id)'
        want = WAITS if p.get('key') is None else READY
        if set(p) != want: out.append(f"{who}: the fields are not {', '.join(sorted(want))}"); continue
        if not all(isinstance(v, str) and v.strip() == v != '' for k, v in p.items() if k not in ('key', 'published')): out.append(f'{who}: an empty field')
        if p['key'] is not None:
            at = p['published']
            if set(at) != {'repository', 'path', 'commit'} or not re.fullmatch(r'SovereignWebsite/[\w.-]+', at['repository']) or not re.fullmatch(r'site/keys/[\w.@-]+\.json', at['path']) or not re.fullmatch(r'[0-9a-f]{40}', at['commit']): out.append(f'{who}: published does not name a repository, a key file and a commit')
            try:
                if print_of(p['key']) != p['fingerprint']: out.append(f"{who}: the fingerprint is {p['fingerprint']}, and the key has {print_of(p['key'])}")
            except ValueError as e: out.append(f'{who}: {e}')
        for field in want & {'id', 'name', 'agent', 'fingerprint', 'key'}:
            mark = p[field] and (p[field].casefold() if field in ('id', 'name') else p[field])
            if mark in seen and mark: out.append(f'{who}: the same {field} as {seen[mark]}')
            seen.setdefault(mark, who)
    return out


def refresh():
    data = json.loads(DATA.read_text(encoding='utf-8'))
    with tempfile.TemporaryDirectory() as folder:
        for p in data['people']:
            if 'published' not in p: continue
            at = p['published']; here = Path(folder) / at['repository'].replace('/', '__')
            git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
            if not here.exists(): git('clone', '-q', '--filter=blob:none', '--no-checkout', '--single-branch', '--branch', 'dev', f"https://github.com/{at['repository']}", str(here))
            try: p['key'], p['fingerprint'] = key_from(git('-C', str(here), 'show', f"HEAD:{at['path']}"), p['agent'])
            except (ValueError, KeyError) as e: raise SystemExit(f"{p['id']}: {e}") from None
            at['commit'] = git('-C', str(here), 'log', '-1', '--format=%H', 'HEAD', '--', at['path']).strip()
            print(f"{p['id']}: {p['fingerprint']}, from {at['repository']} {at['commit'][:8]}")
    DATA.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


if __name__ == '__main__':
    if sys.argv[1:2] != ['--check']: refresh()
    wrong = problems(Path(sys.argv[2] if sys.argv[2:] else DATA).read_bytes())
    print('\n'.join(wrong) or 'the people: every key is whole and has its fingerprint, nothing is private, and no two are the same')
    sys.exit(bool(wrong))

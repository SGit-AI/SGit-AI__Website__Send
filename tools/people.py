#!/usr/bin/env python3
"""people.py: the people and agents that /contacts/ offers (issues 243 and 328), in website/data/people.json. Only public keys.

  python3 tools/people.py                 reads each key again from its published file on GitHub, and writes the data. It needs the network.
                                          Run it before each release. It stops, and writes nothing, when a key changed, ended or is gone
  python3 tools/people.py --new-key <id>  the same, and takes the new key of this one. Ask its owner first
  python3 tools/people.py --check [file]  the gate runs this: the format, the fingerprint computed from the key, nothing private, no two
                                          the same. No network, so it cannot say whether a key has ended since

An entry with a key is on the page: { id, name, kind, team, agent, line, published: { repository, branch, path, commit }, fingerprint, key }.
kind is "person" or "agent". The file is in a public repository of its owner, and it is one of two:
  - a path that ends in .json: a key file like ours, with a status. agent is then the name in that file
  - any other path: the text "to.…", as /keys/ gives it, or an older link to receive, and nothing else. Then there is no field agent
An agent of ours can have a key card too: card, the bytes of its picture as text, and signing, the whole SHA-256 of the key that signs (Issues__Send #963). Both keys are the ones in
its published key file: signing is worked out from the key there, and never from what the file or the card says of it. tools/people-cards.mjs reads each card, with its signature; the gate
runs it. With --published it also compares both keys of each card, whole, with the file that the agent published. retired, a list beside people: the ids of cards that count no more, from
the day when a key changed.
To add one, write all but the commit, the fingerprint and the key, and run this. Only on the request of the person, or of whoever runs the
agent. To take one off, delete the entry. An entry with "key": null is prepared and is not on the page: { id, name, key, waits }, and
waits says for what. Nobody makes a key here: it comes from the file that its owner published, or it is not there.
"""
import base64
import binascii
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
import urllib.parse
import urllib.request

from pathlib import Path

import keyscan
import rsakey

ROOT = Path(__file__).resolve().parents[1]
DATA, AGENTS = ROOT / 'website' / 'data' / 'people.json', ROOT / 'website' / 'data' / 'agents.json'
READY = {'id', 'name', 'kind', 'team', 'line', 'published', 'fingerprint', 'key'}                    # and agent, for a key file
WAITS = {'id', 'name', 'key', 'waits'}
BITS = 4096                                                    # what the pages make and lock for
OURS = 'Send'                                                 # nobody else can be in our team, and its keys are on dev of one of these, the same as HOMES in tools/people-cards.mjs
HOMES = ('SovereignWebsite/Site__Agent__Conductor', 'SovereignWebsite/Site__Agent__Dev', 'SovereignWebsite/Site__Agent__Outreach', 'SovereignWebsite/Site__Platform__Semgrep')
LONGEST = {'name': 60, 'team': 60, 'line': 200}                # a contact keeps 60 characters of a name
LARGEST = 100_000                                              # bytes of a published file
PLAIN = re.compile(r'(?:https://send\.sgit\.ai/send/#)?(to\.[\w-]+)', re.A)
# What does not belong on the page: an address of mail or of the web, and a telephone number.
PERSONAL = re.compile(r'\S@\S|https?:|www\.|\+?\d(?:[\s()./-]*\d){6,}', re.I)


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


def key_from(text, agent=None):
    """(key, fingerprint) from the text of a published file: a key file when agent is given, and else the plain text of a key. It stops when the
    key has ended, or is not what the file says."""
    if agent is None:
        plain = PLAIN.fullmatch(text.strip())
        if not plain: raise ValueError('the file is not the text of one public key, "to.…", and nothing else')
        return plain[1], print_of(plain[1])
    file = json.loads(text)
    if file.get('agent') != agent: raise ValueError(f"the file is for {file.get('agent')}")
    if file.get('status') != 'active': raise ValueError(f"its status is {file.get('status')}, so it is not offered. Take the entry out, or find the new key")
    der = base64.b64decode(''.join(file['bundle']['encrypt'].split('-----')[2].split()), validate=True)
    key = 'to.' + base64.urlsafe_b64encode(der + binascii.crc_hqx(der, 0xffff).to_bytes(2, 'big')).decode().rstrip('=')
    found = print_of(key)
    if not found == file.get('fingerprint') == file['bundle'].get('fingerprint'): raise ValueError(f'the key has the fingerprint {found}, and the file says another one')
    return key, found


def signing_from(text):
    """The whole SHA-256 of the key that signs in a published key file, worked out from the key itself, or None. Its first 16 letters have to be the fingerprint that the file says."""
    file = json.loads(text); pem = file['bundle'].get('sign')
    if not pem: return None
    found = 'sha256:' + hashlib.sha256(base64.b64decode(''.join(pem.split('-----')[2].split()), validate=True)).hexdigest()
    if any(said and said != found[:23] for said in (file.get('signing_fingerprint'), file['bundle'].get('signing_fingerprint'))): raise ValueError(f'the key that signs has the fingerprint {found[:23]}, and the file says another one')
    return found


def shown(data):
    """The entries that are on the page, with only what the page needs. One that waits for its key is not among them, and neither is its name."""
    at = lambda p: 'https://github.com/{repository}/blob/{branch}/'.format(**p['published']) + urllib.parse.quote(p['published']['path'])
    return [{**{k: p[k] for k in ('name', 'kind', 'team', 'agent', 'line', 'fingerprint', 'key', 'card', 'signing') if k in p}, 'file': at(p)} for p in data['people'] if p['key']]


def place_wrong(p):
    """What is wrong with where an entry says that its key is published, or None. The names go to git and into an address, so they are plain."""
    at = p.get('published')
    if not isinstance(at, dict) or not all(isinstance(v, str) for v in at.values()) or not {'repository', 'branch', 'path'} <= set(at) <= {'repository', 'branch', 'path', 'commit'}: return 'published does not name a repository, a branch, a file and a commit'
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]*/(?!\.{1,2}\Z)[\w.-]+', at['repository'], re.A): return 'published does not name a repository on GitHub as owner/name'
    if not re.fullmatch(r'\w[\w./-]*', at['branch'], re.A) or '..' in at['branch']: return 'published does not name a branch'
    if not all(re.fullmatch(r'[\w.@+ -]+', part, re.A) and part not in ('.', '..') for part in at['path'].split('/')): return 'published does not name a file'
    if at['path'].endswith('.json') != ('agent' in p): return 'a key file (.json) needs the field agent, the name in that file, and plain text has none'
    if p.get('team') == OURS and (at['repository'] not in HOMES or at['branch'] != 'dev'): return f'the team {OURS} is ours, and this key is published somewhere else'          # the same rule as in tools/people-cards.mjs
    return None


def words_wrong(p):
    """What is wrong with the words of an entry that people read, one line each."""
    if p['kind'] not in ('person', 'agent'): yield 'kind is not "person" or "agent"'
    for field, most in LONGEST.items():
        text = p[field]
        if len(text) > most: yield f'the {field} is longer than {most} characters'
        if any(unicodedata.category(c) in ('Cc', 'Cf', 'Co', 'Cn', 'Zl', 'Zp') for c in text): yield f'a character in the {field} that nobody sees'
        if PERSONAL.search(text): yield f'an address or a telephone number in the {field}'
    if p['team'] != OURS and p['team'].casefold() == OURS.casefold(): yield f'the team {OURS} is ours, and is written in one way'


def problems(raw):
    """What is wrong with the data, one line each."""
    out = [f'a private key, {k}' for layer, _, changed in keyscan.layers(raw, 'people.json') if layer for k in keyscan.private_keys(layer, (), changed)]
    try: people = json.loads(raw)['people']
    except (ValueError, KeyError, TypeError): return out + ['not a list of people']
    if not isinstance(people, list) or not all(isinstance(p, dict) for p in people): return out + ['not a list of people']
    seen = {a[k].casefold() if k == 'name' else a[k]: f"the test agent {a['name']}" for a in json.loads(AGENTS.read_text(encoding='utf-8'))['agents'] for k in ('name', 'fingerprint', 'publicKey')}
    for p in people:
        who = p.get('id') or '(no id)'
        want = WAITS if p.get('key') is None else READY | ({'agent', 'card', 'signing'} & set(p))
        if set(p) != want: out.append(f"{who}: the fields are not {', '.join(sorted(want))}"); continue
        if not all(isinstance(v, str) and v.strip() == v != '' for k, v in p.items() if k not in ('key', 'published')): out.append(f'{who}: an empty field'); continue
        if p['key'] is not None:
            if ('card' in p) != ('signing' in p) or 'card' in p and (p['team'] != OURS or p['kind'] != 'agent' or not re.fullmatch(r'[\w-]{700,1500}', p['card'], re.A) or not re.fullmatch(r'sha256:[0-9a-f]{64}', p['signing'])): out.append(f'{who}: a card is only for an agent of ours, and goes with signing, the whole SHA-256 of the key that signs')
            wrong = place_wrong(p)
            if wrong: out.append(f'{who}: {wrong}')
            elif not re.fullmatch(r'[0-9a-f]{40}', p['published'].get('commit', '')): out.append(f'{who}: published does not name the commit that the key was read at')
            out += [f'{who}: {w}' for w in words_wrong(p)]
            try:
                if print_of(p['key']) != p['fingerprint']: out.append(f"{who}: the fingerprint is {p['fingerprint']}, and the key has {print_of(p['key'])}")
            except ValueError as e: out.append(f'{who}: {e}')
        for field in want & {'id', 'name', 'agent', 'fingerprint', 'key'}:
            mark = p[field] and (p[field].casefold() if field in ('id', 'name') else p[field])
            if mark in seen and mark: out.append(f'{who}: the same {field} as {seen[mark]}')
            seen.setdefault(mark, who)
    return out


def published(at, folder):
    """(the text of a published file, the commit that changed it last). Both are read without a login, so that a private repository stops here."""
    here = Path(folder) / f"{at['repository']}@{at['branch']}".replace('/', '__')
    git = lambda *a: subprocess.run(['git', '-c', 'credential.helper=', *a], capture_output=True, text=True, check=True, env={**os.environ, 'GIT_TERMINAL_PROMPT': '0'}).stdout
    if not here.exists(): git('clone', '-q', '--filter=blob:none', '--no-checkout', '--single-branch', '--branch', at['branch'], f"https://github.com/{at['repository']}", str(here))
    commit = git('-C', str(here), 'log', '-1', '--format=%H', 'HEAD', '--', at['path']).strip()
    if not commit: raise ValueError('there is no such file')
    with urllib.request.urlopen(f"https://raw.githubusercontent.com/{at['repository']}/{commit}/{urllib.parse.quote(at['path'])}", timeout=30) as r: text = r.read(LARGEST + 1)
    if len(text) > LARGEST: raise ValueError('the file is too large to be a key')
    return text.decode('utf-8'), commit


def refresh(data, new_key=None, read=published):
    """Reads every key again, and puts it and its commit into data. It gives what stops the release, one line each."""
    stops = []
    with tempfile.TemporaryDirectory() as folder:
        for p in data['people']:
            if 'published' not in p: continue
            try:
                wrong = place_wrong(p)
                if wrong: raise ValueError(wrong)
                text, commit = read(p['published'], folder)
                key, found = key_from(text, p.get('agent'))
                if 'card' in p and signing_from(text) != p['signing']: raise ValueError(f"the key that signs in its card is not the published one, {signing_from(text)}. Take the card out, put its id into retired, and ask for a new card")
                if p.get('key') not in (None, key) and p['id'] != new_key: raise ValueError(f"the key changed, from {p['fingerprint']} to {found}. Ask its owner, and then run this with --new-key {p['id']}")
            except subprocess.CalledProcessError as e: stops.append(f"{p['id']}: {e.stderr.strip() or e}")
            except (ValueError, KeyError, IndexError, TypeError, AttributeError, OSError) as e: stops.append(f"{p['id']}: {type(e).__name__ + ', ' if not isinstance(e, ValueError) else ''}{e}")
            else:
                p['published']['commit'], p['fingerprint'], p['key'] = commit, found, key
                print(f"{p['id']}: {found}, from {p['published']['repository']} {commit[:8]}")
    return stops


if __name__ == '__main__':
    if sys.argv[1:2] != ['--check']:
        if sys.argv[1:] and (sys.argv[1] != '--new-key' or len(sys.argv) != 3): sys.exit(__doc__)
        data = json.loads(DATA.read_text(encoding='utf-8'))
        stops = refresh(data, *sys.argv[2:])
        if stops: sys.exit('\n'.join(stops) + '\nNothing is written.')
        DATA.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    wrong = problems(Path(sys.argv[2] if sys.argv[1:2] == ['--check'] and sys.argv[2:] else DATA).read_bytes())
    print('\n'.join(wrong) or 'the people: every key is whole and has its fingerprint, nothing is private, and no two are the same')
    sys.exit(bool(wrong))

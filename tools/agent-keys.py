#!/usr/bin/env python3
"""agent-keys.py: the public keys of the agents that work on Send, for the view "Their keys" of /admin/agents/ (Issues__Send #1052), in website/data/agent-keys.json.

  python3 tools/agent-keys.py                  reads each key file again from where its agent published it, without a login, and writes the data. It needs the
                                               network. Run it before each release. It stops, and writes nothing, when a key changed, ended or is gone
  python3 tools/agent-keys.py --new-key <name> the same, and takes the new key of this agent. Ask the agent, or whoever runs it, first
  python3 tools/agent-keys.py --agents <file>  takes the names from a copy of agents.json, kept by cl-1.send.conductor (accounts[].agents and helpers):
                                               a new name comes in as waiting, a name that is gone goes. Then write where its key file is, and run this
  python3 tools/agent-keys.py --check [file]   the gate runs this: the format, the numbers worked out from the key, nothing private, no two the same, and
                                               "contact" as people.json has it. No network

Every entry has agent, account (cl-1, cg-1, ...) and helper (true for the helpers of agents.json, who work for every project).
An entry with a key: { agent, account, helper, published: { repository, branch, path, commit }, key, fingerprint, encryption, signing, contact }.
  - key: the key that encrypts, "to.…", as /keys/ gives it. fingerprint: its first 16 letters, as everywhere on the site. encryption: the whole SHA-256 of it
  - signing: the whole SHA-256 of the key that signs in the same file, or null when the file has none
  - contact: true when people.json (Contacts) offers this very key
Every number is worked out from the keys in the file (tools/people.py key_from and signing_from), never taken from what the file or the agent says of it.
An entry that waits: { agent, account, helper, key: null, waits }, and waits says for what: no key file found where we looked, or a file whose
status is not active (revoked, for example), which is never a key to send to. It can keep published, so that the next run looks there again.
Every name of agents.json has an entry, so "not in the file" never happens for one of them: an entry that waits is "looked for, none found". Nobody makes a key here: it comes from the file that its agent published, or it is not there.
To add one, write agent and published without the commit, and run this.
"""
import hashlib
import json
import re
import sys
import tempfile
from pathlib import Path

import keyscan
import rsakey
from people import DATA as PEOPLE, key_from, place_wrong, print_of, published, signing_from

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'website' / 'data' / 'agent-keys.json'
READY = {'agent', 'account', 'helper', 'published', 'key', 'fingerprint', 'encryption', 'signing', 'contact'}
WAITS = {'agent', 'account', 'helper', 'key', 'waits'}                                      # and published, where it was looked for
ACCOUNT = re.compile(r'c[a-z]-\d+', re.A)
NAME = re.compile(r'c[a-z]-\d+(?:\.[a-z0-9-]+)+@[a-z0-9-]+', re.A)          # such as cl-1.send.dev@dinis: account, cell, role, whose
LARGEST = 100_000                                                          # bytes of this file: Admin reads it whole


def whole(key):
    """The whole SHA-256 of a key that encrypts, "sha256:" and 64 letters, from its text "to.…"."""
    return 'sha256:' + hashlib.sha256(rsakey.b64url(key.removeprefix('to.'))[:-2]).hexdigest()


def offered():
    """The fingerprints that Contacts offers."""
    return {p['fingerprint'] for p in json.loads(PEOPLE.read_text(encoding='utf-8'))['people'] if p.get('key')}


def refresh(data, new_key=None, read=published):
    """Reads every key again and puts it, its numbers and its commit into data. It gives what stops the release, one line each."""
    stops, contacts = [], offered()
    with tempfile.TemporaryDirectory() as folder:
        for a in data['agents']:
            if 'published' not in a: continue
            try:
                wrong = place_wrong(a)
                if wrong: raise ValueError(wrong)
                text, commit = read(a['published'], folder)
                if json.loads(text).get('status') != 'active':                                # revoked or another state: never a key to send to (cl-1.send.design)
                    a['published']['commit'] = commit
                    for k in READY - WAITS - {'published'}: a.pop(k, None)
                    a.update(key=None, waits=f"its key file says {str(json.loads(text).get('status'))[:40]}: not a key to send to"); print(f"{a['agent']}: not active"); continue
                key, found = key_from(text, a['agent'])
                if a.get('key') not in (None, key) and a['agent'] != new_key: raise ValueError(f"the key changed, from {a['fingerprint']} to {found}. Ask its agent, and then run this with --new-key {a['agent']}")
                signing = signing_from(text)
            except Exception as e: stops.append(f"{a['agent']}: {type(e).__name__ + ', ' if not isinstance(e, ValueError) else ''}{e}")
            else:
                a['published']['commit'] = commit
                a.pop('waits', None); a.update(key=key, fingerprint=found, encryption=whole(key), signing=signing, contact=found in contacts)
                print(f"{a['agent']}: {found}, from {a['published']['repository']} {commit[:8]}")
    return stops


def problems(raw):
    """What is wrong with the data, one line each."""
    out = [f'a private key, {k}' for layer, _, changed in keyscan.layers(raw, 'agent-keys.json') if layer for k in keyscan.private_keys(layer, (), changed)]
    if len(raw) > LARGEST: out.append(f'the file is larger than {LARGEST} bytes, and Admin reads it whole')
    try: agents = json.loads(raw)['agents']
    except (ValueError, KeyError, TypeError): return out + ['not a list of agents']
    if not isinstance(agents, list) or not all(isinstance(a, dict) for a in agents): return out + ['not a list of agents']
    contacts, seen = offered(), {}
    for a in agents:
        who = a.get('agent') if isinstance(a.get('agent'), str) else '(no agent)'
        want = (WAITS | ({'published'} & set(a))) if a.get('key') is None else READY
        if set(a) != want: out.append(f"{who}: the fields are not {', '.join(sorted(want))}"); continue
        if not NAME.fullmatch(who): out.append(f'{who}: not the name of an agent, such as cl-1.send.dev@dinis')
        if not (isinstance(a['account'], str) and ACCOUNT.fullmatch(a['account']) and who.startswith(a['account'] + '.')): out.append(f'{who}: account is the start of its name, such as cl-1')
        if not isinstance(a['helper'], bool): out.append(f'{who}: helper is true or false')
        if a['key'] is None:
            if not isinstance(a['waits'], str) or not 0 < len(a['waits']) <= 200: out.append(f'{who}: waits says in at most 200 characters for what')
            if 'published' in a and place_wrong(a): out.append(f"{who}: {place_wrong(a)}")
        else:
            wrong = place_wrong(a)
            if wrong: out.append(f'{who}: {wrong}')
            elif not re.fullmatch(r'[0-9a-f]{40}', a['published'].get('commit', '')): out.append(f'{who}: published does not name the commit that the key was read at')
            try:
                if print_of(a['key']) != a['fingerprint']: out.append(f"{who}: the fingerprint is {a['fingerprint']}, and the key has {print_of(a['key'])}")
                elif whole(a['key']) != a['encryption']: out.append(f'{who}: encryption is not the whole SHA-256 of the key')
            except (ValueError, TypeError, AttributeError) as e: out.append(f'{who}: {e}')
            if not (a['signing'] is None or isinstance(a['signing'], str) and re.fullmatch(r'sha256:[0-9a-f]{64}', a['signing'])): out.append(f'{who}: signing is the whole SHA-256 of the key that signs, or null')
            if a['contact'] is not (a['fingerprint'] in contacts): out.append(f"{who}: contact is {a['contact']}, and Contacts {'offers' if a['fingerprint'] in contacts else 'does not offer'} this key. Run tools/agent-keys.py")
        for field in ('agent', 'fingerprint'):
            mark = a.get(field)
            if not mark: continue
            if mark in seen: out.append(f'{who}: the same {field} as {seen[mark]}')
            seen.setdefault(mark, who)
    return out


def from_agents(data, listed):
    """The names of agents.json, each as name@dinis, with its account and whether it is a helper. New ones wait; ones that are gone go."""
    names = [(g['name'], a['id'], False) for a in listed['accounts'] for g in a['agents']] + [(g['name'], g['name'].split('.')[0], True) for g in listed.get('helpers', [])]
    kept = {a['agent']: a for a in data['agents']}
    data['agents'] = [{**kept.get(f'{n}@dinis', {'agent': f'{n}@dinis', 'key': None, 'waits': 'no key file found yet where we looked'}), 'account': acc, 'helper': helper} for n, acc, helper in names]
    for a in data['agents']: a.update({k: a.pop(k) for k in [k for k in a if k not in ('agent', 'account', 'helper')]})          # the same order of fields in each entry
    return data


if __name__ == '__main__':
    if sys.argv[1:2] == ['--agents'] and len(sys.argv) == 3:
        data = from_agents(json.loads(DATA.read_text(encoding='utf-8')), json.loads(Path(sys.argv[2]).read_text(encoding='utf-8')))
        DATA.write_text(json.dumps(data, indent=1, ensure_ascii=False) + '\n', encoding='utf-8'); print(f"{len(data['agents'])} agents, {sum(1 for a in data['agents'] if a['key'] is None)} of them without a key yet"); sys.exit()
    if sys.argv[1:2] != ['--check']:
        if sys.argv[1:] and (sys.argv[1] != '--new-key' or len(sys.argv) != 3): sys.exit(__doc__)
        data = json.loads(DATA.read_text(encoding='utf-8'))
        stops = refresh(data, *sys.argv[2:])
        if stops: sys.exit('\n'.join(stops) + '\nNothing is written.')
        DATA.write_text(json.dumps(data, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    wrong = problems(Path(sys.argv[2] if sys.argv[1:2] == ['--check'] and sys.argv[2:] else DATA).read_bytes())
    print('\n'.join(wrong) or 'the agent keys: every number is worked out from its key, nothing is private, and no two are the same')
    sys.exit(bool(wrong))

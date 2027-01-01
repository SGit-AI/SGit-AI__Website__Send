#!/usr/bin/env python3
"""signers.py: did somebody who may release sign what is about to go live? (deploy-pages.yml runs it before anything else)

  python3 -I tools/signers.py <SHA-256 of tools/signers.json> <SHA-256 of the first list>          looks at the commits that HEAD stands on. Ends with 1, and nothing is tested, tagged or published, when one of them is not right or when it cannot find out

This file comes out of the commit that it judges. So its own SHA-256 stands in deploy-pages.yml and is compared before it runs, and -I keeps Python from taking a module that lies beside it (tools/hashlib.py would
be read in the place of the true one). Whoever changes this file changes the number there.
The keys that count are in tools/signers.json. Its SHA-256 stands in deploy-pages.yml too, so whoever changes the list changes a workflow, and that is read by security before it goes in. A commit cannot vouch for itself:
  - it begins with the oldest commit of this branch that has the list. That one has to be signed with a key of its own list; from there on every commit counts, not only the newest, so a refused one is not
    forgotten when another is put on top
  - the first list is the one whose SHA-256 is the second number in the workflow. Else somebody could begin again from an older commit, with a list of their own, and bring the true one in after it (a forced push)
  - each one after it is looked at with the list as it was in the last good commit before it. So a new key counts from the commit after the one that brings it in, and a key that is taken out can still sign that
    commit, and none after it
  - from there on the branch is one line, without merges. Else somebody could begin a line of their own with a list of their own, and bring the true one in from the side
The second number stays when a key goes in or out. But a key that somebody else has got could still begin again from the first list. So when a key was stolen, and when all are lost, the list begins anew under another
file name (LIST below, and both numbers), signed with a key that is good.
A commit that was refused stays in the history. To go on, somebody on the list looks at what is in it, and writes it down in tools/signers.json, in a commit of their own:
  "let_through": [{"commit": "all 40 characters", "why": "who said so, and where"}]
It counts as long as it stands there, and only in the newest good commit.

What it cannot do: GitHub takes the workflow from the commit that was pushed. Whoever may push to dev, and takes this step out of the workflow in the same commit, is not stopped here. Only a rule in the settings
of the repository stops that.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).absolute().parent.parent          # links are not followed: this file, as a link into a folder that looks like a repository, would judge that one
LIST = 'tools/signers.json'
GIT = ['git', '-c', 'safe.bareRepository=explicit']          # and a folder in here is never taken for a repository
NAME, KEY, SHA = re.compile(r'[a-z0-9]+(?:[.-][a-z0-9]+)*@[a-z0-9]+(?:[.-][a-z0-9]+)*'), re.compile(r'(?:ecdsa-sha2-nistp256|ssh-ed25519) [A-Za-z0-9+/]+={0,2}'), re.compile(r'[0-9a-f]{40}')


def git(root, *args, data=None):
    r = subprocess.run([*GIT, *args], cwd=root, input=data, capture_output=True, text=True, env={**os.environ, 'GIT_NO_REPLACE_OBJECTS': '1', 'LC_ALL': 'C'})
    if r.returncode: raise ValueError(f'git {args[0]}: {r.stderr.strip()[:200]}')
    return r.stdout


def read(text):
    """({key: name}, {commit: why}) of a list. ValueError when anything in it is not as it should be: half a list is no list."""
    d = json.loads(text); keys, through = {}, {}
    if set(d) - {'about', 'keys', 'let_through'} or not isinstance(d['keys'], list) or not d['keys']: raise ValueError('the list has no keys, or a part that nobody knows')
    for k in d['keys']:
        if set(k) != {'name', 'key', 'why'} or not NAME.fullmatch(k['name']) or not KEY.fullmatch(k['key']) or not k['why'].strip(): raise ValueError('a key needs a name, the public key without a remark, and why it is there')
        if k['key'] in keys or k['name'] in keys.values(): raise ValueError('a key or a name is in the list twice')
        keys[k['key']] = k['name']
    for t in d.get('let_through', []):
        if set(t) != {'commit', 'why'} or not SHA.fullmatch(t['commit']) or not t['why'].strip(): raise ValueError('what is let through needs the whole name of the commit, and why')
        through[t['commit']] = t['why']
    return keys, through


def signed_by(root, commit, keys):
    """The name on the list whose key signed this commit, or None."""
    with tempfile.TemporaryDirectory() as d:
        allowed, none = Path(d, 'allowed'), Path(d, 'none')
        allowed.write_text(''.join(f'{name} namespaces="git" {key}\n' for key, name in keys.items()), encoding='utf-8'); none.write_text('', encoding='utf-8')
        r = subprocess.run([*GIT, '-c', 'gpg.ssh.program=ssh-keygen', '-c', f'gpg.ssh.allowedSignersFile={allowed}', '-c', f'gpg.ssh.revocationFile={none}', '-c', 'gpg.program=false', '-c', 'gpg.x509.program=false', 'verify-commit', commit],
                           cwd=root, capture_output=True, text=True, env={**os.environ, 'GIT_NO_REPLACE_OBJECTS': '1', 'LC_ALL': 'C'})
    said = re.findall(r'^Good "git" signature for (\S+) with ', r.stderr, re.M)
    return said[0] if r.returncode == 0 and len(said) == 1 and said[0] in keys.values() else None


def sha(root, commit):
    return hashlib.sha256(git(root, 'show', f'{commit}:{LIST}').encode()).hexdigest()


def look(root, first):
    """(what is good, what was let through, what is wrong), each a list of lines."""
    if git(root, 'rev-parse', '--is-shallow-repository').strip() != 'false': raise ValueError('this clone has only a part of the history')
    commits = git(root, 'rev-list', '--first-parent', '--reverse', 'HEAD').split()
    there = [not line.endswith(' missing') for line in git(root, 'cat-file', '--batch-check', data=''.join(f'{c}:{LIST}\n' for c in commits)).splitlines()]
    if True not in there: raise ValueError(f'no commit has {LIST}')
    line_of = commits[there.index(True):]; before = commits[:there.index(True)][-1:]
    if set(git(root, 'rev-list', 'HEAD', *[f'^{c}' for c in before]).split()) != set(line_of): raise ValueError('there is a merge since the list is there. A release is one commit on top of the last one')
    good, wrong, keys, through = [], [], None, {}
    for c in line_of:
        line = f'{c[:12]} {git(root, "log", "-1", "--format=%s", c).strip()[:80]}'
        if keys is None and sha(root, c) != first: raise ValueError(f'the first list, in {c[:12]}, is not the one whose SHA-256 the workflow names')
        try: new = read(git(root, 'show', f'{c}:{LIST}'))
        except (ValueError, KeyError, TypeError, AttributeError) as e: new, broken = None, e
        if keys is None and new is None: raise ValueError(f'the first list, in {c[:12]}, cannot be read: {broken}')
        who = signed_by(root, c, new[0] if keys is None else keys)
        if who and new: (keys, through) = new; good.append(f'{line}: signed by {who}')
        elif keys is None: raise ValueError(f'{c[:12]} brings in the list, and no key of that list signed it')
        else: wrong.append((c, f'{line}: ' + (f'signed by {who}, and its list cannot be read: {broken}' if who else 'not signed with a key of the list')))
    let = [f'{line}. Let through: {through[c]}' for c, line in wrong if c in through]
    bad = [line for c, line in wrong if c not in through]
    return good, let, bad


def main(args):
    try:
        if len(args) != 2 or sha(ROOT, 'HEAD') != args[0]: raise ValueError(f'{LIST} is not the list whose SHA-256 the workflow names')
        good, let, bad = look(ROOT, args[1])
    except (ValueError, OSError) as e: good, let, bad = [], [], [f'it cannot be found out: {e}']
    for line in good[-3:]: print(line)
    for line in let: print(line)
    for line in bad: print(f'::error::{line}')
    if bad: raise SystemExit('Nothing is published. What to do is at the top of tools/signers.py')
    print(f'{len(good)} commits, each signed with a key of {LIST}' + (f', and {len(let)} let through' if let else ''))


if __name__ == '__main__': main(sys.argv[1:])

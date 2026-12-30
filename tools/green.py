#!/usr/bin/env python3
"""green.py: were exactly these files tested already? (Issues__Send #534; Dinis Cruz, 30 December 2026: "Skip the second test")

  python3 tools/green.py <owner/repository>      prints the number of the run that tested them, or nothing. Why, on stderr. It never fails: when it cannot find out, or anything
                                                 differs, it prints nothing, and all tests run. deploy-pages.yml asks it; nothing else does.

A run counts only when all of this is true (the terms of cl-1.send.conductor):
  - its commit has the same git tree as HEAD: every file, byte for byte, the workflow and this program with them. The tree is read from the commit itself, fetched here, and not from what the API says of it
  - it is a run of .github/workflows/ci.yml in this repository, by a push or by hand: no pull request, no fork. So the workflow that ran is the one in that tree
  - it was green at the first try, and every job was: gate, app, and each machine that ci.yml names, no more and no fewer; and no step was left out but those of LEFT_OUT
  - it began at most 24 hours ago
What a run could hand over, as a file or an output, is never read. "[full tests]" in the message of the commit, or the switch of deploy-pages.yml, and all tests run.
"""
import json
import os
import re
import subprocess
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILE, AGE, ASKED = '.github/workflows/ci.yml', timedelta(hours=24), '[full tests]'
LEFT_OUT = {'A release raises the middle number, and says what is in it (Issues__Send 59)'}          # only for a pull request to main


def wanted(workflow):
    """The names of the jobs that a whole run has, from ci.yml itself. ValueError when it is written in another way than this knows."""
    names, machines = re.findall(r'^  ([\w-]+):\s*(?:#.*)?$', workflow.split('\njobs:\n', 1)[1], re.M), re.findall(r'^        machine: \[([\d, ]+)\]', workflow, re.M)
    if names != ['known', 'gate', 'app', 'parts'] or len(machines) != 1 or 'name: parts, machine ${{ matrix.machine }}' not in workflow: raise ValueError('ci.yml has other jobs than green.py knows')
    return {'known', 'gate', 'app'} | {f'parts, machine {n.strip()}' for n in machines[0].split(',')}


def wrong(run, repository, now):
    """Why this run does not count, or None. Its commit and its jobs are looked at after that."""
    began = datetime.fromisoformat(run['created_at'].replace('Z', '+00:00'))
    for bad, why in ((run['path'] != FILE, f'it is a run of {run["path"]}'), (run['event'] not in ('push', 'workflow_dispatch'), f'it began with {run["event"]}'),
                     (run['repository']['full_name'].lower() != repository.lower() or run['head_repository']['id'] != run['repository']['id'], 'its commit is of another repository'),
                     (run['status'] != 'completed' or run['conclusion'] != 'success', f'it is {run["conclusion"] or run["status"]}'), (run['run_attempt'] != 1, f'it was green only at try {run["run_attempt"]}'),
                     (not timedelta(0) <= now - began <= AGE, f'it began at {run["created_at"]}, and a day is the most')):
        if bad: return why
    return None


def missing(answer, names):
    """What is not whole in the jobs of a run, or None."""
    jobs = answer['jobs']
    if answer['total_count'] != len(jobs) or sorted(j['name'] for j in jobs) != sorted(names): return f'its jobs are not those of {FILE}'
    for j in jobs:
        if j['conclusion'] != 'success': return f'{j["name"]} is {j["conclusion"]}'
        if j['run_attempt'] != 1: return f'{j["name"]} needed another try'
        if not j['steps']: return f'{j["name"]} says no steps'
        for s in j['steps']:
            if s['conclusion'] != 'success' and not (s['conclusion'] == 'skipped' and s['name'] in LEFT_OUT): return f'{j["name"]}: "{s["name"]}" is {s["conclusion"]}'
    return None


def find(repository, tree, names, ask, tree_of, now):
    """The number of the run, or None, and what was looked at. ask(path): an answer of the API. tree_of(commit): its tree, from git, or None."""
    said = []
    since = (now - AGE).strftime('%Y-%m-%dT%H:%M:%SZ')
    for run in ask(f'/repos/{repository}/actions/workflows/ci.yml/runs?status=success&per_page=100&created=%3E%3D{since}')['workflow_runs']:
        if (run.get('head_commit') or {}).get('tree_id') != tree: continue          # only to ask less: what counts is tree_of
        number = int(run['id']); why = wrong(run, repository, now)
        if not why and not re.fullmatch(r'[0-9a-f]{40}', run['head_sha']): why = 'its commit has no number'
        if not why and tree_of(run['head_sha']) != tree: why = 'its commit has other files'
        if not why: why = missing(ask(f'/repos/{repository}/actions/runs/{number}/jobs?filter=latest&per_page=100'), names)
        if not why: return number, [*said, f'run {number} tested exactly these files: commit {run["head_sha"][:10]}, tree {tree[:10]}, {run["created_at"]}, {len(names)} jobs green at the first try']
        said.append(f'run {number} does not count: {why}')
    return None, said or [f'no green run of the last {AGE // timedelta(hours=1)} hours has the tree {tree[:10]}']


def main(repository):
    git = lambda *a: subprocess.run(['git', *a], cwd=ROOT, capture_output=True, text=True, check=True, timeout=120).stdout.strip()

    def ask(path):
        for token in dict.fromkeys((os.environ.get('GH_TOKEN'), None)):          # the runs of a public repository can be read with no token, so this one needs no more rights
            asks = urllib.request.Request('https://api.github.com' + path, headers={'Accept': 'application/vnd.github+json'})
            if token: asks.add_unredirected_header('Authorization', f'Bearer {token}')          # it goes to this host alone, and not along when the answer sends us on
            try:
                with urllib.request.urlopen(asks, timeout=30) as r: return json.load(r)
            except OSError as e: last = e
        raise last

    def tree_of(commit):
        try: git('fetch', '--quiet', '--depth=1', 'origin', commit); return git('rev-parse', '--verify', commit + '^{tree}')
        except subprocess.SubprocessError: return None

    if ASKED in git('log', '-1', '--format=%B'): return None, [f'the commit asks for them: {ASKED}']
    if git('status', '--porcelain', '--untracked-files=no'): return None, ['the files here are not those of the commit']
    return find(repository, git('rev-parse', 'HEAD^{tree}'), wanted((ROOT / FILE).read_text(encoding='utf-8')), ask, tree_of, datetime.now(timezone.utc))


if __name__ == '__main__':
    try: number, said = main(sys.argv[1])
    except Exception as e: number, said = None, [f'it could not find out: {type(e).__name__}: {str(e)[:200]}']          # in doubt always the tests
    print('\n'.join(said), file=sys.stderr); print('all tests run' if number is None else f'the tests in the browser are not run a second time: https://github.com/{sys.argv[1]}/actions/runs/{number}', file=sys.stderr)
    print('' if number is None else number)

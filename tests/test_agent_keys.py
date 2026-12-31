"""tools/agent-keys.py --check: what the gate refuses in website/data/agent-keys.json (#1052). Run: python3 -m unittest tests/test_agent_keys.py"""
import copy
import importlib.util
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
spec = importlib.util.spec_from_file_location('agent_keys', ROOT / 'tools' / 'agent-keys.py'); keys = importlib.util.module_from_spec(spec); spec.loader.exec_module(keys)
DATA = json.loads(keys.DATA.read_text(encoding='utf-8'))


def wrong(change):
    data = copy.deepcopy(DATA); change(data['agents']); return keys.problems(json.dumps(data).encode())


class AgentKeys(unittest.TestCase):
    def test_as_kept(self):
        self.assertEqual(keys.problems(keys.DATA.read_bytes()), [])

    def test_refused(self):
        first = next(i for i, a in enumerate(DATA['agents']) if a['key'])
        other = next(i for i, a in enumerate(DATA['agents']) if a['key'] and i != first)
        cases = {
            'fingerprint': lambda a: a[first].update(fingerprint='sha256:0000000000000000'),
            'whole SHA-256': lambda a: a[first].update(encryption='sha256:' + '0' * 64),
            'contact is': lambda a: a[first].update(contact=not a[first]['contact']),
            'the same agent': lambda a: a[other].update(agent=a[first]['agent']),
            'the same fingerprint': lambda a: a[other].update(key=a[first]['key'], fingerprint=a[first]['fingerprint'], encryption=a[first]['encryption']),
            'the fields are not': lambda a: a[first].update(said='more'),
            'commit': lambda a: a[first]['published'].update(commit='HEAD'),
            'not the name of an agent': lambda a: a[first].update(agent='Somebody'),
            'signing': lambda a: a[first].update(signing='sha256:abc'),
        }
        for said, change in cases.items():
            with self.subTest(said):
                self.assertTrue(any(said in line for line in wrong(change)), wrong(change))

    def test_no_private_key(self):
        mark = ' '.join(('PRIVATE', 'KEY')); pem = f'-----BEGIN {mark}-----\n' + ('MIIE' + 'vQIBADANBgkqhkiG9w0BAQEFAASC') * 20 + f'\n-----END {mark}-----'          # in pieces, so that the tripwire does not find one here
        self.assertTrue(any('private key' in line for line in wrong(lambda a: a[0].update(waits=pem) if a[0]['key'] is None else a.append({'agent': 'cl-9.x.y@z', 'key': None, 'waits': pem}))))


if __name__ == '__main__':
    unittest.main()

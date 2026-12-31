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
            'account is the start': lambda a: a[first].update(account='cl-9'),
            'helper is true or false': lambda a: a[first].update(helper='yes'),
        }
        for said, change in cases.items():
            with self.subTest(said):
                self.assertTrue(any(said in line for line in wrong(change)), wrong(change))

    def test_revoked(self):
        data = copy.deepcopy(DATA); a = next(x for x in data['agents'] if x['key'])
        text = json.dumps({'agent': a['agent'], 'status': 'revoked'})
        self.assertEqual(keys.refresh({'agents': [a]}, read=lambda at, folder: (text, 'c' * 40)), [])
        self.assertIsNone(a['key']); self.assertIn('revoked: not a key to send to', a['waits']); self.assertNotIn('encryption', a); self.assertEqual(a['published']['commit'], 'c' * 40)
        self.assertEqual(keys.problems(json.dumps(data).encode()), [], 'a revoked one stands in the file as waiting, with where it was read')

    def test_from_agents(self):
        listed = {'accounts': [{'id': 'cl-1', 'agents': [{'name': 'cl-1.send.dev'}, {'name': 'cl-1.send.new-one'}]}], 'helpers': [{'name': 'cl-1.maestro'}]}
        got = keys.from_agents(copy.deepcopy(DATA), listed)['agents']
        self.assertEqual([a['agent'] for a in got], ['cl-1.send.dev@dinis', 'cl-1.send.new-one@dinis', 'cl-1.maestro@dinis'], 'only the names of agents.json, in its order')
        self.assertTrue(got[0]['key'] and not got[0]['helper']); self.assertIsNone(got[1]['key']); self.assertTrue(got[2]['helper'])

    def test_no_private_key(self):
        mark = ' '.join(('PRIVATE', 'KEY')); pem = f'-----BEGIN {mark}-----\n' + ('MIIE' + 'vQIBADANBgkqhkiG9w0BAQEFAASC') * 20 + f'\n-----END {mark}-----'          # in pieces, so that the tripwire does not find one here
        self.assertTrue(any('private key' in line for line in wrong(lambda a: a[0].update(waits=pem) if a[0]['key'] is None else a.append({'agent': 'cl-9.x.y@z', 'account': 'cl-9', 'helper': False, 'key': None, 'waits': pem}))))


if __name__ == '__main__':
    unittest.main()

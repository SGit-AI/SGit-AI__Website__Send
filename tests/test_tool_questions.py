"""Check the first question after each tool, with the site's own translator."""
from html import unescape
from pathlib import Path
import re
import unittest

from tools import lang

ROOT = Path(__file__).resolve().parents[1]


class ToolQuestions(unittest.TestCase):
    def test_both_languages(self):
        for name in ('uuid', 'password', 'passphrase', 'photo-data', 'cards', 'key-pair', 'read-a-key'):
            with self.subTest(tool=name):
                url = f'/tools/{name}/'
                raw = (ROOT / 'website/pages/tools' / name / 'index.html').read_text(encoding='utf-8')
                source = raw.split('---', 2)[-1]
                pt = lang.page_in('pt', url, source, root=ROOT)
                pairs = []
                for page in (source, pt):
                    controls, section = page.split('<section class="t-how">', 1)
                    self.assertIn('data-tool=', controls)
                    match = re.match(r'<h2>([^<]+[?])</h2>\s*<p>([^<]+)</p>', section)
                    self.assertIsNotNone(match)
                    question, answer = map(unescape, match.groups())
                    pairs.append((question, answer))
                    # Quoted actions must already occur in this language above the answer.
                    visible = ' '.join(unescape(re.sub('<[^>]+>', ' ', controls)).split())
                    for label in re.findall('[“«]([^”»]+)[”»]', answer):
                        self.assertIn(label, visible)
                for english, portuguese in zip(*pairs):
                    self.assertNotEqual(english, portuguese)

"""Run from the site root with python3 -m unittest discover -s tests -p test_preview_urls.py."""
import tempfile
import unittest
from pathlib import Path

from tools import versions


class PreviewURLs(unittest.TestCase):
    def test_only_the_changed_picture_gets_a_new_address(self):
        host = 'https://example.invalid'
        cfg = {'host': host, 'preview': {'image': '/one.jpg'}, 'previews': [{'image': '/two.jpg'}]}
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder)
            (out / 'one.jpg').write_bytes(b'first')
            (out / 'two.jpg').write_bytes(b'second')
            before = versions.preview_urls(out, cfg)
            (out / 'one.jpg').write_bytes(b'changed')
            after = versions.preview_urls(out, cfg)
            self.assertEqual(after, versions.preview_urls(out, cfg))
        one, two = host + '/one.jpg', host + '/two.jpg'
        self.assertNotEqual(before[one], after[one])
        self.assertEqual(before[two], after[two])
        tags = f'<meta property="og:image" content="{one}"><meta name="twitter:image" content="{one}">'
        rest = f'<link rel="canonical" href="{one}"><script>{tags}</script>'
        actual = versions.rewrite(tags + rest, 'build', after)
        self.assertEqual(actual, tags.replace(one, after[one]) + rest)
        self.assertEqual(versions.rewrite(actual, 'next', after), actual)

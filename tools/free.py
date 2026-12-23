"""free.py: the free access key of /send/, from website/data/free.json, and the words that depend on it.

A page says one thing while there is a free key, and another while there is none. In any text that the build reads, that is
written as {{free:WITH A KEY||WITHOUT ONE}}. Either side can be empty. {size} and {life} on the first side are the limits
in the data, such as "4 MB" and "one day"."""
import json
import re

CHOICE = re.compile(r'\{\{free:(.*?)\|\|(.*?)\}\}', re.S)
FILE   = 'assets/app/free.js'        # the one file of www/ that may hold the key


def read(root):
    """The data, or a stop of the build when it is not right."""
    d = json.loads((root / 'website' / 'data' / 'free.json').read_text(encoding='utf-8'))
    return checked(d)


def checked(d):
    key, mb, days = d['key'], d['largest_mb'], d['days']
    wrong = [] if key is None or (isinstance(key, str) and re.fullmatch(r'[A-Za-z0-9_-]+', key)) else ['key is null, or an access key of letters, digits, - and _']
    if type(mb) is not int or not 1 <= mb <= 4: wrong.append('largest_mb is a whole number from 1 to 4')      # our server takes no more, see assets/app/size.js
    if type(days) is not int or days not in (1, 7, 30): wrong.append('days is 1, 7 or 30, as on /send/')
    if wrong: raise SystemExit('website/data/free.json: ' + '; '.join(wrong))
    return d


def words(text, d):
    """The text with every choice made."""
    life = 'one day' if d['days'] == 1 else f"{d['days']} days"
    text = CHOICE.sub(lambda m: m.group(1).replace('{size}', f"{d['largest_mb']} MB").replace('{life}', life) if d['key'] else m.group(2), text)
    if '{{free:' in text: raise SystemExit('a {{free:…||…}} that is not complete: ' + text[text.index('{{free:'):][:80])
    return text


def module(d):
    """assets/app/free.js. What it holds is public on purpose, and belongs to no other page."""
    value = f"Object.freeze({json.dumps({'key': d['key'], 'megabytes': d['largest_mb'], 'days': d['days']})})" if d['key'] else 'null'
    return f'/* Made by tools/sitekit.py from website/data/free.json: what /send/ uses for one small file of somebody with no access key. null: there is none. */\nexport const FREE = {value}\n'

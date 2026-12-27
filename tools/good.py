#!/usr/bin/env python3
"""Six checks for Send that nothing else makes today. Python only, no network.

  python3 good.py <checkout of the site>                 what it finds, one line each
  python3 good.py <checkout> --limits limits.json        fails when a check finds more than its limit
  python3 good.py --self-test                            proves that each check fails when it should
"""
import json, re, sys, tempfile
from html.parser import HTMLParser
from pathlib import Path

VOID = {"area", "br", "col", "hr", "img", "input", "link", "meta", "source", "wbr"}
COLOUR = re.compile(r"#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)a?\(")

class Page(HTMLParser):
    """The controls, links, column titles and on... attributes of one page."""
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.open, self.items, self.labels, self.ids = [], [], set(), {}
        self.feed(text); self.close()
    def handle_starttag(self, tag, attrs):
        a = {k: v or "" for k, v in attrs}
        node = dict(tag=tag, a=a, text="", line=self.getpos()[0], label=any(n["tag"] == "label" or (n["a"].get("role") == "button" and n["a"].get("aria-label")) for n in self.open))
        if tag == "label" and a.get("for"): self.labels.add(a["for"])
        if tag == "img" and a.get("alt"): self.handle_data(a["alt"])
        if a.get("aria-label") and tag not in VOID: self.handle_data(" " + a["aria-label"] + " ")
        self.items.append(node)
        if a.get("id"): self.ids[a["id"]] = node
        if tag not in VOID: self.open.append(node)
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID: self.handle_endtag(tag)
    def handle_endtag(self, tag):
        if any(n["tag"] == tag for n in self.open):
            while self.open.pop()["tag"] != tag: pass
    def handle_data(self, data):
        if not any(n["tag"] in ("script", "style") for n in self.open):
            for n in self.open: n["text"] += data

def name(page, n):
    a = n["a"]
    said = a.get("aria-label") or a.get("title") or " ".join(page.ids[i]["text"] for i in a.get("aria-labelledby", "").split() if i in page.ids)
    if n["tag"] == "input" and a.get("type") in ("submit", "button", "reset"): said = said or a.get("value", "")
    if n["tag"] in ("input", "select", "textarea"): return said.strip() or n["label"] or a.get("id") in page.labels
    return said.strip() or n["text"].strip()

def pages(root):
    for f in sorted((root / "www").rglob("*.html")): yield f.relative_to(root), Page(f.read_text(encoding="utf-8"))

def control_names(root):
    for f, p in pages(root):
        for n in p.items:
            control = n["tag"] in ("button", "select", "textarea") or (n["tag"] == "a" and "href" in n["a"]) or (n["tag"] == "input" and n["a"].get("type") != "hidden")
            if control and "hidden" not in n["a"] and not name(p, n): yield f"{f}:{n['line']}: <{n['tag']}> has no name"

def no_code_in_markup(root):
    for f, p in pages(root):
        for n in p.items:
            for k in n["a"]:
                if re.match(r"on[a-z]+$", k): yield f"{f}:{n['line']}: {k} on <{n['tag']}>"

def column_titles(root):
    for f, p in pages(root):
        for n in p.items:
            if n["tag"] == "th" and not n["text"].strip(): yield f"{f}:{n['line']}: a column or row with no title"

def same_words_same_place(root):
    for f, p in pages(root):
        seen = {}
        for n in p.items:
            words = re.sub(r"[^a-z0-9]+", " ", (n["a"].get("aria-label") or n["text"]).lower()).strip()          # the name that somebody hears
            if n["tag"] == "a" and n["a"].get("href", "").startswith("/") and " " in words: seen.setdefault(words, set()).add(n["a"]["href"])
        for words, places in sorted(seen.items()):
            if len(places) > 1: yield f"{f}: \"{words}\" leads to {' and '.join(sorted(places))}"

def named_colours(root):
    for f in sorted((root / "website" / "assets").rglob("*.css")):
        if "vendor" in f.parts: continue
        text = re.sub(r"/\*.*?\*/", lambda m: "\n" * m[0].count("\n"), f.read_text(encoding="utf-8"), flags=re.S)
        for i, line in enumerate(text.split("\n"), 1):
            rest = re.sub(r"--[\w-]+\s*:[^;}]*", "", line)      # giving a colour its name is the one place for it
            for c in COLOUR.findall(rest): yield f"{f.relative_to(root)}:{i}: {c} has no name"

def no_mocks(root):
    for f in sorted((root / "tests").rglob("*")):
        if f.suffix in (".js", ".mjs", ".cjs", ".py"):
            for i, line in enumerate(f.read_text(encoding="utf-8").split("\n"), 1):
                if re.search(r"\b(?:jest|vi)\.(?:mock|fn|spyOn)\b|\bsinon\b|unittest\.mock|\bMagicMock\b|\bmonkeypatch\b", line): yield f"{f.relative_to(root)}:{i}: a mock"

def no_pretend(root):
    """The token of a sign-in goes only to Google's API: places.mjs lets it go elsewhere only with the pretend key set to true, for the tests' own Drive. Any pretend key in website/ fails, whatever its value (security rounds 135 and 137)."""
    for f in sorted((root / "website").rglob("*")):
        if f.suffix in (".js", ".mjs", ".html"):
            for i, line in enumerate(f.read_text(encoding="utf-8").split("\n"), 1):
                if re.search(r"[{,]\s*pretend\s*[:,}]", line): yield f"{f.relative_to(root)}:{i}: a pretend key is for tests/ only"

PASSKEY_FILE, PASSKEY_PAGES = 'passkey.mjs', ('mykey-sealed.js', 'sealed-form.js', 'unlock.js', 'swap.js')
def passkey_calls(root):
    """Only assets/app/passkey.mjs calls navigator.credentials, and only the code that opens a person's key imports it (#507, security's plan C,
    point 4): no other page, and never the recorder, can raise a passkey prompt."""
    call = re.compile(r"\bnavigator\s*\.\s*credentials\b|\bcredentials\s*\.\s*(get|create)\s*\(|\[\s*['\"`]credentials['\"`]\s*\]|['\"`]credentials['\"`]\s*in\b")          # also navigator['credentials'] (round 148)
    imp = re.compile(r"['\"`][^'\"`]*passkey\.mjs['\"`]")          # any path that ends in passkey.mjs
    for f in sorted((root / "website").rglob("*")):
        if f.suffix not in (".js", ".mjs", ".html"): continue
        for i, line in enumerate(f.read_text(encoding="utf-8").split("\n"), 1):
            if call.search(line) and f.name != PASSKEY_FILE and not line.lstrip().startswith(('*', '/*', '//')): yield f"{f.relative_to(root)}:{i}: only {PASSKEY_FILE} may ask for a passkey"
            if imp.search(line) and f.name not in PASSKEY_PAGES: yield f"{f.relative_to(root)}:{i}: only {', '.join(PASSKEY_PAGES)} may import {PASSKEY_FILE}"

CHECKS = {f.__name__: f for f in (control_names, no_code_in_markup, column_titles, same_words_same_place, named_colours, no_mocks, no_pretend, passkey_calls)}

GOOD = {"www/index.html": '<label for="s">Secret</label><input id="s"><div role="button" aria-label="Choose a file"><input type="file"></div><button aria-label="Close"><svg></svg></button><a href="/send/">Send a file</a><a href="/send/">Send a file</a><table><tr><th>Step</th></tr></table>',
        "website/assets/a.css": ":root{--ink:#123456}\n/* #fff */ p{color:var(--ink)}", "tests/t.mjs": "assert(open(sealed) === text)"}
BAD = {"control_names": ("www/index.html", "<button><svg></svg></button>"), "no_code_in_markup": ("www/index.html", '<p onclick="go()">x</p>'),
       "column_titles": ("www/index.html", "<table><tr><th> </th></tr></table>"),
       "same_words_same_place": ("www/index.html", '<a href="/a/">Share a secret</a><a href="/a/#b">Share a secret</a>'),
       "named_colours": ("website/assets/a.css", "p{color:#fff}"), "no_mocks": ("tests/t.mjs", "jest.mock('x')"),
       "no_pretend": ("website/assets/app/a.mjs", "drivePlace({ token, pretend })"),
       "passkey_calls": ("website/assets/app/a.js", "await navigator['credentials'].get({ publicKey }); import('/assets/app/passkey.mjs')")}

def self_test():
    wrong = 0
    for case in [None, *BAD]:
        with tempfile.TemporaryDirectory() as d:
            files = dict(GOOD, **({BAD[case][0]: BAD[case][1]} if case else {}))
            for path, text in files.items():
                (Path(d) / path).parent.mkdir(parents=True, exist_ok=True); (Path(d) / path).write_text(text, encoding="utf-8")
            hit = [k for k, c in CHECKS.items() if list(c(Path(d)))]
            ok = hit == ([case] if case else []); wrong += not ok
            print("ok  " if ok else "BAD ", case or "good files", "->", hit or "nothing found")
    return wrong

def main():
    if "--self-test" in sys.argv: return self_test()
    root = Path(sys.argv[1])
    limits = json.load(open(sys.argv[sys.argv.index("--limits") + 1], encoding="utf-8")) if "--limits" in sys.argv else None
    bad = 0
    for k, check in CHECKS.items():
        found = list(check(root)); most = (limits or {}).get(k, 0)
        over = limits is not None and len(found) > most; bad += over
        print(f"{'FAIL' if over else 'ok  ' if limits is not None else '    '} {k}: {len(found)}" + (f", limit {most}" if limits is not None else ""))
        if limits is None or over: print("".join(f"       {x}\n" for x in found), end="")
    return bad

if __name__ == "__main__": sys.exit(bool(main()))

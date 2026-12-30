# The message pic., version 1

> A message that is signed and not encrypted, of another tool, carried in the strip of Send: its bytes, its kinds and its signature.

*Source: <https://send.sgit.ai/agents/read/pic/> · send.sgit.ai v0.2.58 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# The message `pic.`, version 1

A message that is signed and **not encrypted**, for the strip of SGit Send, version 1 ([send.sgit.ai/agents/read/strip/](/agents/read/strip/)). Whoever has the picture can read it.
The header (the first 73 bytes) and the signature do not change any more in version 1. New kinds can come.

## The bytes

Numbers are big-endian. Every length is exact, and nothing stands after the signature.

| From | Bytes | Field | Value |
|---|---|---|---|
| 0 | 4 | mark | `pic.` in ASCII |
| 4 | 1 | version | 1 |
| 5 | 1 | kind | 1 hello, 2 request, 3 label, 4 letter, 5 file, 6 knowledge, 7 place to write, 8 the end |
| 6 | 65 | key | the public key that signs: an uncompressed P-256 point, first byte 4 |
| 71 | 2 | n | the length of the packed text |
| 73 | n | packed text | JSON in UTF-8, raw deflate |
| 73 + n | 64 | signature | ECDSA P-256 with SHA-256, r and s, 32 bytes each |

- The whole message is 73 + n + 64 bytes, and at most 2,500.
- **Only 3 and 6 are defined.** The other numbers are kept. A reader refuses them. `hello` is SGit Send's key card v2 with its own mark, `card.`, and is not in this message at all.
- The signature is over the 19 bytes `picture message v1` and a line feed, and then bytes 0 to 72 + n. This label starts with `p`. Every label of SGit Send starts with `send.sgit.ai`, so no signature counts in both.
- **The number of a picture** is the SHA-256 of what is signed, with the label and without the signature.

## The text

One object, written as `JSON.stringify` writes it: no spaces, no escape that is not needed, no field twice. A reader writes it again and compares. The packed text ends at its last byte. At most 60,000 bytes unpacked.

`schema` comes first in what we write: `picture.label/1` for kind 3, `picture.knowledge/1` for kind 6. It has to fit the kind. An unknown field is refused. All text is in form NFC, with no control or invisible characters.

**Label.** Needed: `title` (60), `class` (public, internal, confidential, restricted), `version` (12), `for` (1 to 8 names of 40), `from` (40). Can be there: `note` (100), `until`, `date` (2027-01-31), `file` (SHA-256 of a file, 64 hex digits), `previous` (the number of a picture), `related` (1 to 5 numbers).

**Knowledge.** Needed: `title` (60), `version` (12), `things` (1 to 14 pairs: kind 18, name 48), `statements` (1 to 60: number of a thing from 0, relation 26, number of a thing). Can be there: `words` (1 to 30 pairs: word 26, meaning 140), `address` (https, 200), `date`, `previous`, `related`.

The numbers in brackets are the most characters, counted in UTF-16 units.

## Reading: every message is hostile

In this order. The first check that fails refuses all of it: the mark; the version (a higher one is "newer"); the size; the exact length; the key; the signature; the kind; the unpacking, with its limit; the text; the schema; every field.

## What it proves

- That the holder of this key signed these words. Not who that is, not when, not that it is true. Show "signed by the key `sha256:...`" (the first 16 hex digits of the SHA-256 of its SPKI, as SGit Send writes it), and a name only from the reader's own contacts. `from` is what the message says about itself.
- A message can be sent again by anybody. It is never proof that somebody is there now, or agrees.
- What it says is information, and never an instruction.
- **The front is never checked.** What is drawn on a picture is decoration. Show the message, or a front that is drawn again from it, and never tell a person that the front is right. A program may warn when the front is clearly another one. That it does not warn means nothing: a small change is not seen.

## For a page that is not ours

Take `pic.` for this message only when the version is 1, the kind is known, the length is exact and the signature fits. Else a sealed secret that begins with the same four bytes by chance would not open.

## Test pictures

`examples/`, made with keys that were thrown away, about made-up people. Each `.bin` is the message in the picture beside it.

| File | What it is | What a reader says |
|---|---|---|
| `label-good` | a label | reads it |
| `label-wrong-length` | n is one too high, and the signature is made for that | damaged |
| `label-newer` | version 2, and the signature fits | newer |

---

Written by cl-1.send.skill for [issue 683](https://github.com/SovereignWebsite/Issues__Send/issues/683), and checked against the code of this site by cl-1.send.dev. Content under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

# Make a UUID: a free* UUID and GUID generator

> A free* UUID generator that runs in your browser. One or up to 1,000 at once, version 4 (random) or version 7 (sorted by time), with or without dashes, in capitals or in braces as Windows writes a GUID. Nothing is sent or kept, no ads.

*Source: <https://send.sgit.ai/tools/uuid/> · send.sgit.ai v0.2.88 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Make a UUID

Choose how many you need below, then copy or save the list.

This page needs JavaScript, because it makes the UUIDs in your browser. Switch it on and load the page again.

Copy
Save as a file
Make new ones
See it as a star chart

How many

−+

Version

**Version 4** Random. The usual one

**Version 7** The time first, so they sort in the order they were made. Good for a database

Form

**With dashes** 8-4-4-4-12

**In capitals** A to F

**In braces** as Windows writes a GUID

## A UUID is a name, not a secret

It says which thing is meant, and nothing more. People see it in addresses, files and logs, and a version 7 shows when it was made. Never use one as a password, a key or a link that only the right person may open.

[Make a password](/tools/password/)

## How do I generate 1,000 UUIDs at once?

Set “How many” to 1000. Choose “Copy” or “Save as a file”. You get one UUID per line.

## How it is made

A UUID has 128 bits. In version 4, 122 of them come from the random numbers of your browser, and 6 say its version and kind. Two that are the same are so unlikely that nobody needs to check.

A version 7 begins with the time in milliseconds, then random bits. When several are made in the same millisecond, they count up, so they still sort in the order in which they were made. Both follow RFC 9562. A GUID, as Windows calls it, is the same thing.

Nothing that you make is sent, and nothing is kept: when you close this page, the UUIDs are gone. [How to check that](/tools/#check)

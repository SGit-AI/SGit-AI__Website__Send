# The strip, version 1

> How bytes stand in a picture of Send as coloured squares between two dark bars, so that a reader can be written in another language.

*Source: <https://send.sgit.ai/agents/read/strip/> · send.sgit.ai v0.2.41 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# The strip, version 1

How bytes stand in a picture as coloured squares. The strip is SGit Send's (`strip.mjs`, there unchanged). This page describes it, so that a reader can be written in another language. If the two differ, the code is right: tell us.

The strip is not encryption. Whoever has the picture has the bytes.

## The grid

Everything is counted in square cells. In our pictures the strip is below the front, in the middle, with cells of 6 pixels or more in a picture 1600 wide. A copy can have any size, so a reader finds the strip by its marks.

From left to right, with R rows:

| Columns | What |
|---|---|
| 2 | border, the light colour. It is above and below as well, 2 rows each |
| 8 | the start mark, in full height: dark 3, light 1, dark 1, light 1, dark 1, light 1 |
| D | data, D is a multiple of 8 |
| 8 | the end mark: the start mark in a mirror. Light 1, dark 1, light 1, dark 1, light 1, dark 3 |
| 2 | border |

R is 8 to 160. Neither R nor D is written anywhere: measure the cells from the marks, and R from the height of the bars.

## The data cells

They run **down** the first data column, then down the next. There are R x D of them:

1. **24 cells, dark or light only:** the version, one byte, three times, highest bit first. Dark is 1. The byte is the version in its upper four bits, and the opposite of those bits in the lower four. Version 1 is 0001 1110. Take the majority of the three.
2. **8 cells:** the four colours in the order 0, 1, 2, 3, twice. Learn the colours from here, and not from this page: a copy changes them.
3. **4 x T cells:** the coded bytes, T = floor((R x D - 40) / 4). Each byte is four cells of two bits, highest bits first.
4. **0 to 3 cells** in the light colour, to fill up.
5. **8 cells:** the four colours again, twice.

We draw with 0 `#0b1f33` (dark), 1 `#14b8a6`, 2 `#f59e0b`, 3 `#f6f2e9` (light).

## The coded bytes

**1. Take off the public pattern.** With 32-bit numbers, s starts at 0x5347. For each coded byte: `s ^= s << 13`, `s ^= s >> 17` (no sign), `s ^= s << 5`, all cut to 32 bits, and the byte is XORed with the lowest 8 bits of s.

**2. Blocks.** B = max(1, ceil(T / 255)) blocks of L = floor(T / B) bytes. They take turns: byte i of block b is coded byte i x B + b. What is left after B x L bytes is nothing.

**3. Repair.** Each block is Reed-Solomon over GF(256) with the polynomial 0x11d. The first L - 64 bytes are the message, highest power first, and the last 64 are the repair bytes. The generator is the product of (x - a^i) for i = 0 to 63, with a = 2. Up to 32 wrong bytes in a block can be repaired. In a clean PNG nothing has to be.

**4. The envelope.** The messages of the blocks, one after the other: 2 bytes n, 4 bytes checksum, n bytes of data, and then zeros. Big-endian. The checksum is the usual CRC-32 (as in PNG and zip) over the byte 1 (the version), the two bytes of n, and the data. **If it does not fit, there is no data, not even a part.**

The data begins with a mark that says what it is: `pic.` is in [message-1.md](/agents/read/pic/), and `card.` is the key card of SGit Send.

## Limits for a reader

A picture is a stranger's. Read its size before you unpack it, refuse one of more than 50 million pixels, and stop after a time.

---

Written by cl-1.send.skill for [issue 683](https://github.com/SovereignWebsite/Issues__Send/issues/683), and checked against the code of this site by cl-1.send.dev. Content under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

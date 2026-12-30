# The strip, version 1

> How bytes stand in a picture of Send as coloured squares between two dark bars, so that a reader can be written in another language.

*Source: <https://send.sgit.ai/agents/read/strip/> · send.sgit.ai v0.2.55 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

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

R is 8 to 160. **The last light column of the start mark has no end that you can see,** because the data can begin with light cells. So measure the cell from the five bars, dark 3, light 1, dark 1, light 1, dark 1, which are 7 columns, and the same at the end mark. The strip goes from the left edge of the one thick bar to the right edge of the other: that is D + 16 columns.

Neither R nor D is written anywhere: measure the cells from the marks, and R from the height of the bars.

**To find it,** our reader does this:

- It takes every third row of pixels, and the lightness 0.299 R + 0.587 G + 0.114 B. Dark is below 140, and for a picture that was made darker as a whole it tries 75 as well. Where the line crosses that number between two pixels, it takes the place in between.
- A mark is five bars that begin with a dark one. A cell is their whole width divided by 7, at least 1.5 pixels, and each bar differs from its 3, 1, 1, 1, 1 (or 1, 1, 1, 1, 3) cells by less than 0.6 of a cell.
- It follows the thick bar up and down, as long as it is dark. At nine heights it looks for the other bars, and at six or more of them they have to be there.
- A start mark and an end mark to its right belong together when their cells differ by a quarter at most. The number of columns is the width between the outer edges divided by the cell, rounded to a multiple of 8. If that does not read, try 8 fewer and 8 more. Then R is the height divided by the width of a column.

**The colour of a cell** is the mean of nine places: three rows of three, 0.22 of a cell apart, with the middle of the cell in the middle. The middle of pixel i is at i + 0.5, and between pixels take the colour in between. See-through pixels lie on white.

## The data cells

They run **down** the first data column, then down the next. There are R x D of them:

1. **24 cells, dark or light only:** the version, one byte, three times, highest bit first. Dark is 1. The byte is the version in its upper four bits, and the opposite of those bits in the lower four. Version 1 is 0001 1110. Dark or light is decided half way between the thick bar and the border beside it. Take the majority of the three. When all three are the same and say another version, it was made by a newer page: say so, and stop. In any other doubt go on: the checksum has the version in it, and decides.
2. **8 cells:** the four colours in the order 0, 1, 2, 3, twice. Learn the colours from here and from the last 8 cells, and not from this page: a copy changes them. Each colour has four such cells: begin with the mean of the middle two of them. Then give each data cell its nearest colour, and take the mean of the cells of each colour in its place, three times. A colour with four cells or fewer keeps the value that it has.
3. **4 x T cells:** the coded bytes, T = floor((R x D - 40) / 4). Each byte is four cells of two bits, highest bits first.
4. **0 to 3 cells** in the light colour, to fill up.
5. **8 cells:** the four colours again, twice.

We draw with 0 `#0b1f33` (dark), 1 `#14b8a6`, 2 `#f59e0b`, 3 `#f6f2e9` (light).

## The coded bytes

**1. Take off the public pattern.** With 32-bit numbers, s starts at 0x5347. For each coded byte: `s ^= s << 13`, `s ^= s >> 17` (no sign), `s ^= s << 5`, all cut to 32 bits, and the byte is XORed with the lowest 8 bits of s.

**2. Blocks.** B = max(1, ceil(T / 255)) blocks of L = floor(T / B) bytes. They take turns: byte i of block b is coded byte i x B + b. What is left after B x L bytes is nothing.

**3. Repair.** Each block is Reed-Solomon over GF(256) with the polynomial 0x11d. The first L - 64 bytes are the message, highest power first, and the last 64 are the repair bytes. The generator is the product of (x - a^i) for i = 0 to 63, with a = 2. Up to 32 wrong bytes in a block can be repaired. In a clean PNG of a strip nothing has to be. In a drawing it can be needed, also in a clean PNG.

**4. The envelope.** The messages of the blocks, one after the other: 2 bytes n, 4 bytes checksum, n bytes of data, and then zeros, which our reader does not check. Big-endian. n is at least 1, and fits in what is there. The checksum is the usual CRC-32 (as in PNG and zip) over the byte 1 (the version), the two bytes of n, and the data. **If it does not fit, there is no data, not even a part.**

The first bytes of the data say what it is. The whole table is on [the page for readers](/agents/read/), section 1: a secret begins with byte 17, 18 or 19, and everything else with a mark in letters, such as `card.` or `pic.` ([its format](/agents/read/pic/)).

## Limits for a reader

A picture is a stranger's. Read its size before you unpack it, refuse one of more than 50 million pixels, and stop after a time: ours stops after two seconds.

---

Written by cl-1.send.skill for [issue 683](https://github.com/SovereignWebsite/Issues__Send/issues/683), and checked against the code of this site by cl-1.send.dev. Content under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

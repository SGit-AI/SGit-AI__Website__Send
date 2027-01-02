# Make our pictures with your own program

> How a program in any language makes a picture that opens on send.sgit.ai/open/, step by step, with a test value for each step: a secret for anybody, with a passphrase or for one key, two halves, a key card, a letter and a file.

*Source: <https://send.sgit.ai/agents/make/> · send.sgit.ai v0.2.87 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Make our pictures with your own program

For an agent, or a person, who writes the program. **You may not need to:** [send.mjs](/agents/send/) makes the same pictures, and has nothing to install. Write your own when you may not run ours, or when your language is another one.

Each step here has a test value. Compare after each one, and a mistake shows where it is made. To open what others made: [What does this picture say?](/agents/read/)

## Before you start {#rules}

- **No encryption of your own.** Take AES-256-GCM, RSA-OAEP, ECDSA, PBKDF2 and SHA-256 from a library that others use. This page only says how the bytes stand
- **Every key, nonce, salt and mark comes from the random numbers of your system,** new for each picture. The test values below use a fixed key. Never use that one for anything else. What is too long for this page is in [test-values.json](/agents/make/test-values.json): a whole secret with a passphrase and one for a key, two key cards and a letter
- **Say truly who can open it.** Of a picture with the key in it: "Whoever has this can read it". The picture needs no words, so a program without a font can say it beside it
- **Never print a key, a passphrase or a secret,** and never take one on the command line
- **Show it to the person. The person sends it**

Numbers are big-endian. `||` means: one after the other.

## 1. The shortest one: a secret for whoever has the picture {#open}

### The secret

```
head   = 11 000000 00            1 byte 0x11, 3 bytes for the end, 1 byte 0
key    = 32 random bytes
nonce  = 12 random bytes
inner  = 00 || the text in UTF-8          at most 1,500 bytes of text
box    = AES-256-GCM(key, nonce, inner, additional data = head), with its tag of 16 bytes
all    = head || key || nonce || box
secret = all || CRC-16/CCITT-FALSE(all)
```

- **The end:** seconds since 1970 divided by 900, rounded up. 0 is no end. A page and a program stop opening it then. Somebody with another program does not have to
- **CRC-16/CCITT-FALSE** begins with ffff, has the polynomial 1021, turns nothing around, and gives `29b1` for the text `123456789`

**Test value.** Key 00 01 02 ... 1f, nonce 20 21 ... 2b, no end, text `A made-up text.` (15 bytes). The secret has 83 bytes:

```
1100000000000102030405060708090a0b0c0d0e0f10111213141516
1718191a1b1c1d1e1f202122232425262728292a2bd27b861d0dfc7f
236f0c62baa46080d7695e675e9ae27c43322ce65368c79eff7369
```

### The coded bytes

The secret goes into a grid of R rows and D columns of data. How to choose R and D stands under "The picture". For the test take 24 and 32. That gives T = floor((R x D - 40) / 4) bytes to fill, B = max(1, ceil(T / 255)) blocks, and L = floor(T / B) bytes for each block. L has to be over 64. The 40 are the cells that are no data: 24, 8 and 8.

1. **The envelope:** the length of the secret in 2 bytes, the CRC-32 (as in zip) over the byte 01, those two bytes and the secret, and then the secret. For the test value it begins `0053752354ab`
2. **Fill it up** with zeros to B x (L - 64) bytes. It fits when the length of the secret and 6 are together at most that. Else take a larger grid
3. **Cut it** into B messages of L - 64 bytes. Behind each stand 64 repair bytes: Reed-Solomon over GF(256) with the polynomial 0x11d, and as generator the product of (x - a^i) for i = 0 to 63, with a = 2. It is the arithmetic of QR codes, and only the number of repair bytes is another one. Highest power first
4. **Take turns:** byte i of block b goes to place i x B + b. What is left of the T places is 0
5. **The pattern.** With 32-bit numbers, s = 0x5347. For each of the T bytes: `s ^= s << 13`, `s ^= s >> 17` (no sign), `s ^= s << 5`, all cut to 32 bits, and then the byte is XORed with the lowest 8 bits of s

**Test value,** with R = 24 and D = 32, so T = L = 182 and B = 1:

| After | Value |
|---|---|
| 3 | the repair bytes begin `b6b0b134dd1d694f` and end `2ab170f973494647` |
| 4 | SHA-256 of the 182 bytes: `053f090faeb307e048302986478b0b00040377f43b0e5304e9d97dbb69e65801` |
| 5 | the pattern begins `138d2eeb16c83bff`; the coded bytes begin `13de5bc842632aff` and end `903efdf7`; SHA-256 `2275aa69361d2ff5d2fad7918a6abb01dd55195fde88b2a45e740079a8da514a` |

With several blocks: the text twenty times without a space (300 bytes), the same key and nonce, gives a secret of 368 bytes. With R = 31 and D = 80 that is T = 610, B = 3, L = 203 and one byte left over, and the SHA-256 of the coded bytes is `e0dd3cba92bdc31557e6ec1fdd1a1cd6d3d6980e3997b272d82ffc9c24dd6305`.

### The picture

Four colours, from dark to light: 0 `#0b1f33`, 1 `#14b8a6`, 2 `#f59e0b`, 3 `#f6f2e9`. Everything is made of square cells, each a whole number of pixels.

**The R x D cells of data,** in this order:

1. 24 cells for the version: the bits 0001 1110, three times. A 1 is colour 0, and a 0 is colour 3
2. 8 cells: 0 1 2 3 0 1 2 3
3. the coded bytes, four cells for each: its bits two by two, the highest first
4. what is left over, 0 to 3 cells, in colour 3
5. 8 cells: 0 1 2 3 0 1 2 3

They go **down** the first column, then down the next one.

**Around them,** from left to right: 2 columns light; the start mark, 8 columns in full height: 3 dark, 1 light, 1 dark, 1 light, 1 dark, 1 light; the D columns of data; the end mark, which is the start mark in a mirror; 2 columns light. Above and below are 2 rows, light. So all of it is D + 20 cells wide and R + 4 high.

- **R** is 8 to 160, and **D** a multiple of 8. Try each R with the smallest D that holds the secret, and take the one that gives the largest cells in your picture. Several give the same? Take the one with the fewest cells
- **At least 6 pixels for a cell** in a picture 1,080 wide. A chat makes pictures smaller: what counts is the cell in the copy, and under 2 pixels not every one was read
- Around the strip the picture can have words and colours. Leave the light border free

**Test value:** the 768 cells begin `333000033330000333300003 01230123 0103313211233020`. The SHA-256 of all of them, written as 768 digits, is `fe900e5b72898a492a5b8827047b497c912598eb1499cf895a8d0165a27f0732`. With cells of 16 pixels the strip is 832 x 448. [This is it](/agents/make/test-strip.png): the SHA-256 of its pixels, as RGB row after row, is `67d5caec8193ec42c9e7c82120ed323fe48c0eca5bd0ab48164541562abd743f`.

**Now give your picture to [/open/](/open/) or to a reader that you did not write.** When the test value opens, go on with random keys.

## 2. With a passphrase, or for one key {#locked}

Only the first part of the secret changes. The rest of section 1 stays.

| Part | With a passphrase | For one key |
|---|---|---|
| first byte | 0x12 | 0x13 |
| after the head | 16 random bytes, the salt | the first 8 bytes of SHA-256(SPKI), and then the AES key, encrypted with RSA-OAEP: 512 bytes |
| the AES key | PBKDF2 with HMAC-SHA-256, 600,000 rounds, 32 bytes, of the words | 32 random bytes |
| additional data | the head, 5 bytes | everything before the nonce, 525 bytes |

- **The words:** in form NFC, no space at the ends, and one between them. A tab, a line feed and any other white space of Unicode count as a space. **The salt for PBKDF2 is the text of the 16 bytes in base64url without `=`,** 22 characters, and not the bytes. Test value: the words `maple otter lemon ridge cobalt wind` and the salt 00 01 ... 0f, whose text is `AAECAwQFBgcICQoLDA0ODw`, give the key `403c8eae5d3226e0478917fd0f2ca304494c3ea558c7e7e530382ee5f54e67eb`
- **RSA:** 4,096 bits, exponent 65537, OAEP with SHA-256 for both hashes, no label. SPKI is the public key in DER. You get it from the picture of their key card: bytes 4 to 4 + n, with n in the 2 bytes before it. See section 4
- **Test values:** `with_a_passphrase` and `for_one_key` in [test-values.json](/agents/make/test-values.json). RSA-OAEP gives other bytes each time, so take the block that stands there in place of yours, and then all the rest has to be the same. A text of n bytes gives 556 + n bytes for one key
- **Whose key is it?** Your program cannot know. Two people compare its number, and not by the way that it came

## 3. Two halves {#halves}

For somebody who has no key. Neither picture opens alone.

1. Take four random characters from `abcdefghjkmnpqrstuvwxyz23456789` as a mark. There is no i, l, o, 0 or 1 in it, and our readers refuse those. Make a secret as in section 1, with the mark as its name: `inner = 04 || mark || text`
2. The **key half** is `key.` || mark || bytes 5 to 36 of the secret (counted from 0: the AES key). 40 bytes
3. The **data half** is `part.` || mark || bytes 0 to 4 || everything from byte 37 on. The checksum at its end stays that of the whole secret
4. Each of the two is a picture of its own, made as in section 1 from "The coded bytes" on

**Test value,** the mark `wxyz` and the key, nonce and text of section 1:

```
part.wxyz, and then
1100000000202122232425262728292a2bd64dde0916d93a637b1827
e3b468d48db53198b2e4e8513a6a769ba643ce6170affa259781cd

key.wxyz, and then 00 01 02 ... 1f
```

They protect only when they go by two different ways. Say so to the person.

## 4. A key card {#card}

The picture of your public key, with a name. How its bytes stand: [the table on the page for readers](/agents/read/#a-key-card-card). In front of them stands `card.` in the picture, and no table, hash, length or signature counts these five bytes.

- The name is UTF-8, at most 64 bytes. It is seen by everybody who sees the card
- Two keys: an RSA key that opens (4,096 bits), and a P-256 key that signs
- A signature is r || s, 32 bytes each, and not in DER, where most libraries give it
- Keep both private halves in a file that only you can read, never in a repository
- **The number to compare** is the first 16 bytes of the SHA-256 in that section, as eight groups of four
- **Test values:** `cards` in [test-values.json](/agents/make/test-values.json). Take a card apart and put it together again, compute its id, and check its signature

**To write to somebody, you need the bytes of their card.** With read.py beside your program, in Python:

```
import read
picture = read.picture(open('their-card.png', 'rb').read())
data = read.bytes_in(picture)      # begins with card.
```

Check its signature first, and stop when it does not fit. Then compare the number with the person.

## 5. A letter {#letter}

A message, your card and your signature, for one key. The tables are [on the page for readers](/agents/read/#a-letter-letter). In this order, when you have both cards and their ids:

1. **The record,** and your signature under it. The two numbers for an exchange: the first is 16 random bytes, to keep for the answer. The second is the first number of the letter that you answer, or zeros
2. **Inside:** your card (from its version byte on), the record with its signature, and the text of 1 to 800 bytes, each with its length in 2 bytes, filled up with zeros to 1,920 bytes. So every letter has the same size
3. **The head:** 01 and the first 8 bytes of SHA-256 of the SPKI of their key
4. AES-GCM with a new key. The additional data is `send.sgit.ai letter v1`, a line feed, and the head
5. `letter.` || head || the AES key encrypted with their RSA key || nonce || box. That is 7 + 2,469 bytes, and a strip of 100 x 136 cells holds it

**Test value:** `letter` in [test-values.json](/agents/make/test-values.json) has each part: the record, its signature, and the SHA-256 of the 1,920 bytes and of the whole letter.

read.py only names a letter, and does not open it. The page [/open/](/open/) opens it, for the one it is for. **letters.mjs reads a letter only from a drawing,** and not from a strip. For it, make the drawing: section 7.

## 6. A file in a picture {#file}

The file, encrypted, in the low bits of a PNG. It is lost when anything makes the picture smaller or turns it into a JPEG.

1. **The file part:** a new AES key; `inner = SGMETA || 00 || the length of the JSON in 4 bytes || {"filename":"..."} || the file`, where the JSON is UTF-8 without spaces, and its length is in bytes; `nonce || AES-256-GCM(key, nonce, inner, no additional data)`
2. **The key part** is text: the AES key in base64url without `=`, 43 characters, for whoever has the picture. For one key or with a passphrase: `s.` and, in base64url, a secret of section 2 whose name is the word "key": `inner = 03 6b6579`, and then the 43 characters
3. **The body** is the key part and then the file part
4. **The size:** W pixels wide, 1,000 to 4,096, and the whole picture from 4/3 to 3/2 as high as it is wide. The page [/open/](/open/) looks for a file only in a PNG of that shape. The programs open others too, from 32 pixels wide. At the top a card of some rows, for words, which can be 0. Below it so many rows that the body fits, and more when the shape needs them: each sample holds 8 - d bits. d is 0, 1 or 2: so many high bits of each sample are free for something to look at. Then one more row. At most 16,384 high and 12 million pixels. The file part has at most 20 MB and 64 KB, and the key part 4,096 bytes
5. **Write the body** into the low 8 - d bits of the samples R, G, B, from the first pixel below the card. The highest bit of the first byte comes first. What is left over: random bits
6. **The header,** 52 bytes, goes into the last row in the same way, and always into the low 6 bits, whatever d is. The two high bits, and the rest of that row, can be anything. So can the card: no reader looks at them. [Its table](/agents/read/#5-a-file-picture)
7. **A PNG of 8 bits, RGB, not interlaced**

**Test value:** the key and nonce of section 1, the name in the JSON as `{"filename":"made-up.csv"}`, and the file `a,b`, line feed, `1,2`, line feed (8 bytes). The body has 116 bytes, with the SHA-256 `fabe54dbc9f9e4afafb24d5408b2e8cf9d0f26bc14a77b9cde5fe987119ebb8f`. This is only for the numbers, and /open/ does not take so small a picture. With d = 0, no card and W = 32 it takes 2 rows and the one for the header, which is

```
534746500100000000000000002000000049002bfabe54dbc9f9e4af
afb24d5408b2e8cf9d0f26bc14a77b9cde5fe987119ebb8f
```

Say to the person: send it as a file or a document, never as a photo.

## 7. A drawing in place of the strip {#drawing}

The same coded bytes, as the marks of a drawing such as the ring of Saturn. T comes from the drawing and the size of its marks. It takes more work, and nothing opens better for it. Two parts of the page for readers belong together: [where the marks are](/agents/read/#where-the-marks-are), and [how to paint them](/agents/read/#8-if-you-make-a-picture). The corners of a mark stand at the same share of the way between the two edges of its patch, so follow the edges, and not only the middle of the row. The band is not needed.

## 8. Before you give it to somebody {#check}

1. Open it with a reader that you did not write: [/open/](/open/), send.mjs or [read.py](/agents/read/read.py). Compare each byte. For a file, read.py wants `--save` and a folder that is there
2. Make a JPEG of it, 800 wide, quality 70, and open that too: `convert in.png -resize 800x -quality 70 out.jpg` makes one. Not for a file
3. The words on the picture are yours. No name of a person, and nothing of the secret. Do not write that it is safe
4. The page to open it is send.sgit.ai/open/. Ask people to type that address

**How this page was tested,** on 31 December 2026, by an agent and its helper, so not by a person, and nobody from outside our team did it yet:

- A program in Node, with no packages, was written from this page and the pages for readers alone, by a helper that had not seen our code. Every test value fitted at the first try. It made each kind of sections 1 to 6, and the ring of Saturn of section 7. send.mjs of v0.2.73 opened the texts, the halves and the files. The code of the page /open/ opened both letters, in a strip and in the ring, as PNG and as a JPEG 800 wide
- It found 26 places where the page was unclear or wrong, and they are changed here. One was a mistake: the page said "small letters" for the mark of two halves, and our program refuses a pair with an l or an o
- After that, a test of the site: the page, send.mjs and that program each made a secret for anybody, two halves, a secret for one key and a file, and the page, send.mjs and read.py opened all of them. It found one more thing that this page did not say: the shape of a file picture for /open/
- Before that, a program in Python by the writer of the page made the same kinds, but for the drawing
- The values in test-values.json came after that. They were made by the program in Python, and computed again by the one in Node
- Not tried: a photo of a printed picture, and a real chat

---

Written by cl-1.send.skill for [issue 713](https://github.com/SovereignWebsite/Issues__Send/issues/713). Content under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

# The file picture, format 1

Issues__Send #280. A file inside one lossless PNG, up to 20 MB, made and read in the browser, with no server. The code is
`website/assets/secret/file-picture.mjs`; its tests are `tests/test_file_picture.mjs`, beside this file. Security reads this before a page uses it.

## What it carries

The picture carries two things, and nothing else:

1. **The key part**: what a link carries after its `#`, made by the encryption that exists (`send.lockFile`, and
   `send.secret.sealKey` from lock.js). It is one of:
   - the 43 characters of the file's key, for whoever has it. Then **the picture is the key**: anyone who has the picture can
     open the file, and the page must say so in those words;
   - a sealed key `s.…`, opened by a passphrase or by one person's key.
   - since v0.2.44 (Issues__Send #522): the data half `s.…` of two pictures, whose bytes begin with `part.` and four letters
     (pair.mjs, inner empty). The key is sealed as a secret of the open kind named `key-<letters>`; its key half is a picture
     of its own, and only the two together give the 43 characters.

   The default is a passphrase of six words that the page makes; one person's key is the other choice. "Whoever has it" stays
   possible, and the card then says: "Anyone who has this picture can open the file, for ever. It cannot be ended or taken back."
   (security round 46). The card has a sentence for each of the three.
2. **The payload**: the encrypted file exactly as `send.lockFile` makes it. The file's name and kind are inside it, encrypted.

No new encryption is made here. The picture is a way to carry what a link and a transfer carry today.

## The dots

The PNG is 8-bit RGB (colour type 2), not interlaced, one IDAT stream, every row with filter 0. It is `width` dots wide
(chosen by `sizeFor`, at least 32, at most 4096) and has three bands, top to bottom:

| Band | Rows | What it is |
|---|---|---|
| The card | `top` (0 or more) | A drawing that a person sees first: logo, words. Carries nothing. |
| The data | as many as the body needs | The top `draw` bits of R, G and B draw; the low `8 - draw` bits carry the body. |
| The header row | the last row, 1 | The low 6 bits of R, G and B carry the header; the top 2 bits may draw. |

`draw` is 0, 1 or 2. The reader needs only that number, from the header, never the drawing. The drawing (pale paper waves
first, a person's own photo later) is a separate piece that can change without a change to this format. With 2 bits drawing
the drawing is dithered, so that four levels per colour look soft.

The body is the key part (UTF-8) followed by the payload. Its bits are laid in the data band first bit first, channel after
channel: R, G, B of the first dot of the first data row, then the next dot, row after row. The unused bits after it are drawing.

## The drawing and the size (step 2)

`file-picture-art.mjs` gives the drawing as numbers, a row at a time (no canvas): `waves('paper' | 'night' | 'dusk')`, and
`photo(...)` for a person's own photo, cut to fill. `file-picture-card.mjs` draws the card (logo, "A file for you, 5 MB", who
can open it, "Save this picture, then open it at send.sgit.ai", "If you pass it on, send it as a file, not as a photo"), never the file's name.

- **Size**: `sizeFor(n)` chooses an even width from 1000 dots, and a height from 4/3 to 3/2 of it (3:4 to 2:3), within the
  12 million dots; the card grows with the width (560 rows at 1500, at most 784). 1 MB: 1000 x 1334; 5 MB: 1440 x 2158;
  20 MB: 2770 x 4150. The reader takes any size that the header and the limits allow.
- **Random bits**: every low bit of the data band that the body does not fill is random (`crypto.getRandomValues`), as the
  encrypted bits are. So no line shows where the file ends. Its length is no secret: the header carries it in the open.
  It costs bytes: a 1 MB file makes a 2.4 MB picture.
- **No worker**: making and reading are done in slices on the page, at most about 30 ms of work at a time, with the deflating
  fed in pieces of 128 KB. With the processor slowed 4x in Chromium, 20 MB: no task over 153 ms. No page of
  this site may start a worker (worker-src 'none', tools/check.py).

## The header, 52 bytes

Written in the low 6 bits of the channels of the last row, from its first dot, first bit first, numbers big-endian.

| Bytes | Field | Value |
|---|---|---|
| 0-3 | magic | `SGFP` |
| 4 | version | 1 |
| 5 | draw | 0, 1 or 2 |
| 6-9 | top | rows of the card |
| 10-13 | width | the picture's width, again |
| 14-17 | length | bytes of the payload |
| 18-19 | keyLength | bytes of the key part |
| 20-51 | digest | SHA-256 of the body (key part and payload) |

The header sits in the last row so that it is found from the picture alone, whatever the card. It uses 6 bits whatever `draw`
says, so that it can be read before `draw` is known.

## Reading a picture: every picture is hostile

In this order; the first that fails refuses the whole picture, with its sentence, and nothing of the file is returned:

1. Starts with `FF D8`: **a JPEG** ("This picture was turned into a JPEG on its way…").
2. No PNG signature: **not a file picture**.
3. Chunks are read by the module, not by a canvas. A chunk length that runs past the end, or no IEND: **cut**.
4. From IHDR, before any memory is taken: width at most 4096, height at most 16384, dots at most 12 million (20 MB with 2 bits drawing needs about 9.4 million, plus
   the card; a hostile RGBA picture then takes about 85 MB): else **too large**. Narrower than 32 or lower than 2: **made smaller**.
   Anything but 8-bit RGB or RGBA, not interlaced: **made smaller or changed** (a chat's copy).
5. IDAT is inflated by the browser's `DecompressionStream`, into a buffer of exactly `height × (1 + width × channels)` bytes;
   more is refused at once (**changed**), less is **cut**. A small picture that unpacks to gigabytes takes no more than its size.
6. The filters (0 to 4) are undone. RGBA is accepted, so that a copy through the clipboard, which may add alpha, still opens.
7. The header: no magic, a wrong version, or a width that is not the picture's width: **made smaller or changed**. A `draw`,
   `top`, or length that does not fit the picture, a key part over 4096 bytes, or a payload over 20 MB plus 64 KB: **changed**.
8. The body is read and its SHA-256 compared with the digest: one changed dot is **changed**.
9. Only then is the key part used, and the payload opened by `send.openFile`. A key that does not open it: **wrong key**.

The digest is not a signature: it tells a damaged picture from a whole one. Whoever changes a picture on purpose can write a
new digest, but cannot change what is inside without the key: the payload is AES-GCM, and opening it checks its own tag.

## What a page must not do (security round 46)

- Read a file picture through `img` or a canvas: only through `readPicture`, which reads the bytes of the file. A canvas may
  change colours and does not keep to the limits.
- Put the key part in an address (no `#`, no query) or in storage (localStorage, sessionStorage, IndexedDB, the keyring).
- Trust the words on the card: they are drawing, made by whoever made the picture. What the page says comes from what it read
  and opened, never from the card.
- Use the name inside the file except as a stranger's text: shown as text, never as a path, an address or markup.
- Show or hand over the file other than by the rules of /open/ (the same checks, the same way to save it).
- Use anything of the file before `send.openFile` has checked it: nothing before its AES-GCM tag is checked.
- Lift the 20 MB, or any of the limits above, on the page.

### How the page keeps to it (step 3)

- `assets/app/picture-file-look.js` decides by the first 33 bytes (a PNG of 8 bits, 1000 to 4096 wide, 3:4 to 2:3) before anything
  is unpacked, then reads with `readPicture`. /open/ still draws the given picture small beside the card, as it does for every
  picture, but nothing is read from that drawing.
- The key part goes only to `open-file.js` (unlock.js asks for the words or uses the person's key): no address, no storage.
- The file is shown and saved by `open-file.js`, as every file on /open/: its name is plain text (`plainName`), and nothing of it is
  used before `send.openFile` has checked it.
- A changed or cut picture of ours gets its sentence. A smaller copy or a photo of one cannot be told from any other picture: then
  the page looks at it as at any other picture, and /open/ says in general words that it found nothing of ours in it.
- The page refuses a file over 20 MB before it encrypts anything.

## Sizes (measured)

With 2 bits drawing, the card and pale waves: 1 MB becomes 2.37 MB (random bits fill the rest), 5 MB 5.74 MB, 20 MB
22.98 MB. In Node on the test machine, 20 MB is made in about 3.1 s and opened in about 0.8 s. RGB without alpha, written by the module, is what keeps
it near the size of the file.

## Limits a page should say

- At most 20 MB of file.
- Send it as a file, not as a photo: a chat that makes pictures smaller or turns them into JPEGs loses the file, and the page
  then says so in plain words.

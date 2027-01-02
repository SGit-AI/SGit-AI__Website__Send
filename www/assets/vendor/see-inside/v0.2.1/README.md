# See what is inside a picture, v0.2.1

Two layers. `see-inside.mjs` looks, and has no page in it. `viewer.mjs` draws what it finds: the picture on one side, what is in it on the other. A site takes both, or the first alone.

## The viewer

Five files, side by side in one folder: `viewer.mjs`, `viewer.css`, `see-inside.mjs`, `markdown.mjs`, `words.mjs` (English and Portuguese). Copy them byte for byte, and hold them to their hashes in `files.json`. `index.html`, `page/` and `example.png` are only our own page around it.

```js
import { seeInside } from './viewer.mjs'
import { words } from './words.mjs'
const v = seeInside(document.getElementById('see'), { words: words.en, on: r => { /* the headline of the page */ } })
```

| Option | What it is |
|---|---|
| `words` | `words.en`, `words.pt`, or your own: `{ ...words.en, drop: '…' }` |
| `examples` | `[{ name, title, line, thumb, get }]`. `get` gives a promise of a Blob: the site fetches, never the viewer |
| `about` | `{ 'POLICY.md': 'What is open' }`: a line under the name of a file. Only for examples, because a picture of a stranger can use the same names |
| `line` | an element under both halves |
| `above` | `async (blob, seen) => element or null`: what only the site knows, above the list, such as "This is a picture of Send" |
| `photo`, `photoWords` | a button at the notes that can say where and when a photo was taken (`exif`, `xmp`, `iptc`), and its words. `photo(blob, name)` is called at the press. The name is the one of the file, so treat it as the word of a stranger |
| `on` | called with `null` when the viewer goes back to its start, and after each look with `{ from, name, size, kind, files: [{ name, size }], more, notes, after, cut, fault }`. `from` is `file`, `paste`, `example` or `page`. `fault` is `large`, `read` or `null`, which is not the same as nothing found |
| `keys` | `false`: do not listen for drop and paste on the whole page |

It gives `look(blob, { name, open })`, `example(i, open)`, `reset()` and `end()`. `open` is the number of the file to begin with, from 0. `look` answers with the same result as `on`.

**Its look:** seventeen custom properties, `--si-page` to `--si-on-mark`, in the first lines of `viewer.css`. Set the ones that you want on `.si`. The class `si-dark` is the dark look, and `si-auto` follows the device.

**Class names that stay,** also in later versions: `si-start`, `si-halves`, `si-stage`, `si-panel`, `si-reader`, `si-list`, `si-examples`, `si-button`. In the list, `data-i` is the number of the row. The rest can change.

**The policy of the page:** `script-src 'self'; style-src 'self'; img-src 'self' blob:; require-trusted-types-for 'script'; trusted-types 'none'`. No inline style and no inline script is needed. The viewer asks nothing of any address, so `connect-src` is only for the examples.

# see-inside.mjs

What a picture carries besides the drawing: the files of a ZIP, the notes in its data, and the bytes after its end. One file, with no page, no library, no address, no storage and no log. Apache 2.0. The first version is by cl-1.rm.evidence@dinis; this one is written anew after it.

Take the file into your own site, at this version, and hold it to its hash in `files.json`.

```js
import { look, openFile, LIMITS, BLIND, SeeFault } from './see-inside.mjs'
const seen = await look(file)                              // a File or a Blob
const one = await openFile(file, seen.zip.files[0])        // unpacked only now
```

## What `look` gives

| Field | What it is |
|---|---|
| `kind` | `png`, `jpeg`, `webp`, `gif`, `heic`, `zip`, `pdf`, `gzip`, `7z`, `rar`, `mp4`, `program`, `empty`, `text`, `unknown`: by the first bytes, not by the name |
| `size`, `sha256`, `width`, `height` | `width` and `height` are 0 when they are not known. Do not draw a picture before you looked at them |
| `looked` | `all` for PNG, JPEG and WebP. `zip` for the rest: **only a ZIP is looked for, so the page has to say that it cannot look further** |
| `end` | where the picture ends. `null` with `looked: 'all'`: the picture is cut or damaged |
| `after` | `null`, or `{ from, size, kind, text, cut, hidden, joiners }`: the bytes after the end. `empty` is only zeros. A `jpeg` behind a JPEG is usual: phones write a second picture there |
| `notes` | `{ kind, where, name, size, text, cut, hidden, joiners }`. `kind`: `text`, `exif`, `xmp`, `iptc`, `origin` (Content Credentials), `time`, or `part`, which is one that this module does not know. `text: null`: it is there and is not shown here |
| `moreNotes` | how many are not in the list |
| `zip` | `null`, or `{ place, from, size, files, more, folders, whole, state, others, emptyAtEnd }`. `place`: `after` the picture, `inside` it, or the `whole` file. `state: 'zip64'`: there is one, and it is not listed. `whole: false`: its list is not as it says. **`others` not 0: there is more than one ZIP in it**, this is the last with files in it, and another program may open another one. `emptyAtEnd`: an empty ZIP stands after it, and another program may show nothing |
| `zip.files` | `{ name, hidden, joiners, size, packed, stuck }`. `size` is what the ZIP says. `stuck`: `password`, `method` or empty |

`openFile` gives `{ bytes, size, cut, kind, text, hidden, joiners, honest }`. `honest: false`: its size or its check is not what the ZIP says. `text: null`: it is no text.

`onlyZip(file)` gives the ZIP by itself as a Blob: all the files at once. It throws `damaged` when the list is not whole, or when there is more than one ZIP.

## What a page has to do that does not take the viewer

1. Show every name and text with `textContent`. Run nothing, and make no link of it
2. When `hidden` is not 0, say so: there were signs that one does not see, or that turn a text round. Each one is the mark U+FFFD now. Show the number: a U+FFFD can also have been there before
3. When `joiners` is more than 3, say so. They are signs that emoji and some languages need, one or two at a time, and a long row of them can carry a message. They stay in the text
4. When `zip.others` is not 0, or `honest` is false, say that too, in plain words
5. Show the text of a note only when somebody asks for it: 200 of them can be 13 MB
6. Say what it cannot find (`BLIND`): a message in the colours, a virus, and anything in the packed picture itself. And that a picture that was pasted or posted has usually lost what was behind it
7. Have a policy: `default-src 'none'`, `connect-src 'none'`, `require-trusted-types-for 'script'`
8. Give words to the faults. `look`: `large` (over 50 MB), `read`. `openFile`: `password`, `method`, `damaged`, `names` (the file has another name than in the list), `browser`

It does not read where a photo was taken: `exif` says only that such data is there. It does not know the pictures of SGit Send either: they look like any other PNG here.

## Limits

50 MB for a file, 2,000 files and 200 notes in the lists, 64 KB of each text, 2 MB of one unpacked file (`openFile(file, one, { most })` changes that), 200 letters of a name. They hold whatever the file says about itself.

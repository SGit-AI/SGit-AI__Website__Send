# Reality, what exists

> The code-verified list of what this site implements, generated from website/data/features.json on every build. If it is not listed here, it does not exist.

*Source: <https://send.sgit.ai/about/reality/> · send.sgit.ai v0.2.33 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Reality: what exists

What you can do with Send, and what you cannot, in three short lists. Under them is every single thing, with its evidence. **If it is not listed on this page, it does not exist.**

## Works today

It has been here for a while, and it has tests.

- [Send a file under 4 MB through our server, with an access key. You say when it ends](/send/)
- [Open a file that somebody sent you, with no account](/open/)
- [Keep files in a vault, and give others a key that can only read](/vaults/)
- [Stop a file that you sent through our server](/keys/)
- [Make a password, also with the internet off](/tools/password/)
- [Use Send with a server of your own](/settings/)
- [Take the code: it is open, for everybody](/use/embed/)

## On trial

It works and it has tests, and it is new. Please try it with something made up first.

- [Send a file of up to 20 MB inside a picture, with no account](/send/)
- [Send a folder or several files, as one zip](/send/)
- [Send a password inside a picture, with six words or for one person](/send/)
- See who sent it, from somebody with whom you swapped keys
- [Send a file of up to 100 MB through your own Google Drive](/send/)
- [Let an AI agent send or open a password as a picture](/use/agents/picture/)
- [Send a file from a script, with curl, Python or JavaScript](/use/rest-api/)
- [See a picture, a movie, a sound, a text, a table or a zip that you got, on the page](/open/)
- [A letter: a message, your key and your signature in one picture](/open/)
- [Swap keys with somebody in three messages](/send/)
- [Try all of it on a test agent](/test-agents/)
- [We count visits, and not who you are. You can switch it off](/about/privacy/)

## Not there

Please do not plan with these. For some there is an idea, and for others not even that.

- A passphrase for a vault
- Send one thing to several people at once
- Files over 4 MB through our server
- Another language than English
- A drop box where your clients leave files for you
- See a PDF on the page
- Your keys on another device, by themselves
- Get an access key by yourself. Today we make each one by hand

## Everything, with its evidence

Generated from `website/data/features.json` on every build. We checked this list ourselves, against the code, on 2026-10-20, v0.1.0, by reading website/ and running tests/test_app.mjs against the pinned release and the in-memory server; and from then on each new row with its version. On 2026-12-25, v0.1.54, we read the whole list again and brought 30 rows up to what the code and its tests say. The gate now stops a version with a new feature that has no row here. Status words: *shipped* (code, tests, served), *trial* (it works and has tests, and it is new), *coming* (the code and its tests are here, and it is switched off until something outside the code is ready), *proposed* (described in a brief, no code), *absent* (asked about, not built, not planned yet).

### Sending

| Feature | Status | Since | Evidence |
|---|---|---|---|
| Send one file as a transfer: envelope, encrypt here, upload; handed over as a picture, as a link and a picture, or as the link from before with the key and a QR code | shipped | v0.1.0 | `assets/app/send.js`, `tests/test_app.mjs` |
| Paste a picture that you copied in a chat, where you open one: on the home page and on `/open/`. The page reads what you copied only when you press the button, and only then | trial | v0.1.59 | `assets/app/clip.js`, `tests/test_paste.mjs` in Chromium at the size of a phone; no real phone was tried |
| The box that sends is on the home page: drop, paste or choose a file, several files or a folder, or type a password, and send it there. A picture that somebody sent you opens in the same box | trial | v0.1.45 | `website/parts/send.html`, `assets/app/send.js`, `assets/app/home.js`, `tests/test_home.mjs` |
| A photo goes without its hidden data by default (Issues__Send #450, security round 71): a keep-list for JPEG, PNG (also APNG) and WebP (also animated) keeps only what it needs to be shown, so the place, the time, the phone, its numbers, the small preview and the second picture for bright screens go, before it is encrypted, in every way that a file goes and for each photo that the page zips. The picture, its orientation (as a new minimal Exif) and its colour profile stay byte for byte. One line says what came off, before the press; "Send it as it is" sends the original, and "photo.jpg" is offered for a name with a date. An odd file, HEIC, AVIF, TIFF, GIF, RAW, movies and a zip that was given are not changed, and the line says so | trial | v0.1.60 | `assets/secret/photo-data.mjs`, `assets/app/send-look.js`, `assets/app/several.js`, `tests/test_photo.mjs` |
| An SVG that somebody sent is shown as a drawing on /open/ (Issues__Send #467, step 7, security rounds 107 and 108): read by our own small XML reader (no DOMParser), refused before drawing with a parse error, DOCTYPE or ENTITY, a processing instruction, over 1 MB, 10,000 elements, 64 levels or 256 attributes on an element, an element not on the allow-list (svg, g, defs, title, desc, path, rect, circle, ellipse, line, polyline, polygon, text, tspan, linearGradient, radialGradient, stop, clipPath, symbol, use, style), on... attributes, a filter, CSS with a backslash, an @ rule or image-set, any address that is not #id, a reference to itself, a use that holds a use, or uses that draw over 10,000 elements; the checked tree written out again and drawn once by one img that is never on the page, its blob: address let go at once, only a canvas shown, at most 2048 on the longer side and 1:50, and smaller when it has many shapes; a line that the sender made it and links do not work; in the gallery only on a press. Refused: it stays text | trial | v0.2.1 | `assets/app/svg.js`, `assets/app/viewers.js`, `tests/test_viewers.mjs` (part svg) |
| A HEIC that somebody sent is shown on /open/ where the browser's own decoder draws it (Issues__Send #467, step 5): known by its first bytes, the photo in an img from blob: (or a PNG of what the decoder drew), within the limit of dots of every picture, with photo-said under it; where it cannot, one honest sentence and Save; a gallery card gets its small picture only where the browser draws one. Not tried in Safari: tested with a decoder put in its place. Late viewers are one table, viewers.js, that costs the first load of /open/ nothing | trial | v0.1.81 | `assets/app/heic-show.js`, `assets/app/viewers.js`, `assets/app/file-look.js`, `tests/test_photo.mjs` (part heic) |
| The list of a zip or a folder as a tree of folders on /open/ (Issues__Send #467, step 3): a folder inside the one that holds it, the number of files below it, folded when there are many but the first; below six levels the rest of a path stands as one folder; links from one Markdown file to another in the zip open it | trial | v0.1.78 | `assets/app/zip-look.js`, `assets/app/zip-look.css`, `tests/test_viewers.mjs` (part zip) |
| A CSV or TSV file that somebody sent opens as a table on /open/, alone or in a zip (Issues__Send #467, step 4): walked once, quotes, "" and line breaks inside quotes, the separator (comma, semicolon or tab) found from the first lines, the first row as the head, numbers to the right, 500 rows and 50 columns with a line when there is more, every cell text made with textContent (= + - @ never worked out), 1 MB at most, "See it as text" beside it; loaded only for such a file | trial | v0.1.77 | `assets/app/csv.js`, `assets/app/file-look.js`, `tests/test_viewers.mjs` (part table) |
| Every file of a zip or a folder as a card on /open/ (Issues__Send #467, step 2): a small picture for a picture (one at a time), the first words of a text or Markdown file (valid UTF-8 only), a sign with the ending for the rest, the name and the size; cards filled only as they come into view, within limits, never for a file that is a trap; a switch between list and gallery kept only while the page is open; a press opens the file with the arrows and the Back of a phone; a README.md at the top offered as "Read this first", never opened by itself; marks that turn text round stripped from what is shown; loaded only when asked for | trial | v0.1.76 | `assets/app/gallery.js`, `assets/app/zip-look.js`, `tests/test_viewers.mjs` (part gallery) |
| A Markdown file that somebody sent opens as a page on /open/, alone or in a zip (Issues__Send #467, step 1): read into a tree, every element made with createElement and textContent, never innerHTML; h2 to h4, lists, tables (500 rows), code, quotes, rules, links (https: and mailto: only, the ASCII host after the words, the real address when the words look like another), pictures only from the same zip by the exact path and their first bytes, never SVG, never from the web; our own ids; 1 MB, depth, element and cell limits; loaded only for such a file | trial | v0.1.75 | `assets/app/markdown.js`, `assets/app/file-look.js`, `assets/app/zip-look.js`, `tests/test_viewers.mjs` (part markdown) |
| A HEIC photo goes as a JPEG where the browser itself can show it (Issues__Send #461): drawn again on a canvas at the size the photo says (ispe, clap, irot), checked (the size, not empty, a JPEG that opens at that size, no Exif), with "Send it as it is" for the HEIC byte for byte; anything else takes the way of v0.1.69. No decoder library. Switched off until tried on a real iPhone; /tools/heic-test/ (noindex, not listed) measures it there, also above the canvas limit, upside down and mirrored, and copies the results without the name or the place | coming | v0.1.73 | `assets/secret/heic-jpeg.mjs`, `assets/tools/heic-test.mjs`, `assets/app/send-look.js`, `assets/app/several.js`, `assets/tools/photo-data.mjs`, `tests/test_photo.mjs` (part heic) |
| HEIC photos (Issues__Send #450, security rounds 80 to 82): assets/secret/photo-heic.mjs writes over the Exif and XMP of a HEIC in place, at the same length, zeroes what no item points to, keeps the coded picture untouched, proves the result by reading it again and comparing every other byte, and leaves anything odd as it is with why; the XMP of an auxiliary picture stays only by a keep-list, empty until real files show the names. Send, a zip, the photo tool and "Save it without this" on Open use it for a HEIC, loading it only then | trial | v0.1.69 | `assets/secret/photo-heic.mjs`, `tests/photos/heif.py`, `tests/test_photo.mjs` (part heic) |
| Who opens a photo that says where it was taken (Issues__Send #450) sees one quiet line under it, on /open/, in the box of the home page and for a photo in a zip: what is in it behind the line, and "Save it without this" beside "Save the file", cleaned in the browser by the same code that Send uses. Loaded only when such a photo is opened, so no page is heavier; a photo that holds nothing gets no word | trial | v0.1.65 | `assets/app/photo-said.js`, `assets/app/open-file.js`, `assets/app/zip-look.js`, `tests/test_photo.mjs` |
| The picture that holds a file has a design: the folded swift over paper waves is what one gets, and beside the finished picture one can choose another, at night, at dusk, the waves alone, or an own photo (Issues__Send #463). The file and what opens it stay the same | trial | v0.1.70 | `assets/secret/file-picture-art.mjs`, `assets/app/picture-file.js`, `tests/test_file_picture_page.mjs` |
| A file of up to 20 MB inside a picture, with no account and no server: with six words, for whoever has the picture, or for one person. The picture has to travel as a file: a chat that makes a photo of it loses the file, and then the page says so | trial | v0.1.48 | `assets/app/picture-file.js`, `assets/secret/file-picture.mjs`, `tests/test_file_picture.mjs`, `tests/test_file_picture_page.mjs`; tried on the live site from one browser to another; no real chat was tried |
| Several files, or a folder with its folders, as one zip that the browser makes. It then goes like any other file, within the limit of the way | trial | v0.1.45 | `assets/app/several.js`, `assets/app/zip.js`, `tests/test_google.mjs`, `tests/test_viewers.mjs` |
| How a file is handed over is chosen after it is sent, and nothing is sent again: one picture with the address and the key, or a link with only the address and a picture with the key, each of which alone opens nothing. For whoever has it, with a passphrase, or for one person | trial | v0.1.46 | `assets/app/hand-over.js`, `assets/secret/file-card.mjs`, `assets/app/file-key.js`, `tests/test_file.mjs` against a pretend Google and the server in memory, in Chromium only; no real chat was tried, read by our own security agent before it went live (rounds 43 and 44 of its report, and the link with a picture in rounds 51, 52 and 62) |
| What you send, to look at before it goes, while it goes and after: a photo, the first image of a movie, the first lines of a text, the first pictures of a folder, or a sign. With a bar and Cancel, which leaves nothing behind | trial | v0.1.46 | `assets/app/send-look.js`, `assets/app/send.js` watch, `assets/app/google.js` undo, `tests/test_file.mjs` |
| One small file, for a short time, for somebody who has no access key: with one key that the site itself holds, for sending only. A person's own key always comes first, and a vault never gets the free one. When its uses are gone, the page says so | coming | v0.1.28 | `website/data/free.json`, `assets/app/api.js` freeKey, `tests/test_free.mjs` with a made-up key against the server in memory; it is off until there is a key; not tried on the real server |
| Old links in words open; the key of a file as text, for a link without it | shipped | v0.1.0 | `assets/app/send.js` |
| A file for whoever has the picture and knows a passphrase: the address and the key of the file are encrypted with it | trial | v0.1.11 | `assets/app/lock.js`, `tests/test_lock.mjs` |
| A file for one person: its key is encrypted to their public key, from this site or from sgit, and only their browser opens it | trial | v0.1.11 | `assets/app/lock.js`, `assets/app/who.js`, `tests/test_lock.mjs` |
| A secret on `/send/`, up to 1,500 bytes, as a picture: for whoever has it, with a passphrase, or for one person; no access key. We get nothing and keep nothing; the chat that carries the picture keeps it, encrypted. It is never in a link: no page here makes a link with a secret in it. The drawing on it is the encrypted secret itself, with no block of code below: the ring of Saturn at the start, and the sender can take one of five others. We measured all six down to 640 pixels on the longest side, at JPEG quality 70 | trial | v0.1.22 | `assets/app/send.js` makeSecret, `assets/secret/message-card.mjs`, `assets/secret/drawn/`, `tests/test_drawn.mjs`, `tests/test_lock.mjs`, `tests/test_pictures.mjs`, `tests/test_agents.mjs`, in Chromium only; no real chat was tried |
| An access key as a picture, for a person or a group: made on `/keys/access-card/`, always encrypted, with a passphrase or for one person, with an end date for the picture. The drawing, a large key on a ticket, is the encrypted data. `/send/`, `/open/`, `/secret/` and `/settings/` take it. They ask before the browser keeps the key, ask the server if it works, and take a key only for the server that this browser uses already. Another key that is there is named first, by its last letters. The end of the picture does not end the key | trial | v0.1.31 | `assets/app/access-card.js`, `assets/app/access-take.js`, `assets/secret/access-card.mjs`, `assets/secret/drawn/access.mjs`, `tests/test_access.mjs`, `tests/test_drawn.mjs`, in Chromium only and against the server in memory; no real chat was tried |
| The same encrypted secret as a block of text, for somebody who cannot see a picture and for an agent: on `/send/` and `/secret/`, with no address in front of it. `/open/` and `/secret/` take it when it is pasted. `/open/` opens what is for one person, and passes the rest to `/secret/` inside the browser | trial | v0.1.22 | `assets/app/send.js`, `assets/secret/secret.mjs`, `assets/secret/pass-on.mjs`, `tests/test_pictures.mjs` |
| A link with a secret in it that was made before v0.1.22 still opens, until its end date | trial | v0.1.11 | `assets/app/open.js`, `assets/secret/secret.mjs`, `tests/test_pictures.mjs` |
| An end date for a secret, which our page checks with the clock of the device and nothing else: a help, not a guarantee | trial | v0.1.11 | `send/send-secret.js` of the pinned release, `tests/test_lock.mjs` |
| A passphrase or one person for a vault | absent |  | the page says so; several files as one zip can have both |
| Several people as the recipients of one thing | absent |  | send it once for each |
| Who sent it: a secret or a file for somebody with whom you swapped keys is signed by you, and opens as from you. The page says if the two of you compared the number, and it never takes a name from the message itself. When this browser cannot tell which of your keys to sign with, it says so, and it goes unsigned. A link with everything in it is not signed | trial | v0.1.50 | `assets/app/signed.js`, `assets/secret/key-card.mjs`, `tests/test_swap.mjs`, `tests/test_key_card.mjs`; a link and a picture since v0.1.52; read by our own security agent |
| The browser asks before you leave a page that has something nobody can make again: the six words that we made, a sending on its way, or a picture that you did not hand over | trial | v0.1.47 | `assets/app/ui.js` askFirst, `assets/app/who.js`, `assets/app/hand-over.js`, `tests/test_file.mjs` |
| Expiry (1, 7, 30 days, never) and download caps (unlimited, 1, 5); every transfer revocable from Keys | shipped | v0.1.0 | `assets/app/send.js`, `assets/app/keys.js` |
| Several files, each under 4 MB, into a vault | shipped | v0.1.0 | `assets/app/send.js` sendVault |
| Send one file of up to 100 MB through your own Google Drive: encrypted here, saved there, for whoever has the link, with a passphrase or for one person, and Take it back. We never have the file | trial | v0.1.11 | `assets/app/google.js`, `assets/app/send-google.js`, `tests/test_google.mjs` against a pretend Google. The site is registered with Google since 2026-12-23 (Issues__Send #72, with a threat model). On for everybody since v0.1.44; read by our own security agent |
| Files over 4 MB through our server (presigned multipart) | proposed |  | a larger file goes in a picture (20 MB) or through your own Google Drive (100 MB). On our server the page refuses at once, for a link and for a vault: tried on the real server on 2026-12-23, where a file of 4.3 MB went into a vault and one of 4.6 MB did not. The server route for larger files exists (Issues__Send #18, #277) |
| Folder transfers in the format of send.sgraph.ai | proposed |  | not in the pinned release; a folder goes as one zip |
| Locales other than en-GB | absent |  | one language; send.sgraph.ai has seventeen |
| Inside the browser of another app, LinkedIn for one, a line at the top says so and how to get out. A picture that was saved is shown again, to hold a finger on, and Google is not offered, because it refuses its sign-in there | trial | v0.1.53 | `assets/app/inside.js`, `assets/nav.js`, `tests/test_inside.mjs` in Chromium with the name of such an app; no real phone was tried (Issues__Send #430) |
| A drop folder with a brand: clients drop files and only the company opens them, with no account for the client | proposed |  | Issues__Send #119 |
| The steps for an agent to send or open a made-up password as a picture, with a script and a browser, and without leaving it in its own log | trial | v0.1.15 | `/use/agents/picture/`; `tests/test_secret.mjs` follows them, and fails when a name on that page changes |
| A function in the API that makes and opens such a picture without a page | proposed |  | Issues__Send #267; today a script drives `/secret/` |
| A page for each of four jobs, with the product on it: send a password as a picture, send a secret that only one person can open, ask somebody for a secret with a link that opens the right form, and pass a secret between two agents. No access key, and none of the four can make a request | trial | v0.1.22 | `/use-cases/`, `website/parts/`, `tools/use-cases/`, `tests/test_cases.mjs` |
| The steps for two agents to share a made-up secret with a key of the receiver, with a script and a browser profile that stays, and without leaving it in a log | trial | v0.1.22 | `/use-cases/between-agents/`; `tests/test_cases.mjs` follows them, in Chromium only, and fails when a name on those pages changes |
| Sending from a script, since v0.2.4: /use/rest-api/ has a program in Python, one in JavaScript and the calls for curl; each encrypts first, and makes a picture (a QR code with no web address) that opens on /open/; openapi.json is the interface as a file, written by hand, for the eight addresses of Send | trial | v0.2.4 | `pages/use/rest-api/`, `static/use/rest-api/`, `tests/test_rest.mjs` (Issues__Send #289) |

### Opening

| Feature | Status | Since | Evidence |
|---|---|---|---|
| A card of any shape, with letters or a logo as the drawing: a band in the picture says which cells of a grid of 64 x 48 hold the data. Opening only; it is made on a trial page | trial | v0.2.19 | `assets/secret/drawn/marks.mjs`, `tests/test_letters.mjs` (Issues__Send #555) |
| Open a transfer link with its key, link-only with the key pasted, or a friendly token; decrypt here; save with the name from the envelope. One that ended, was used up or was stopped says so at once | shipped | v0.1.0 | `assets/app/open.js`, `tests/test_app.mjs`, `tests/test_open.mjs`, `tests/test_problems.mjs` |
| Open a file with an encrypted key: the passphrase is asked for, or your key is used, before anything is downloaded; a secret for one person opens hidden, and nothing of it is kept | trial | v0.1.11 | `assets/app/unlock.js`, `assets/app/open.js`, `tests/test_lock.mjs` |
| Both sides beside each other, for a demo: something that is encrypted for a test agent opens with one press, on `/send/`, the use cases and `/open/`, for a secret and for a file. On one side is what the agent has, and on the other what everybody else has. Only for the three test agents, whose private keys are public on purpose | trial | v0.1.33 | `assets/app/as-agent.js`, `tests/test_demo.mjs`; issue 331 |
| Open such a picture on `/open/`: chosen, dropped or pasted. The other pages lead there | trial | v0.1.12 | `assets/app/open.js`, `tests/test_agents.mjs` |
| Open a read key: list every file of a vault, decrypt and save each; keep the key | shipped | v0.1.0 | `assets/app/open.js` |
| A vault key in a link opens, with a warning that it is write access | shipped | v0.1.0 | `assets/app/open.js` |
| Links made on send.sgraph.ai open here, proved against the hosted site | proposed |  | the formats are the same, held by the API's tests; no live run recorded |
| Open a link to a file in the sender's own Google Drive, with no Google account | trial | v0.1.11 | `assets/app/open-google.js`, `tests/test_google.mjs`; on since v0.1.19 |
| See what you got, on the page: a picture, a movie, a sound, a text, Markdown as a page, CSV as a table, and a zip or a folder as a tree and as a gallery. The first bytes decide what it is, and not its name. A PDF, and everything else, has its name, its size and Save | trial | v0.1.45 | `assets/app/file-look.js`, `assets/app/player.js`, `assets/app/zip-look.js`, `assets/app/gallery.js`, `tests/test_viewers.mjs`, `tests/test_open.mjs` |
| A PDF, shown here | absent |  | a PDF has its name, its size and Save |

### A secret as a picture

| Feature | Status | Since | Evidence |
|---|---|---|---|
| A secret in two pictures, the encrypted data and its key, for two different ways. Neither opens anything alone, both have the same mark, and Open asks for the one that is missing | trial | v0.2.20 | `assets/secret/pair.mjs`, `tests/test_pair.mjs`, `tests/test_secret.mjs` (Issues__Send #522) |
| Send one secret, up to 240 bytes, as a picture where the drawing is the encrypted secret, or as a plain colour code or a QR code; a passphrase of six random words, on at the start; an end date that our page respects | trial | v0.1.6 | `/secret/`, `assets/secret/`, `tests/test_secret.mjs` |
| Open such a picture: dropped, pasted or chosen; nothing is sent and nothing is stored by the page | trial | v0.1.6 | `assets/secret/secret.mjs`, `tests/test_secret.mjs` |
| With `/secret/` open and the internet off, it still makes, saves and opens a picture | trial | v0.1.13 | `tests/test_secret.mjs`, in Chromium only; no other page promises this |
| `/secret/share/` is the form to share a secret, and `/secret/` is the place to open a picture. Two doors at the top go from one to the other, also with no internet. The old address `/secret/#share` goes on to it | trial | v0.1.33 | `assets/secret/secret.mjs`, `tests/test_secret.mjs`; `tools/hashes.py` in the gate, which knows every # that the site uses; issue 299 |
| On the two pages for a secret, the Back button of the browser goes one step back, with what was there. It is only in the memory of the tab, for ten minutes, and a secret that you received is gone when you leave | trial | v0.1.39 | `assets/secret/secret.mjs`, `tests/test_secret.mjs` |
| The home page and `/send/` look at a picture in the browser first, and ask only when it is one of ours. One with a secret goes on by itself to `/secret/`, as a note inside the browser that is read once | trial | v0.1.6 | `assets/app/picture.js`, `assets/secret/pass-on.mjs`, `tests/test_secret.mjs`, `tests/test_home.mjs`; by itself since v0.1.45 |
| Seven drawings to choose from, each in three sets of colours: Saturn, Monarch, Alpine, Liftoff, Blossom, Double helix and Balloon. Each of them carries the encrypted secret itself (issue 336) | trial | v0.1.7 | `assets/secret/drawn/`, `tests/test_drawn.mjs`, `tests/test_secret.mjs` |
| A QR code beside the drawing, if the sender chooses it: only the address of the page that opens it, `/open/` or `/secret/` | trial | v0.1.36 | `assets/secret/drawn/address.mjs`, `tests/test_drawn.mjs` |
| More templates | proposed |  | Issues__Send 167, 171 |

### Vaults

| Feature | Status | Since | Evidence |
|---|---|---|---|
| Create a vault; the vault key and the read key go into the keyring | shipped | v0.1.0 | `assets/app/vaults.js` |
| Open a vault from the keyring, list files, add files as one commit, publish with compare-and-swap, see the history | shipped | v0.1.0 | `assets/app/vaults.js`, `tests/test_app.mjs` |
| Share read-only: the read-key link and its QR code; the sgit clone line | shipped | v0.1.0 | `assets/app/vaults.js` |
| Folders, rename, delete, move inside a vault from this site | proposed |  | the library has them; the page writes to the root only |
| Browsing a vault with pages, markdown and galleries | absent |  | that is vault.sgraph.ai's job, and this site links to sgit instead |

### Keys

| Feature | Status | Since | Evidence |
|---|---|---|---|
| Your own key, made in this browser: a picture with a public key to give away, the same key as text, the fingerprint, a backup that is encrypted with eight words, bring it back, delete it. Outside an identity the private half is kept in a form that no page can copy out; in an identity it can be copied out, so that the identity can move | trial | v0.1.11 | `assets/app/mykey.js`, `assets/app/keystore.js`, `tests/test_lock.mjs`; you give the picture of it, and no link, since v0.1.41 |
| A letter: one picture with a message, your public key and your signature, for one person whose card you have. It opens only with their key, on Open or in the box of the home page, and shows nothing unless all of it checks: then the text, what it proves (written for your key, signed with the key inside it, an answer to your last letter when the number came back), and the writer in your contacts, not compared yet. Write back under it, or from your contacts. Every letter has the same size; the names and the stamp of your key stand on the picture only when you switch them on | trial | v0.2.27 | `assets/secret/letter.mjs`, `assets/app/letter-read.js`, `assets/app/letter-write.js`, `tests/test_letter.mjs` (the 19 checks of the format), `tests/test_letter_page.mjs`; the format by cl-1.send.crm, read by cl-1.security.semgrep; no two real people have tried it on this site yet |
| A backup saved while swapping keys brings back the card too, the same card for everybody, so letters written before a cleared browser open again; the signing key comes back not extractable, and a card that the contacts do not know is not kept | trial | v0.2.32 | `assets/app/unlock.js` restoreForm and signingFrom, `tests/test_backup_restore.mjs`; read by cl-1.security.semgrep |
| Letters for agents, by code alone: the program `letters.mjs` makes a key, writes, opens and deletes letters, and shows the number to compare before an agent says that it compared it. No browser, no packages, no network; it runs on the code of this site | trial | v0.2.28 | `static/test-agents/letters.mjs`, `static/test-agents/paper.mjs`, `tests/test_letters_program.mjs`; its letters open on the page and the page's open in it (`tests/test_letter_page.mjs`); tried by cl-1.send.crm with two real letters |
| Swap keys with somebody in three messages: your key as a picture, their answer, and then what you send is encrypted for them. It asks what people should call you first, with a made-up name to take, and a card that you are given is a contact at once, not compared yet. Both see one number to compare, the same on every page. The key works at once, and a backup can be saved only until the tab is closed: the page says so | trial | v0.1.50 | `assets/app/swap.js`, `assets/secret/key-card.mjs`, `tests/test_swap.mjs`, two browsers side by side; one number on every page since v0.1.51; the name first, a contact at once and the card on `/keys/` since v0.2.25; no two real people have tried it yet |
| The picture of a file that you sent, made again on `/keys/`: for whoever has the picture. For six words or one person it cannot be made again, and the page says why | trial | v0.1.52 | `assets/app/keys-picture.js`, `assets/app/keys.js` |
| What you sent, at /sent/: the files that this browser sent, with the day, the place and if each one still works. Share the picture again, forget the file here, or stop it for everybody. No key is shown, and the list goes nowhere | trial | v0.1.64 | `assets/app/sent.js`, `/sent/`, `tests/test_sent.mjs` (Issues__Send #448) |
| "Drive connected", after a sign-in with Google: which account the files go to, before one sends, a way to the files in Drive, another account, and Disconnect. It loads after the sign-in, and the account is kept nowhere | trial | v0.1.68 | `assets/app/drive-menu.js`, `assets/app/send-google.js`, `tests/test_google.mjs` (Issues__Send #448) |
| Contacts: the public keys of the people you send to, in this browser only, each with a name, its fingerprint, where it came from, the date and whether you compared it. Add one from a link, a pasted key or a picture; rename, remove, export and import as one file, after which they count as not compared. A private key is refused, and a changed key is a warning. A name that looks like one that is there is a warning too, with both keys; that uses a small table of Latin, Cyrillic and Greek letters, and not the full list of Unicode | trial | v0.1.12 | `assets/app/people.js`, `assets/app/contacts.js`, `assets/app/keystore.js`, `tests/test_contacts.mjs`, which also looks for a name or a key in every request |
| Agents that you can add to your contacts with one press, on `/contacts/`. The three test agents come first, for demos. Then five agents of our team, each with the public key that it published on GitHub: nobody opens by itself what is encrypted for them. People and agents of other teams can ask to be there, and nobody of another team is there yet. We check where a key is published, and not who the person is. All count as not compared, and nobody is added by itself. Whether a key has ended is checked before a release, so one can be old | trial | v0.1.20 | `website/data/people.json`, `tools/people.py`, whose check is part of the gate, `assets/app/contacts.js`, `tests/test_contacts.mjs` |
| Add a team from a file of contacts that somebody else saved: you see each name with its fingerprint, nobody is ticked, and you choose who to add. All count as not compared. A name that looks like one that you have is stopped, with both keys. At most 100 in a file, and a file with a private key in it is refused | trial | v0.1.27 | `assets/app/people.js`, `assets/app/contacts.js`, `tests/test_contacts.mjs` |
| The same keys and the same list on another device by themselves, kept in your own Google Drive | proposed |  | issue 74. Today the keyring is exported and imported as a file |
| A way to use Send that keeps nothing in the browser at all: refresh, and it is gone | proposed |  | issue 67; a file or a secret in a picture is not kept by the page already, but other parts of the site keep keys and lists |
| A way to use Send that keeps your keys and your list in this browser, and needs no server: you pass on the encrypted file yourself | proposed |  | issues 69 and 70; a file in a picture needs no server already, and nothing puts it on a list |
| Contacts in your own Google Drive, or on more than one device by themselves | proposed |  | Issues__Send #242; today, one file that you carry yourself |
| A picture of your own public key, to give to people or to an AI. There is none of your private key | trial | v0.1.12 | `assets/app/paper.js`, `assets/secret/papers.mjs`, `tests/test_agents.mjs` |
| Opening here with a private key that sgit made | absent |  | its public key works as the recipient; the page takes only the backups that it made |
| The keyring: vault keys, read keys, transfers sent, access keys; reveal, copy, forget, export, import | shipped | v0.1.0 | `assets/app/keys.js` |
| This device: one button on `/keys/` that removes everything of Send from this browser, whatever its name, after it said what will be gone and offered a copy. It looks again, says when something is left, and says what it cannot remove | trial | v0.1.33 | `assets/app/device.js`, `tests/test_device.mjs`; issue 71. Not tried in Safari and Firefox |
| Badges: six small marks for what you did on `/send/`, `/open/`, `/keys/` and `/contacts/`, on a shelf under Keys, with a quiet line when you earn one. In this browser only: the name of the badge, the day, and a count to five. A switch turns them off, and a button removes them. A page that says it keeps nothing gives none, so opening a secret earns none | trial | v0.1.24 | `assets/app/badges.js`, `assets/app/badge-keep.js`, `assets/app/badge-shelf.js`, `tests/test_badges.mjs`, which reads the whole storage |
| A badge for sending to a test agent and opening its answer | absent |  | a message does not say who made it, and the page that opens a secret keeps nothing, so no page can honestly know it |
| Revoke a transfer sent from this device; it is marked as stopped in the list | shipped | v0.1.0 | `assets/app/keys.js`, the delete secret kept with the entry |
| Keys encrypted at rest, opened with a passkey | proposed |  | secrets.sgit.ai's design; the page says the keyring is plaintext |
| Sending a vault key to a registry over an append lane | proposed |  | sgit.ai/docs/send-a-vault-key; not built here |

### Tools

| Feature | Status | Since | Evidence |
|---|---|---|---|
| Make a password: 4 to 100 characters, which kinds, without letters that look alike; at least one of each kind, every password that fits equally likely, the strength as an exact count | shipped | v0.1.21 | `/tools/password/`, `assets/tools/chance.mjs`, `tests/test_tools.mjs` |
| Make a passphrase: 3 to 20 words from the list of 320, the strength from the real length of the list | shipped | v0.1.21 | `/tools/passphrase/`, `tests/test_tools.mjs` |
| Make a key pair: RSA 4096 for encryption or ECDSA P-256 for signing, as PEM; the private key only after a press; for encryption also an encrypted backup, which `/keys/` takes in. A private key as plain PEM does not go into `/keys/` | trial | v0.1.21 | `/tools/key-pair/`, `tests/test_tools.mjs` |
| Read a key: kind, size and fingerprint from PEM, DER, OpenSSH, JWK, the bundle of sgit, a link or a picture of Send; whether two keys are the same; a private key is recognised and does not stay in the box | trial | v0.1.21 | `/tools/read-a-key/`, `assets/tools/read.mjs`, `tests/test_tools.mjs` |
| What a tool made goes on with one press (Issues__Send #415): a password or a passphrase as the live picture, opened by six words; a key pair to `/keys/`, as its encrypted backup, and a key that was read to `/send/` with its owner chosen, both as the note of the tab and never in an address | trial | v0.1.56 | `assets/tools/hand-on.mjs`, `tests/test_tools.mjs` |
| From Make a password and Make a passphrase on to the box that sends, as a small text file: through the own Google Drive, or through our server with an access key. Six words or the person come along, and nothing is sent before the press | trial | v0.1.74 | `assets/tools/hand-on.mjs`, `assets/app/photo-in.js`, `tests/test_tools.mjs`, `tests/test_google.mjs` (Issues__Send #415) |
| "Send or save it", under a password or a passphrase: a picture, a file, the own Google Drive, and our server with an access key stand side by side, one at a time, with "Change" | trial | v0.2.2 | `assets/tools/hand-on.mjs`, `assets/tools/common.mjs`, `tests/test_tools.mjs` (Issues__Send #474) |
| A password or a passphrase from the tools as a file, encrypted with the six words, which `/open/` takes; as plain text only when the person asks, and it says so. Or for one person: a contact, or the picture of their key, signed when they swapped keys (Issues__Send #415, second slice) | trial | v0.1.58 | `assets/tools/hand-on.mjs`, `assets/app/open.js`, `tests/test_tools.mjs` |
| The card creator (Issues__Send #525): a picture for the new year, a birthday, congratulations, a thank-you, good luck or one's own words, in the seven drawings. Its drawing is the message, up to 1,400 bytes, encrypted, with the key in the same picture, and the page says so. `/secret/` opens it as a message and not as a password, with the way to send one back | trial | v0.2.14 | `/tools/cards/`, `assets/tools/cards.mjs`, `tests/test_tools.mjs`, in Chromium only; no real chat was tried |
| Make a UUID: one or up to 1,000, version 4 (random) or version 7 (sorted by time, counting up within one millisecond), with or without dashes, in capitals, in braces as Windows writes a GUID; it says that a UUID is a name and not a secret | trial | v0.1.56 | `/tools/uuid/`, `assets/tools/ids.mjs`, `tests/test_tools.mjs` |
| See and remove what a photo says (Issues__Send #451, the first slice): the place as numbers and to within how many metres, with no map loaded and no address looked up, the time, the phone, names and numbers of its own, and everything as a table; for JPEG, PNG and WebP, and for HEIC and movies whether a place is in them. One press saves a clean copy, by the same module that Send uses, and several go as one zip. "Change" comes next | trial | v0.1.61 | `/tools/photo-data/`, `assets/secret/photo-read.mjs`, `assets/tools/photo-data.mjs`, `tests/test_photo.mjs` |
| In the photo tool (Issues__Send #451, second slice): one kind at a time (the place, the time, the phone, names, numbers), and changes (the time, a title, the author, the rights, a place that one types), written as a new Exif with every dot, which way is up and the colours kept, and a sentence that such data proves nothing; "Send it" takes the copy to the box that sends, by the note of the tab and one IndexedDB place that the home page deletes as it takes the photo | trial | v0.1.62 | `assets/secret/photo-edit.mjs`, `assets/app/photo-in.js`, `assets/tools/photo-data.mjs`, `tests/test_photo.mjs` |
| The tools work with the internet switched off; they store nothing, and make no request after they are loaded | shipped | v0.1.21 | `strict: yes` in each page, `tests/test_tools.mjs` |
| A longer list of words for passphrases | proposed |  | Issues__Send #281 |
| More tools: a random token, the fingerprint of a file, QR codes, encrypt a text, an SSH key, a photo without its hidden data | proposed |  | Issues__Send #304 |

### Test agents

| Feature | Status | Since | Evidence |
|---|---|---|---|
| Three made-up agents with their private keys published on purpose, for testing and teaching: as pictures, as text and as data. Everybody can open what is sent to them, and `/send/` and `/contacts/` say so. The gate refuses every other private key that it finds in the bytes of a file or in the commits of a branch, and every PNG but their six. It does not find a key that a program puts together, or one that is drawn in a JPEG | trial | v0.1.12 | `website/data/agents.json`, `tools/agents.mjs`, `tools/check.py`, `tools/keyscan.py`, `tests/test_agents.mjs` |
| A prompt that turns an AI into a test agent, with the Python program in it. It needs an AI that can run a program; one that only reads and talks can explain the steps and not do them. It asks for a new, empty chat, and has the AI look first at what it can reach; an AI can still follow a hostile message | trial | v0.1.12 | `website/data/prompts/test-agent.md`; the steps were run by our test with no network, and not yet with other AIs, which is Issues__Send #245 |
| Two small programs that open a message and encrypt an answer, in Python and for Node, with no network. They print a message as text from a stranger, show hidden characters as codes, stop after 4,000 characters, and read only files in the folder where they run | trial | v0.1.12 | `website/static/test-agents/agent.py` and `agent.mjs`, run against the pinned release and against each other in `tests/test_agents.mjs` |
| The two programs can run a command with the opened secret in a variable of its own, with no shell, and take the secret out of what the command prints. It is a help against accidents, and not a wall | trial | v0.1.40 | `tests/test_agents.mjs`, `/use/agents/picture/` |
| Test agents that sign what they send | absent |  |  |

### Settings and the code

| Feature | Status | Since | Evidence |
|---|---|---|---|
| Tell us: a message about the page you are on, encrypted in the browser for one reader and signed by a key of this device that cannot be taken out. The button is there only on a device that was set up with a picture | trial | v0.2.18 | `assets/feedback/`, `/feedback/`, `tests/test_feedback.mjs`, `tests/test_feedback_page.mjs` (Issues__Send #228) |
| Choose the server (hosted, dev, local, custom); the access key per server; after a press, a health check, and whether the server accepts the access key, which does not count a use | shipped | v0.1.0 | `assets/app/settings.js`, `tests/test_problems.mjs` against the server in memory; on dev.send.sgraph.ai the answer to a key that works was tried on 23 December 2026, and the answer to a wrong one was not |
| The API pinned to api.send.sgit.ai v0.1.3 with its manifest copied; the gate refuses an unpinned reference | shipped | v0.1.0 | `tools/api.json`, `tools/api-manifest.json`, `tools/check.py` |
| A strict content policy on the home page, `/send/`, `/open/`, `/keys/`, `/settings/`, `/vaults/`, `/admin/`, `/secret/`, `/google/`, `/contacts/`, `/test-agents/`, the four pages under `/use-cases/` that have the product on them, and the two about weaknesses under `/learn/security/`: no script from somewhere else, no inline script, no markup from a string, and requests only to the server that this browser is set to and the hosts that the page needs. The other pages, and the storyboards, have none | shipped | v0.1.11 | `tools/sitekit.py`, `assets/policy.js`, `tests/test_policy.mjs` |
| The browser checks each file of the API against the hash of the release. For the modules it needs Chrome or Edge 127, Safari 18 or Firefox 138, or newer; an older browser runs them without the check. The files of the vault library are checked in every browser that we support | shipped | v0.1.11 | the import map in the pages, `send-vault.js` in the API, `tests/test_policy.mjs`, in Chromium only |
| For developers: one browser can load the API from another release on our own host. A copy on this machine works only on a page that this machine serves too. Every other address is refused, and a banner shows while it is on | shipped | v0.1.0 | `assets/policy.js`, `assets/app/api.js`, `tests/test_policy.mjs` |
| The code is open under Apache-2.0: anyone may take it, change it and offer it, also for a fee | shipped | v0.1.0 | `LICENSE`, `/use/pricing/` |
| A page written for agents: send with an access key in a header, open without one, an example in Python | shipped | v0.1.0 | `/use/agents/` |
| A brand in one settings file: name, logo, colours and address | proposed |  | Issues__Send #139 |
| Examples to click: made-up companies, each with its own version | proposed |  | Issues__Send #117 |

### Storyboards

| Feature | Status | Since | Evidence |
|---|---|---|---|
| Eight storyboards as data, two shelves (for everyone, under the hood), a cast of seven; drawn in the browser by api.storyboards.sgit.ai v0.1.0, pinned with integrity strings | shipped | v0.1.4 | `website/storyboards/`, `tools/storyboards.py`, `tools/storyboards-api.json` |
| Per board: the page with deck, grid and script; storyboard.json; bundle.json; the script as its markdown twin; an embed snippet | shipped | v0.1.4 | `www/storyboards/<slug>/` |
| The shelf with covers drawn live, every panel on one page, the model sheet | shipped | v0.1.4 | `/storyboards/`, `/storyboards/all/`, `/storyboards/model-sheet/` |
| Checks: cast, poses, moods, props and kinds against the kit's vocabulary; evidence quotes found word for word in page sources; try-it links exist; the kit's own validate() in the test | shipped | v0.1.4 | `tools/storyboards.py` problems(), `tests/test_storyboards.mjs` |
| Thumbnails and link-preview images rendered at build (as storyboards.sgit.ai does with the kit's render.mjs) | proposed |  | covers are drawn live on the shelf; no og.jpg per board |
| The Send series imported into storyboards.sgit.ai | proposed |  | the files are in the format its import_series.py reads; the import is that site's change |
| Boards in other languages; a storyboard editor on the site | absent |  | the JSON is the editor |

### The commercial model

| Feature | Status | Since | Evidence |
|---|---|---|---|
| Opening is free. Sending is free too in a picture, and through your own Google Drive. Through our server it needs a hand-made, use-limited access key | shipped | v0.1.0 | the server's gate; `/use/pricing/`; free ways since v0.1.44 and v0.1.48 |
| Self-service access keys, a usage meter on the page, vault hosting fees, organisations, a reading meter | proposed |  | `/use/pricing/`, each row marked |
| A version kept up to date by us; what is included is not written down yet | proposed |  | Issues__Send #149 |

### The site and the pipeline

| Feature | Status | Since | Evidence |
|---|---|---|---|
| A first account, since v0.2.13: /login/ starts one that lives in this browser only, with its own place for what it keeps, until the tab closes, for a day, or until it is removed; its key is made at once and, since v0.2.33, needs no eight words, recovery code or passkey. Not there yet: the account with Google, and moving an identity as one file | trial | v0.2.13 | `website/assets/app/accounts.mjs`, `website/assets/app/sealed-key.mjs`, `website/assets/app/login.js`, `tests/test_login.mjs`, `tests/test_accounts.mjs`, `tests/test_sealed_page.mjs` (Issues__Send #507, #486) |
| How it works, in Portuguese, since v0.2.33: /pt/learn/, /pt/learn/what-a-letter-proves/, /pt/learn/letters/, /pt/learn/qr-codes/ and /pt/learn/vaults-and-keys/ | shipped | v0.2.33 | `website/lang/pt/`, `tests/test_lang.mjs`, `tests/test_letters_page.mjs` (Issues__Send #581) |
| The first five minutes, and what to do when something goes wrong, in Portuguese, since v0.2.31: /pt/learn/start/, /pt/learn/problems/ and /pt/learn/problems/letter/, in the words that the buttons and messages have | shipped | v0.2.31 | `website/lang/pt/`, `tools/lang.py`, `tests/test_lang.mjs` (Issues__Send #581) |
| What a letter proves, since v0.2.30: a page that says what the signature and the number to compare are worth, linked under every opened letter; and letter.py, with which an agent opens and checks a letter in Python | shipped | v0.2.30 | `website/pages/learn/what-a-letter-proves/index.md`, `website/static/test-agents/letter.py`, `tests/test_letters_program.mjs` (Issues__Send #574, #576) |
| What you sent, Settings and Vaults in Portuguese, since v0.2.29: /pt/sent/, /pt/settings/ and /pt/vaults/ | shipped | v0.2.29 | `website/lang/pt/`, `tests/test_lang_keys.mjs` (Issues__Send #581) |
| Send, Keys and Contacts in Portuguese, since v0.2.29: /pt/send/, /pt/keys/ and /pt/contacts/, with the questions that the browser asks | shipped | v0.2.29 | `website/lang/pt/`, `tests/test_lang_keys.mjs` (Issues__Send #581) |
| The home page in Portuguese, since v0.2.28: /pt/, with every step of the box that sends, and the line that is ready for a friend | shipped | v0.2.28 | `website/lang/pt/`, `tests/test_lang_home.mjs` (Issues__Send #581) |
| Pages with an address of their own in Portuguese, since v0.2.27: the build makes them from the English page and website/lang/, with hreflang, and a link in the foot leads to the other language. /pt/ and /pt/examples/ are there | shipped | v0.2.27 | `tools/lang.py`, `website/lang/pages.json`, `website/assets/lang.js`, `tests/test_lang.mjs`, `tests/test_lang_home.mjs` (Issues__Send #581) |
| Portuguese, since v0.2.23: /open/, /secret/ and /secret/share/ are in Portuguese of Portugal for a browser in Portuguese, with a link on the page to change it; what a sender wrote and the names of files are not translated; everybody else loads nothing of it; the card creator makes cards with Portuguese words on the picture; /secret/ stores no choice, and the picture of a secret, the message to go with it and the suggested words are still in English | shipped | v0.2.23 | `website/assets/lang.js`, `website/assets/lang/say.mjs`, `tools/lang.py`, `website/lang/pages.json`, `website/assets/tools/card-lang.mjs`, `tests/test_lang.mjs`, `tests/test_tools.mjs` (Issues__Send #554) |
| The letters are the message, since v0.2.26: /learn/letters/ shows in 17 pictures how a card carries an encrypted message in its letters, with the words of each as text, a PDF, and a real card to open; the pictures and the PDF come from a public vault, checked against our list | shipped | v0.2.26 | `website/data/letters.json`, `tools/letters_page.py`, `website/assets/app/letters.js`, `website/assets/app/vault-files.js`, `tests/test_letters_page.mjs` (Issues__Send #571) |
| Examples to open, since v0.2.22: /examples/ has nine files, one for each kind that /open/ shows, and seven messages, one in each drawing, all encrypted inside pictures that Send made; each one is pressed, dragged or downloaded, and opens; the files come from a public vault, and one that is not on our list is not opened | shipped | v0.2.22 | `website/data/examples.json`, `tools/examples/make.mjs`, `website/assets/app/example.js`, `tests/test_examples.mjs` (Issues__Send #493, #492) |
| The media centre, since v0.2.7: /admin/media/ has every film, animation, carousel, picture and logo that was made for Send, from one list; what waits for Dinis comes first; the page has no login and decides nothing, so an answer is a line to copy; the large files come from a public vault, and the gate stops a piece with no file, no licence, or no word that AI helped | shipped | v0.2.7 | `website/data/media.json`, `tools/media.py`, `tools/media-files.mjs`, `tests/test_media.mjs` (Issues__Send #501) |
| A home page that says what Send does, and is the product: the box that sends is at its top | shipped | v0.1.7 | `website/pages/index.html`, `assets/app/home.js`, `tests/test_home.mjs`; the box is there since v0.1.45 |
| An admin page with the links that we use; public, not in the site map, and search engines are asked not to list it | shipped | v0.1.7 | `/admin/`, `website/data/admin.json` |
| A page that says what the agents that build this site may do, what they never do, and what needs a yes. The policy itself is a file | shipped | v0.1.43 | `/policy/`, `/policy/abp.json` |
| A page for the first five minutes, with the exact buttons: share a password, open a picture, send a file | shipped | v0.1.40 | `/learn/start/` |
| One preview picture for links in chats and posts, on every page; the build fails without it | shipped | v0.1.7 | `assets/preview.jpg`, `tools/preview.mjs`, `tools/check.py` |
| Ten designs of the home page in a pop-up, live or as a picture; one can be picked, for this browser only. Five of them are new proposals | shipped | v0.1.32 | `website/data/designs.json`, `assets/designs.js`, `assets/designs/popup.js`, `tests/test_designs.mjs` |
| Every page with a markdown twin, llms.txt, llms-full.txt, sitemap; chrome injected at build; two themes | shipped | v0.1.0 | `tools/sitekit.py`, `www/` |
| The gate: build committed, links, twins, origins, the pin, tripwire, prose, version | shipped | v0.1.0 | `tools/check.py`, `.github/workflows/ci.yml` |
| An end-to-end browser test: send, open, vault, against the pinned release and the in-memory server | shipped | v0.1.0 | `tests/test_app.mjs` |
| Deploy to GitHub Pages on dev, tag, verify the live site | shipped | v0.1.0 | `.github/workflows/deploy-pages.yml`; the first run waits on Pages and DNS |
| The articles section, in the newsroom's format | shipped | v0.1.0 | `/articles/`, three articles |
| A review/ folder with the derived graph and navigator | proposed |  | `review/intent/` only |
| A page that says how to tell us about a weakness, `/.well-known/security.txt` by RFC 9116, and a list of who found what, only of what is repaired. Thanks and a name on the list, and no money. The gate fails 30 days before security.txt ends | shipped | v0.1.23 | `/learn/security/bounty/`, `/learn/security/found/`, `website/data/findings.json`, `tools/bounty.py`, `tests/test_bounty.mjs`; no report from outside has gone the whole way yet |
| One public list of what works, what is on trial, what is planned and what is missing, made from this file | shipped | v0.1.0 | `/about/reality/`, `tools/sitekit.py` |

### Counting

| Feature | Status | Since | Evidence |
|---|---|---|---|
| It counts, since v0.1.34: page views and six steps (a file sent, with its size band; a file or vault opened; a secret made; a secret opened; and since v0.2.29 one of our pictures read, or a picture that could not be read), sealed in the browser to the drain's key, with a pause switch and a panel showing every note; off with Do Not Track or Global Privacy Control | trial | v0.1.34 | `assets/obs/`, `pages/about/privacy/`, `tests/test_obs.mjs` (Issues__Send #206) |
| A page inside a frame counts nothing; until v0.1.38 the pages that hold keys or secrets, the designs and ours counted nothing too; the secret pages leave one word for /secret/done/, which counts it once | trial | v0.1.34 | `tools/sitekit.py` counted(), `tools/check.py` obs_pin, `tests/test_obs.mjs` |
| The country of a visit, as two letters, worked out in the browser from its time zone (#179); not on the closed pages | trial | v0.1.49 | `assets/obs/config.js`, `tools/check.py` obs_pin, `tests/test_obs.mjs` |
| Every page counts its visits; the closed pages (secrets, Contacts, the tools, six use cases) through a sealed frame at /count/, with their own policy still shut | trial | v0.1.38 | `assets/obs/frame.js`, `assets/obs/count-config.js`, `tools/sitekit.py` closed(), `tools/check.py` obs_pin, `tests/test_obs.mjs` (Issues__Send #206) |
| A random number in the browser joins the visits of one browser, for up to 30 days, and says nothing about who it is. Not on the closed pages. It goes when the counting is paused | trial | v0.1.45 | `assets/obs/config.js`, `/about/privacy/`, `tests/test_obs.mjs` (Issues__Send #408) |

**Counted, not remembered:** 9 absent, 2 coming, 22 proposed, 51 shipped, 81 trial.

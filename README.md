# SGit-AI__Website__Send

**Working on Send? Read [the principles](https://github.com/SovereignWebsite/Issues__Send/blob/dev/PRINCIPLES.md) first:** one person has many
identities, one for each tab; where an identity is kept is another choice; it has keys from its first second, and it can always leave as one file.

The repository for [send.sgit.ai](https://send.sgit.ai): send a file or a secret to anyone, encrypted in the browser before
it leaves, the server never seeing the file, its name or the key; choose who can open it: whoever has it, whoever
knows a passphrase, or one person with their key; hand over a file or a secret as a picture; or
keep the files in a vault you can open again, update, share read-only and clone with sgit; and keep every key in a
keyring on the device. It grew from [send.sgraph.ai](https://send.sgraph.ai) and keeps its formats. Current version v0.1.44.

- **The home page** is `/`, and `/admin/` holds our own links, from [`website/data/admin.json`](website/data/admin.json). `look: product` in
  a page's front matter gives it their look, `assets/product.css`; `index: no` keeps it out of the site map and of search engines.
- **The app** is six pages, `/send/`, `/open/`, `/vaults/`, `/keys/`, `/contacts/`, `/settings/`, as small ES modules in
  `website/assets/app/` with no framework. They run one pinned release of
  [api.send.sgit.ai](https://api.send.sgit.ai), named in [`tools/api.json`](tools/api.json) with its manifest copied
  beside it; the gate refuses any other reference.
- **Who can open it** is in a few modules that know nothing about where a file lives: `who.js` asks, `lock.js` locks,
  `unlock.js` opens, `keystore.js` keeps a person's own key, and `mykey.js` makes it. A new place to keep a file calls
  `lockFile` and `unlockKeyPart`.
- **A secret is never in a link** (issue 299). `/send/` and `/secret/` make a picture, and the same as a block of text (`s.…`) with no address in front of it. `paper.js`
  draws and hands out the picture of `/send/`, `secret/message-card.mjs` has the words of the card, and `ROOM` in `secret/carry.mjs` is how much fits. `/open/` and `/secret/` take a picture, the text,
  and the links that were made before. `/open/` opens what is for one person, and gives any other secret to `/secret/`, with a note in the session storage that is read once: `secret/pass-on.mjs`. `tests/test_pictures.mjs` holds all of this, and looks for a way to make such a link.
- **We say "encrypted", and not "locked"** (issue 386). `python3 tools/words.py` finds an old word in what people read, and the gate runs it. `--fix` changes what its rules know. Names in the code stay.
- **Contacts** are the public keys of other people, in this browser only: `people.js` has the rules, `keystore.js` the place, and `contacts.js` the page.
  Who the page offers is [`website/data/people.json`](website/data/people.json): people and agents, by team, each on their own request. `python3 tools/people.py` reads every key again
  from the public repository of its owner. **Run it before each release**: it stops when a key changed or ended. An agent of ours can have a key card there too, and then
  Open says who signed: `node tools/people-cards.mjs --published` compares both keys of each card, whole, with the file in `site/keys/` that the agent published. Run it before a card goes in, and before each release. A file of somebody else is only a list to choose from (`teamIn`).
- **Test agents** are three made-up agents on `/test-agents/`. **Their private keys are published on purpose**, in one file, [`website/data/agents.json`](website/data/agents.json).
  The gate accepts these three by fingerprint and refuses every other private key. `tools/agents.mjs` made them and draws their pictures; the prompt
  is in `website/data/prompts/test-agent.md`, and the two programs are in `website/static/test-agents/`.
- **A file is handed over as a picture** (issue 418), and how is chosen after the sending: `app/hand-over.js`. `secret/file-card.mjs` has the words on the picture and what is encrypted in it: the address and the key, or for two chats the key alone and four letters
  that belong to the address, which then stands in the link. No page makes an address with a key in it, unless somebody opens "One link with everything in it". `app/file-key.js` is the other side, on `/open/`: `/secret/` can fetch nothing and passes such a picture on.
  `app/send-look.js` shows what is sent before it goes, `watch` in `send.js` is the bar and Cancel, and `app/wire.js` a request that says how far it is and can be stopped. Cancel deletes what was made. `tests/test_file.mjs` holds all of it.
- **The free access key** (issue 279) is one key that the site itself holds, so that somebody without one can send one small file on `/send/`. It stands in
  [`website/data/free.json`](website/data/free.json) with its limits, and nowhere else: the gate looks. `null` is off. How many uses it has is set on the server. `freeKey` in `api.js` says who
  gets it, and only `send.js` sends with it. Where a page has to say something else while there is a free key, its source has `{{free:with a key||without one}}`: see `tools/free.py`.
- **A file in the sender's own Google Drive** is coming: `google.js` talks to Google, `send-google.js` and `open-google.js` are its two
  sides, and `/google/` is where the sign-in window comes back to. It is off until `google-config.js` has the two public values of the registration.
- **A secret as a picture** is `/secret/`, a trial, with its own modules in `website/assets/secret/`. `strict: yes` in a
  page's front matter gives it a strict security policy at build time. To add a kind of picture, read `kinds/index.mjs`.
- **The steps of `/secret/` and Back** (issue 373). Each step is an entry in the history of the browser, with `{ step }` in its state and nothing else. What a sender makes is in `mine` in `secret.mjs`, in memory only, and off the page while they are
  away. It goes with the last button, with a new secret, when the page unloads, and after ten minutes away from the steps of a sender. What somebody received is in `held`, and goes when they leave. The two pages have `look: product` and `.sealed.stage`; a page for one job has `.sealed.job`. `PART=back` tests it.
- **The drawing is the message** (issue 336). `secret/drawn/engine.mjs` draws and reads every card, `marks.mjs` says where the marks are, and each drawing is one file. To add one: write a file like
  `monarch.mjs`, add a line to `DRAWINGS` in `index.mjs`, run `node tools/drawings.mjs` for the two programs of the agents, and then `tests/test_drawn.mjs`, which takes every drawing in the list.
  A drawing that is in the list never changes its patches, and never goes away: the pictures that people have must open.
- **An access key as a picture** (issue 343). `/keys/access-card/` is `app/access-card.js`, and `app/access-take.js` asks about it on `/send/`, `/open/` and `/settings/`. `/secret/` can talk to nobody, so it passes the locked bytes to `/settings/` with
  `secret/pass-on.mjs`. `secret/access-card.mjs` has the words on it and what is locked in it, and `drawn/access.mjs` the drawing, for this and nothing else. It is never made without a lock, and never taken for another server than the one of this browser.
- **The pictures of the home page** are real ones: `node tools/home-pictures.mjs` draws them into `website/assets/home/`, and then `node tools/preview.mjs` the picture for a chat.
- **The logo** (issue 348) is `website/logo.svg`, named in `brand` in `website/site.json`. The build puts it in the top of every page, with the address below it, and `<!-- logo -->` puts it in a design. `drawLogo` in `secret/drawn/engine.mjs` draws the same on the
  cards, and `website/assets/icon.svg` has the bird alone. Another name takes the place of the whole logo: no `logo` in `brand`, or `words.brand` on a card.
- **The badges** (issue 316) are in three modules: `badges.js` has their names, words and drawings, `badge-keep.js` keeps them in one entry of the browser's storage, and `badge-shelf.js`
  shows the shelf on `/keys/` and the quiet line. A page calls `earn()` after the work is done. A page that says it keeps nothing never calls it. "This device" on the same page (`device.js`, issue 71) takes everything out of the browser, whatever its name, so a new entry needs nothing there but words.
- **The media centre** is `/admin/media/`, made by `tools/media.py` from `website/data/media.json` (Issues__Send #501). To add a piece: put its files in the public vault of drafts, a small picture (640 pixels wide, WebP) in `website/assets/media/`, and a line in `items`; run `node tools/media-files.mjs`, which writes down the files of the vault, and then `python3 tools/media.py`, which says what is missing. A state changes only when Dinis said so on the issue. `node tools/media-files.mjs --check` gets every file from the real vault.
- **For a demo** (issue 331), `app/as-agent.js` opens what is locked for one of the three test agents, and shows both sides. No other private key can come in there.
- **No #** (issue 299): `tools/hashes.json` lists every # in an address that is left and what takes its place, and `tools/hashes.py --check` fails for a new one. A page hands something to another one of ours with `secret/pass-on.mjs`.
- **Tools** are `/tools/` and one page for each tool, with their modules in `website/assets/tools/`. Each page has `strict: yes`, stores nothing, and works with the
  internet off. `chance.mjs` makes the random numbers and counts the strength, and `read.mjs` reads keys. To add a tool: a page with `data-tool="<name>"` and `assets/tools/<name>.mjs`.
- **The use cases** are `/use-cases/`, one page for each job with the product on it. A product that stands on more than one page is one file in
  `website/parts/`, and `<!-- part: name -->` puts it there at build time. The attributes of the box around it say what the job has decided already: see the top of
  `secret.mjs`, `send.js` and `ask.js`. The words are in `website/data/use-cases.json`; `node tools/use-cases/pages.mjs` writes the pages, and the gate fails when they differ.
- **When something goes wrong** is `/learn/problems/`. It quotes the messages of the pages word for word, and `ui.js` leads there from an error: the sentence comes first, and its code stands after it, small, because this page and agents look for it. Change both together: `tests/test_problems.mjs` fails when they differ.
- **A weakness that somebody finds:** `/learn/security/bounty/` says how to tell us, and `/learn/security/found/` who found what, made from [`website/data/findings.json`](website/data/findings.json) by `tools/bounty.py`.
  Only what is repaired is in that file. `/.well-known/security.txt` is `website/static/.well-known/security.txt`: the gate checks it by RFC 9116, and fails 30 days before its end. Then read it again and give `Expires` a new day.
- **The four ways to use Send:** [`website/data/modes.json`](website/data/modes.json) says for each one what it keeps, what it needs, and which features it has, or why not. What exists is in `features.json` alone. `tools/modes.py` checks it, and shows it as a table.
- **The content** is markdown in `website/pages/` with front matter; `www/` is what `python3 tools/build.py` writes and
  is committed; every page has a markdown twin and a place in `/llms.txt`.
- **What is real:** [`website/data/features.json`](website/data/features.json), rendered at `/about/reality/`. If it
  is not listed there, it does not exist.
- **The brief, in full:** [`briefs/`](briefs/), the four voice memos of 20 October 2026, with
  [`BRIEF-CORRECTIONS.md`](BRIEF-CORRECTIONS.md) beside them.
- **The articles:** `/articles/`, in the newsroom's format, including the guidance page for every site's own articles.

## Working on it

```
python3 tools/build.py                 # write www/ from website/
python3 tools/check.py                 # the gate: what CI runs
node tests/test_app.mjs                # the app in Chromium, against ../SGit-AI__Website__Send__API (or SEND_API=<path>) and the API in memory
node --test tests/test_secret.mjs      # /secret/ and pictures on /send/; PART=<name> runs one part, AXE=<path to axe-core> adds the accessibility check
node --test tests/test_lock.mjs        # who can open it, and a person's own key, between browsers; the same AXE
node --test tests/test_free.mjs        # a small file with the free access key of the site, on a copy of the site that has a made-up one; the same AXE
node --test tests/test_open.mjs        # /open/ asks once for one link, a slow answer says nothing about the link after it, and an opened secret goes away
node --test tests/test_drawn.mjs       # each drawing in each colour set, read back after a chat made it smaller; the old pictures; and pictures from strangers. PART (chat, old, strangers, pages)
node --test tests/test_access.mjs      # an access key as a picture: made, taken on each page, refused from strangers, and the key in no address; PART=make, take, strangers or looks, and AXE
node --test tests/test_demo.mjs        # both sides for a demo, and no way in for any other private key; PART=send, open or keys, and AXE
node --test tests/test_device.mjs      # everything is removed from the browser, looked at from outside; AXE
node --test tests/test_modes.mjs       # the way that is live does in a browser what website/data/modes.json says, and what the check of that file refuses; PART=data or live
node --test tests/test_pictures.mjs    # a secret is only ever a picture or a block of text: no way to a link, the round trips, the count, and old links; the same PART (ways, cards, pass, looks) and AXE
node --test tests/test_openlock.mjs    # a person asks with the picture of their public key, and no page holds an address with a key in it; old links still open; AXE and SHOTS
node --test tests/test_contacts.mjs     # the contacts, and that nothing about them leaves the browser; the same AXE
node --test tests/test_agents.mjs       # the test agents, their pictures, the two programs, the gate and the round trip; needs Python with cryptography and pillow; the same AXE
node --test tests/test_home.mjs        # the home page, /admin/, the menu, every link and every preview; the same PART and AXE
node --test tests/test_cases.mjs       # the use cases: each job from its page alone, and the steps for agents word for word; PART=jobs or looks, and the same AXE
node --test tests/test_badges.mjs      # the badges: each one by really doing the thing, all that is stored for them, and what gives none; the same PART (earn, keep or looks) and AXE
node --test tests/test_problems.mjs    # /learn/problems/: each problem made for real, and its words are on that page; the same AXE
node --test tests/test_tools.mjs       # the tools: the spread of the random numbers, the internet off, keys against openssl, ssh-keygen and sgit; PART=make, keys or look runs one part; the same AXE
node --test tests/test_bounty.mjs      # the bug bounty page, who found what, and security.txt, also as it will be a month before its end; the same AXE
node --test tests/test_google.mjs      # a file through the sender's Google Drive, against a pretend Google; the same AXE
node --test tests/test_file.mjs        # a file, seen before, while and after it is sent, Cancel, and handed over as a picture or as a link and a picture; PART=look, going, ways, open, strangers or looks, and AXE
node --test tests/test_policy.mjs      # what the policy of the app pages refuses, on the pages exactly as they are published
node --test tests/test_says.mjs        # what is inside says what it is (#538): says.mjs reads and writes a kind, every refusal, and a SAYS text that is not a kind shows as a plain secret; no browser
node --test tests/test_vault_key.mjs   # a vault key in a secret (#538 step 4a): its card on /open/ and /secret/, the key out of sight until Show the key, Copy the key, and the line for whoever has it; and AXE
node tools/agents.mjs                  # draw the pictures of the test agents again, after a change of assets/secret/papers.mjs
node tools/home-pictures.mjs           # draw the pictures of the home page again, after a change of a drawing; then the preview
node tools/preview.mjs                 # draw the preview picture again, after a change of the drawing on the home page
node tools/icons.mjs                   # draw the app icons again, after a change of assets/icon.svg
node tools/serve.mjs                   # serve the built site on this machine; in Settings choose "a server on this machine". The live policy allows none, so this adds it
```

Every change that lands on `dev` is a version (`tools/version.json`); the deploy tags it, publishes `www/`, and then
polls the live site for the version. Code Apache-2.0 (see [LICENSE](LICENSE)); content CC BY 4.0.

## Before a release

1. Nothing to do for the pages that are open: the deploy puts the builds that were live in the last day beside the new one, by itself (`tools/open_tabs.py`), and publishes nothing when the live one is missing. `python3 tools/versions.py --keep-live` keeps some in the repository too.
   - **A build with a weakness:** write its id into the list in `tools/dropped.json`, for example `["0123456789"]`, **and deploy at once**. Before that deploy it stays where it is.
   - **The live site is broken, or you go back by force:** when the live site does not answer, or shows no build, the deploy goes on. When it stops because the live build is missing, start deploy-pages by hand on dev with `without_live`.
   - **To go back to an older version:** revert on dev, with a new version number. A tag of a version after that is still in the history, so its tabs keep their code.
   - **A rehearsal that publishes nothing:** start deploy-pages by hand on any other branch.
2. Sign the commit with a key of `tools/signers.json`. Without that the deploy stops before the first test. How a key comes in or goes out, and how to go on after a refused commit, is at the top of `tools/signers.py`.
3. Look at the CI run of the commit for the warning "api.send.sgit.ai did not answer". The copy of the API is then compared only with the API's repository. Before releasing, compare it with the live site by hand: `curl -s https://send.sgit.ai/api/v0.1.3/manifest.json | cmp - <(curl -s https://api.send.sgit.ai/v0.1.3/manifest.json)` (after the release, or against www/api/v0.1.3/manifest.json before it).

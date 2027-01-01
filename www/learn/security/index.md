# Security, who can open it and what the server sees

> Who can open what you send, what the server can see, what it cannot, the two secrets that must not be confused, what a friendly token costs, and what this site does not claim.

*Source: <https://send.sgit.ai/learn/security/> · send.sgit.ai v0.2.86 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Security

## Who can open my file?

**Whoever has the picture or the link, and what you chose to go with it.** The chat or e-mail service that carries it can open it too, unless the chat is end-to-end encrypted, and so can whoever has its backups. In two pictures, they need both. For one person, they need that person's key. If you chose neither, the picture or the link alone opens it, so check who you are sending it to.

**You found a weakness?** [Tell us first](/learn/security/bounty/), and get your name on the list.

## What a photo says {#photo}

A photo from a phone holds more than one sees: the place where it was taken, the time, the phone, numbers that belong to that one photo, and often a small preview that can show the picture before it was cropped. Before a photo is encrypted, this page takes all of that off by default, in every way that a file goes, also for each photo in a folder or in several files that it puts in one zip. It keeps only what a photo needs to be shown, and copies the picture itself as it is: not one dot changes, and which way is up and its colours stay. The colour profile stays with them, and some of those name the maker of the camera or the screen. A second picture that a phone adds for bright screens goes too. One line beside the file says what came off, and "Send it as it is" sends the original instead. A name such as IMG_20261225 says the date as well: the page offers to call it photo.jpg, and does not force it.

It works for JPEG, PNG and WebP, also when they move, and for HEIC, the kind that an iPhone makes. In a HEIC it takes off only what it knows and never changes the picture, and a small preview can stay in it: the page says so. A photo that does not read as it should is not changed, and the page says that too, before you send it. AVIF, TIFF, GIF and RAW photos and movies can hold a place too: for now the page only says so, and sends them as they are. A zip that somebody gave you is not opened, so the photos in it go as they were. Documents such as PDF or Word files can hold the names of their authors, and are not cleaned.

## The server

*As storyboards: [The envelope and the fragment](/storyboards/the-envelope/) and [What can go wrong](/storyboards/what-can-go-wrong/).*

| It can see | It cannot see |
|---|---|
| The ciphertext, and its size (the plaintext plus 28 bytes for a transfer) | The plaintext |
| When it was uploaded, and how many times it was downloaded | The file name: it is inside the ciphertext |
| A hash of the sender's IP, salted daily | The decryption key: it is in the link's fragment |
| A file type, which this site always sets to `application/octet-stream` | The vault key or the passphrase; it stores a hash of the write key and compares |
| Your access key, hashed, to decide whether you may upload | Who you sent the link to, your passphrase, and for whose key a file is encrypted |

The server is a capability-checked ciphertext store: every access decision it makes is a hash comparison, and it never stores a raw key: it keeps hashes, and compares the access key that comes with each upload. A full compromise of it yields ciphertext and hashes. That property is the whole product rather than a feature of it, and [sgit.ai's security page](https://sgit.ai/security/) covers it from the server's side.

## Who keeps the encrypted data {#who-keeps}

There is no unencrypted copy on any server. An encrypted one is kept by whoever carries it:

- **A secret or an access key as a picture:** we get nothing and keep nothing. Whoever gets the picture can read it. So can the chat or e-mail service that carries it, unless the chat is end-to-end encrypted, and so can whoever has its backups. To keep it from them, send two pictures in two different chats, or encrypt it for one person with their key. An access key always goes encrypted.
- **A file inside a picture:** the same. The encrypted file is in the picture, up to 20 MB, and no server of ours gets it.
- **A file through our server:** SG/Send keeps the encrypted file until it ends, and cannot read it.
- **A file through your own Google Drive:** your Google Drive keeps the encrypted file until you remove it, and Google cannot read it.

## This site

This site is static files on GitHub Pages: it has no way to receive a request body. The code that encrypts and decrypts, with the keys, the links and the QR codes, is release v0.1.3 of the Send API from [api.send.sgit.ai](https://api.send.sgit.ai). This site serves a copy of it, byte for byte, at /api/v0.1.3/, so that a page needs no second host. Every file is hashed in the release's [manifest](https://api.send.sgit.ai/v0.1.3/manifest.json), and your browser compares the files with those hashes and refuses a changed one. To compare the copy yourself: `curl -s https://send.sgit.ai/api/v0.1.3/manifest.json | cmp - <(curl -s https://api.send.sgit.ai/v0.1.3/manifest.json)`, and each file's SHA-256 with its line in it. That needs Chrome or Edge 127, Safari 18 or Firefox 138, or newer; an older browser runs the code without this check. The pages that hold keys also have a strict policy: they run no script from anywhere else, and they send requests only to the server that you chose in Settings and to the hosts that the page needs. The code that draws the [storyboards](/storyboards/) comes from api.storyboards.sgit.ai. Every other script comes from this site, and is not in that list of hashes. Your browser keeps your keys, your contacts, your badges, your settings and how the site looks. [Keys](/keys/) has a button that removes all of it from this browser, and says so if something is left. The site also counts visits, with a random number in this browser and without what you send: [what this site counts](/about/privacy/). [Share a secret](/secret/) stores nothing at all.

**Inside another app, the app can look too.** LinkedIn and some others open a link in a small browser of their own. Such an app can read the page, with what you type there, and nothing that we build can stop that. Open Send in your usual browser.

## A file in your own Google Drive {#google-drive}

[The threat model](https://github.com/SovereignWebsite/Issues__Send/blob/dev/issues/send-72/work/threat-model.md) says what our two public values at Google can do, and what they cannot. Our own security agent has read it: [what has been reviewed](#review).

| Who | Gets |
|---|---|
| We | Nothing: no file, no name, no key, no sign-in. Your browser talks to Google itself |
| Google | The encrypted file, its size and the date, in your Drive under a name that says nothing about it. It also sees who fetches it: their internet address and the time |
| Send, in your browser | One permission, to files that were made with this sign-in. With it, Send cannot see the rest of your Drive. Google treats Send and some other sites of ours as one app: each of them can see the files that the others made in your Drive. Send changes and deletes only the files that it made, and what you remove yourself on [What is in your Google Drive](/drive/). That page can ask for one more permission, when you press for it: the hidden folder that Google keeps for our apps. It is for that page alone, and is forgotten when it closes. Send asks Google for your name, email address and photo, to show them to you on this page only. We never get them, and the page forgets them when it closes |
| Anyone with the link, or with the address in the picture | The encrypted file. Only the key opens it |

What is good about Google Drive for this, and how to protect your Google account: [Why Google Drive?](/learn/google-drive/)

The other sites of ours that are set up for this sign-in: [`health.sovereignweb.site`](https://health.sovereignweb.site/), [`wellness.health.sovereignweb.site`](https://wellness.health.sovereignweb.site/), [`mykneescore.health.sovereignweb.site`](https://mykneescore.health.sovereignweb.site/), [`metrics.health.sovereignweb.site`](https://metrics.health.sovereignweb.site/), [`supplements.health.sovereignweb.site`](https://supplements.health.sovereignweb.site/), [`health-check.template.sovereignweb.site`](https://health-check.template.sovereignweb.site/).

Two more sites of ours use it too. There can be more addresses in the same Google project than these.

### A persona that you keep in Google Drive {#persona-in-drive}

It is a file there, with its keys, its contacts and the list of what it sent, and **it is not encrypted**. Google can read it, and so can whoever gets into your Google account, and every site that shares this sign-in. Whoever has the file is that persona: they can read what was sent to it, and sign as it. So keep there only a persona for which that is all right.

To take it back, choose "Delete it here and in Google Drive" on [your persona in Google Drive](/login/drive/). Make a new persona if somebody else could have read it. Then send your new key to your contacts, because they still have the old one.

The sign-in is kept in this browser, encrypted with a key of this browser that cannot be copied out, for up to an hour, and deleted when you sign out. So a reload and the other pages of Send have it too. Every page of send.sgit.ai shares one storage in your browser. The pages that keep secrets (Secret, Keys, Contacts, Tools) do not load the code for Google and cannot reach Google, so they never use your sign-in. A fault in any page of this site could. To disconnect makes this browser forget it at once, in every tab of this persona; at Google it ends by itself within the hour. "End the permission at Google" takes it from Send and from our other sites that use the same sign-in, on every device. Google may take a short while. Google brings it back in an address of [a small page of ours](/google/), which takes it out of the address before it does anything else. The file stays in your Drive until you remove it. **Take it back** stops the sharing first, and then puts the file in the bin.

## A film that a tool gives to Send {#take}

A tool of ours on a site of its own can give what you made there to Send: a film, a picture, a sound or a text, on [a page made for that](/take/). It goes from one window of your browser to the other, and not over the network. Send takes it only from a site on a short list in its code, one file at a time, and only the kinds that this site may give. It looks at the size and at the bytes themselves, and not at the name, before anything else. Nothing is sent before you press the button on Send.

The tool hears only if the film was taken, and if it was sent or not. It never hears who you are on Send, who it went to, the link or the key. On the list today: `video-recorder.tool.sovereignweb.site`.

## Two secrets that must not be confused

The **access key** says who may upload. It goes in a request header to the server you chose and nowhere else: never a URL, never a log. It can travel as [a picture](/keys/access-card/), encrypted for one person, or as two pictures that go by two ways. Whoever can open it can send with the key, and the end date of the picture does not end the key. A page takes a key from a picture only for the server that you use already, and only after you say yes. The **decryption key** says who may read. It goes in the link after `#` or by a second channel, and never reaches any server. They are unrelated values. Confusing them does not throw an error, which is why it is the first thing on [the quick start](https://api.send.sgit.ai/start/).

## A passphrase, and one person's key

*Our own security agent has read this part: [what has been reviewed](#review).*

| What | Where it is | Who could open it all the same |
|---|---|---|
| The passphrase of an older picture or link: since v0.2.46 our pages make none for a secret or a file | in your head, and on the page while you open it | whoever has the link or the picture, and guesses it. Each guess costs 600,000 PBKDF2 rounds. Six of our words are about 1.07 x 10^15 possibilities; a word that you think of is far fewer |
| The private half of a person's key | in their browser's storage. Outside a persona: in a form that no page can copy out, and in their backup, encrypted with eight words. In a persona: in a form that can be copied out, so that the persona can move, and with no backup. The file of a persona, if one was saved, is not encrypted | whoever uses their browser, has the backup and the words, or has the file of a persona, if one was saved. A page on this site can use the key while it runs. Code that attacks this site, or a bad browser extension, could also copy the key of a persona |
| The public half | in the picture with the public key | it opens nothing. But a false one, put in its place on the way, opens what you send. That is why you compare the fingerprint |

**To compare the fingerprint:** call the person on a number that you know. Compare the whole fingerprint together. If it differs, stop.

The key is RSA-OAEP with 4,096 bits, the same as sgit's. A link or a picture for one person shows for which key it is. The end date of a secret is checked with the clock of the device that opens it, and with nothing else.

Your [contacts](/contacts/) are in this browser only, as names and public keys that anyone with this device and this profile can read. No name and no key of them is in a request. A public key cannot say whose it is, so a contact is worth as much as the comparing that you did. **Swapping keys shows if somebody stands in between.** Each of you sends the other a picture, and then both pages show the same number. Compare it on a call: if it differs, stop. Somebody may have changed a key on the way, or one of you has made a new key, and then you swap again. The same number on both phones, read to each other on a call, proves that each of you has the other's real key, with nobody in between. After a swap, a secret or a file that you send that person is signed with your key (ECDSA P-256). Their page says who signed it, by the name they keep for you, and whether they compared your key. When your browser cannot sign it, it says so, and it goes unsigned.

The three [test agents](/test-agents/) are the one place where we publish private keys, on purpose: what is encrypted for them is not secret at all.

## What a friendly token costs

A friendly token, such as `river-cloud-3847`, is two words from a list of 320 and four digits: 1,024,000,000 possibilities. **That is too few, and a program can try them all.** So the Send page makes no new ones since 23 December 2026. Those made before still open, and send.sgraph.ai still makes them. Do not use one for a file that others must not read. A link has a random 256-bit key, which nobody can try.

## The keyring

The keyring on [Keys](/keys/) is plaintext in your browser's storage. It makes the keys findable, which is what was missing before; it does not make them safe from someone with your device. Export it to a password manager for the keys that matter. [Vaults and keys](/learn/vaults-and-keys/) says where each kind of key should live.

## What has been reviewed {#review}

You decide what you send, and this is what you decide with.

- **Our own security agent reads the code.** It is an AI agent of this project, and not one of those that wrote the code. It read by hand and with a scanner: secrets, passphrases, the keys of one person, contacts, Google Drive, the test agents and the policy of the pages. From 22 to 25 December 2026 it read the changes of this site from v0.1.5 to v0.1.53, range by range as they were sent to it, most of them before they went live, and v0.1.2 and v0.1.3 of the API. The code from before that is not part of its report. [Its report](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/dev/case-studies/send/README.md) is public: what it found, what we repaired and what is still open. A weakness that is not repaired yet stays private until it is. [Who found what](/learn/security/found/) has the repaired ones in plain words.
- **Other agents review it too,** with more than one AI model, each on its own: [issue 173](https://github.com/SovereignWebsite/Issues__Send/issues/173).
- **In use already.** SG/Send, the service that this site grew from, has been in production for a while.

## What this site does not claim

- **Tried by hand on the real server, and not at every release.** On 23 December 2026 files went from this site through the server and came back the same, by link and in a vault: [issue 277](https://github.com/SovereignWebsite/Issues__Send/issues/277). The tests at each release run against a copy of that server in memory.
- **No encryption of our own making.** It is the browser's Web Crypto API, used the same way as send.sgraph.ai has since its first version.
- **Not metadata-free.** Sizes, timing and counts are visible to the server, and the link is as private as the channel it travels by.
- **Not finished.** New versions come often. Nothing illegal, please.

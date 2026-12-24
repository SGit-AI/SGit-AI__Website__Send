# Security, who can open it and what the server sees

> Who can open what you send, what the server can see, what it cannot, the two secrets that must not be confused, what a friendly token costs, and what this site does not claim.

*Source: <https://send.sgit.ai/learn/security/> · send.sgit.ai v0.1.41 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Security

## Who can open my file?

**Anyone with the complete link.** Check who you are sending it to. If you chose a passphrase or one person, the link alone is not enough.

**You found a weakness?** [Tell us first](/learn/security/bounty/), and get your name on the list.

## The server

*As storyboards: [The envelope and the fragment](/storyboards/the-envelope/) and [What can go wrong](/storyboards/what-can-go-wrong/).*

| It can see | It cannot see |
|---|---|
| The ciphertext, and its size (the plaintext plus 28 bytes for a transfer) | The plaintext |
| When it was uploaded, and how many times it was downloaded | The file name: it is inside the ciphertext |
| A hash of the sender's IP, salted daily | The decryption key: it is in the link's fragment |
| The `content_type_hint` the sender chose | The vault key or the passphrase; it stores a hash of the write key and compares |
| Your access key, hashed, to decide whether you may upload | Who you sent the link to, your passphrase, and for whose key a file is locked |

The server is a capability-checked ciphertext store: every access decision it makes is a hash comparison, and it never holds a raw key. A full compromise of it yields ciphertext and hashes. That property is the whole product rather than a feature of it, and [sgit.ai's security page](https://sgit.ai/security/) covers it from the server's side.

## Who keeps the locked data {#who-keeps}

There is no unlocked copy on any server. A locked one is kept by whoever carries it:

- **A secret or an access key as a picture:** we get nothing and keep nothing. The chat or e-mail service that carries the picture keeps it locked, and cannot read it. That is so with a passphrase, or for one person. A picture that is open for all can be read by whoever has it, the chat service too.
- **A file on the Send page:** SG/Send keeps the locked file until it ends, and cannot read it.
- **A file through your own Google Drive:** your Google Drive keeps the locked file until you remove it, and Google cannot read it.

## This site

This site is static files on GitHub Pages: it has no way to receive a request body. The code that locks and unlocks, with the keys, the links and the QR codes, comes from [api.send.sgit.ai](https://api.send.sgit.ai), pinned to one release whose every file is hashed in [the manifest](https://api.send.sgit.ai/v0.1.3/manifest.json). Your browser compares the files with those hashes and refuses a changed one. That needs Chrome or Edge 127, Safari 18 or Firefox 138, or newer; an older browser runs the code without this check. The pages that hold keys also have a strict policy: they run no script from anywhere else, and they send requests only to the server that you chose in Settings and to the hosts that the page needs. The code that draws the [storyboards](/storyboards/) comes from api.storyboards.sgit.ai. Every other script comes from this site, and is not in that list of hashes. Nothing is stored except what you can see on [Keys](/keys/), your settings and the theme you picked. [Share a secret](/secret/) stores nothing at all.

## A file in your own Google Drive (coming) {#google-drive}

This way is built, and a few people try it first. [The threat model](https://github.com/SovereignWebsite/Issues__Send/blob/dev/issues/send-72/work/threat-model.md) says what our two public values at Google can do, and what they cannot. Our own security agent has read it, and nobody outside has: [what has been reviewed](#review).

| Who | Gets |
|---|---|
| We | Nothing: no file, no name, no key, no sign-in. Your browser talks to Google itself |
| Google | The locked file, its size and the date, in your Drive under a name that says nothing about it. It also sees who fetches it: their internet address and the time |
| Send, in your browser | One permission, to the files that Send made. With it, Send cannot see the rest of your Drive. It could ask Google for your name and email address, and it does not |
| Anyone with the link | The locked file. Only the key opens it |

The sign-in is kept in the memory of the page, never in storage, and it ends within the hour. Signing out ends it at once. Google brings it back in an address of [a small page of ours](/google/), which takes it out of the address before it does anything else. The file stays in your Drive until you remove it. **Take it back** stops the sharing first, and then puts the file in the bin.

## Two secrets that must not be confused

The **access key** says who may upload. It goes in a request header to the server you chose and nowhere else: never a URL, never a log. It can travel as [a picture](/keys/access-card/), locked. Whoever has the picture and the words can send with the key, and the end date of the picture does not end the key. A page takes a key from a picture only for the server that you use already, and only after you say yes. The **decryption key** says who may read. It goes in the link after `#` or by a second channel, and never reaches any server. They are unrelated values. Confusing them does not throw an error, which is why it is the first thing on [the quick start](https://api.send.sgit.ai/start/).

## A passphrase, and one person's key

*New. Our own security agent has read this part, and nobody outside has: [what has been reviewed](#review).*

| What | Where it is | Who could open it all the same |
|---|---|---|
| The passphrase | in your head, and on the page while you send or open | whoever has the link or the picture, and guesses it. Each guess costs 600,000 PBKDF2 rounds. Six of our words are about 1.07 x 10^15 possibilities; a word that you think of is far fewer |
| The private half of a person's key | in their browser's storage, in a form that no page can copy out, and in their backup, locked with eight words | whoever uses their browser, or has the backup and the words. A page on this site can use the key while it runs, but not take it away |
| The public half | in the picture with the open lock | it opens nothing. But a false one, put in its place on the way, opens what you send. That is why you compare the fingerprint |

**To compare the fingerprint:** call the person on a number that you know. Compare the whole fingerprint together. If it differs, stop.

The key is RSA-OAEP with 4,096 bits, the same as sgit's. A link or a picture for one person shows for which key it is. The end date of a secret is checked with the clock of the device that opens it, and with nothing else.

Your [contacts](/contacts/) are in this browser only, as names and public keys that anyone with this device and this profile can read. No name and no key of them is in a request. A public key cannot say whose it is, so a contact is worth as much as the comparing that you did. The three [test agents](/test-agents/) are the one place where we publish private keys, on purpose: what is locked for them is not secret at all.

## What a friendly token costs

A friendly token, such as `river-cloud-3847`, is two words from a list of 320 and four digits: 1,024,000,000 possibilities. **That is too few, and a program can try them all.** So the Send page makes no new ones since 23 December 2026. Those made before still open, and send.sgraph.ai still makes them. Do not use one for a file that others must not read. A link has a random 256-bit key, which nobody can try.

## The keyring

The keyring on [Keys](/keys/) is plaintext in your browser's storage. It makes the keys findable, which is what was missing before; it does not make them safe from someone with your device. Export it to a password manager for the keys that matter. [Vaults and keys](/learn/vaults-and-keys/) says where each kind of key should live.

## What has been reviewed, and what has not {#review}

**Beta: no outside security review yet.** You decide what you send, and this is what you decide with.

- **Done: our own security agent has read the code.** It is an AI agent of this project, and not one of those that wrote the code. It read by hand and with a scanner: secrets, passphrases, the keys of one person, contacts, Google Drive, the test agents and the policy of the pages. On 23 December 2026 it had read what changed from v0.1.5 to v0.1.15 of this site, and in v0.1.2 and v0.1.3 of the API. The code from before that is not part of its report. [Its report](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/dev/case-studies/send/README.md) is public: what it found, what we repaired and what is still open. [Who found what](/learn/security/found/) has the repaired ones in plain words.
- **Not done: the larger review of our own.** Several kinds of agent read the same code, each on its own, and every finding gets an answer: [issue 173](https://github.com/SovereignWebsite/Issues__Send/issues/173). Until then [the public list of what exists](/about/reality/) counts these parts as *trial*.
- **Not done: a review by anybody outside the project.** No person and no company outside has checked how this site uses the encryption.

## What this site does not claim

- **Tried by hand on the real server, and not at every release.** On 23 December 2026 files went from this site through the server and came back the same, by link and in a vault: [issue 277](https://github.com/SovereignWebsite/Issues__Send/issues/277). The tests at each release run against a copy of that server in memory.
- **Not audited.** That is true most of all for what is new: passphrases, keys of one person, and secrets. The crypto is the browser's Web Crypto API, used the same way send.sgraph.ai has since its first version; nobody outside the project has reviewed this site's use of it.
- **Not metadata-free.** Sizes, timing and counts are visible to the server, and the link is as private as the channel it travels by.
- **Not finished.** It is a beta. Nothing illegal, please.

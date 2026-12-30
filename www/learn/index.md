# How it works: your file is encrypted in your browser

> What happens to a file between the drop zone and the recipient, step by step, with what each party holds at every step.

*Source: <https://send.sgit.ai/learn/> · send.sgit.ai v0.2.65 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# How it works

*As a storyboard: [Send a file. Keep the key.](/storyboards/send-a-file/), nine panels, no cryptography required.*

*In pictures: [The letters are the message](/learn/letters/), how a card carries an encrypted message in its letters, and one to open.*

*Letters for one key: [What a letter is, and what it proves](/learn/what-a-letter-proves/).*

**New here?** [Your first five minutes](/learn/start/) goes step by step.

**Does something not work?** [When something goes wrong](/learn/problems/) has the words that you see, and what to do.

Four parties: **you**, in your browser; **the recipient**, in theirs; **the server**, which stores encrypted data; and **this site**, which serves pages and code and receives nothing. Here is what each holds at every step.

## Sending a file: three ways {#ways}

Your browser encrypts the file first, whichever way you choose. Then it goes:

| Way | Who keeps the encrypted file | You need | Up to |
|---|---|---|---|
| **In a picture** | whoever carries the picture. No server of ours gets anything | nothing | 20 MB |
| **Your own Google Drive**: [Why use Google Drive?](/learn/google-drive/) | your Drive, until you remove it. Google cannot read it | a Google account | 100 MB |
| **Through our server** | the server, until the end date. It cannot read it | an access key | under 4 MB |

**A file in a picture** is really in there: the small dots of the picture are the encrypted file. So send it as a file or a document. A chat that makes a photo of it makes it smaller, and then the file is lost.

## Through our server, step by step {#transfer}

| Step | Where it happens | You hold | The server holds |
|---|---|---|---|
| 1. You drop a file | your browser | the file | nothing |
| 2. The name is wrapped in front of the file in an envelope | your browser | file and name, as one buffer | nothing |
| 3. A fresh AES-256-GCM key is made and the buffer is encrypted | your browser | the key, the ciphertext | nothing |
| 4. The ciphertext is uploaded: create, upload, complete | your browser to the server | the key | the ciphertext, its size, the time, a hashed IP, a file type that is the same for every file |
| 5. A picture is drawn with the address of the file and its key. A link with both is made only when you ask for it | your browser | the picture | nothing |
| 6. You hand the picture over, by any channel | you to the recipient | the picture, and the key in your keys | the ciphertext |
| 7. The recipient opens it: download, decrypt, unwrap | their browser | | the ciphertext, and a download count |

The server could not read the file at any step, and never learned its name. [Security: what the server sees](/learn/security/) is the full list.

## Who can open it {#who}

You choose it on [the send page](/send/), for a file and for a secret. A secret goes in two pictures from [Share a secret](/secret/share/). You hand over a picture. A secret is in it, encrypted. For a file in Google Drive or on our server it holds the address of the encrypted file, and its key. A file in a picture is in there itself. After a file is sent you can still change this, and nothing is sent again.

**Or in two parts:** a link in one chat, with only the address of the file, and a picture with the key in another. Each of them alone opens nothing.
| Who | How the key is in the picture | What they need |
|---|---|---|
| Whoever has it | the key itself | the picture |
| Whoever has both pictures | the key is in a second picture | the two pictures, which you send in two different chats |
| One person, with their key | the key, encrypted to their public key | the picture, and the browser that has their private key |

- **Whoever has it** is the simplest. The chat or e-mail service that carries the picture can often open it too.
- **Two pictures** protect more, when they go in two different chats. In one chat, two protect no more than one.
- **One person** makes a key once, on [Keys](/keys/). It has two halves. The public half is a key that they give to everybody, as a picture. The private half is the only thing that opens it, and it stays in their browser. If they clear the browser and have no backup, what was encrypted for them stays encrypted.
- **Is it really their key?** Whoever can change the link that they sent you can put another key in it. So compare the fingerprint with them, on a call. It is short: `sha256:` and 16 letters and digits.
- **Who sent it?** Everybody who has somebody's public half can encrypt something for them. After you swapped keys with a person ("Swap keys with somebody" on [the home page](/)), what you send them is also signed with your key, and their page says from whom it is, and if they compared your key. When your browser cannot sign it, it says so, and it goes unsigned. Without a signature, nothing says who sent it.

## Sending a secret

A secret is short, so it fits in a picture. Your browser encrypts it, and draws a picture from the encrypted secret: the small coloured marks in the drawing are the secret, for example in the ring of Saturn, or in the wings of a butterfly. The picture itself says which colour means what, where to start and which way to go. You send the picture in any chat, with the plain address of the page that opens it. We get nothing and keep nothing. Whoever gets the picture can read it. So can the chat or e-mail service that carries it, unless the chat is end-to-end encrypted, and so can whoever has its backups. To keep it from them, send two pictures in two different chats, or encrypt it for one person with their key. **We never put a secret in a link.** A link stays in the history of a browser, and a chat may cut it. For somebody who cannot see a picture, and for an agent, the same is there as encrypted text to paste.

A picture from the send page has room for 1,500 bytes, about 1,500 plain letters. For more than that, send a file. Links with a secret in them that were made before 23 December 2026 still open, until their end date.

An access key for sending files can go in a picture too: [Give somebody an access key](/keys/access-card/). It is always encrypted, and our page asks before a browser keeps it.

Nobody can take a secret back. You can choose an end date, and our page refuses after it. It is checked with the clock of the device that opens it and with nothing else, so it is a help and not a guarantee.

## Sending into a vault instead

Steps 1 to 3 are the same, per file. Instead of one transfer, the files are committed into a vault: each file becomes an encrypted object, the folder listing is itself encrypted entry by entry, a commit points at the tree, and the whole thing is published with a compare-and-swap so that two devices never overwrite each other. The link carries the **read key**, derived one way from the vault key: it opens every file and every version, and can change nothing. The **vault key** stays in [your keys](/keys/). [Vaults and keys](/learn/vaults-and-keys/) has the rest.

## Ways to hand over

[Sending a password?](/secret/share/) Under “More choices”, pick a template and how long the page will open the picture.

| Form | Carries | Good for |
|---|---|---|
| The picture | the address and the key, or the file or secret itself | any chat. It is what the page gives you |
| A link with the key | `#id/key`, a 43-character random key | a link in a message; a QR code on a screen |
| A friendly token | `river-cloud-3847`: the id and the key both derive from it | opening what was sent before 23 December 2026. The Send page makes no new ones |
| A link with an encrypted key | `#id/s.…`: the key, encrypted to one person, or with a passphrase before v0.2.46 | when the link may be seen by others; [who can open it](#who) |
| A link and a key, separately | `#id` by one channel, the key by another | when one channel alone should not be enough |

[QR codes and friendly tokens](/learn/qr-codes/) explains the trade each makes.

## What runs where

The pages are this site's. The code that encrypts and decrypts is [api.send.sgit.ai](https://api.send.sgit.ai) v0.1.3, pinned by address, with a manifest of every file's hash copied into this repository and checked by the gate. The server is whichever SG/Send host you choose in [Settings](/settings/): the hosted one at `send.sgraph.ai`, your own, or [one in memory on your laptop](/use/#local).

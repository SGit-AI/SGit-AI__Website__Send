# The key card, version 2

Issues__Send #410. The card with which two people swap keys: "Here is my key. Send me yours", then "Answer with my key", then
messages that are encrypted for the other person and signed by the sender. The code is `website/assets/secret/key-card.mjs`; its tests
are `tests/test_key_card.mjs`, beside this file. Security reads this before a page uses it. Nothing here needs a server.

## The keys

| Key | Kind | As |
|---|---|---|
| The key that encrypts | RSA-OAEP 4096, SHA-256, exponent 65537 | the key of today, unchanged (send-keys.js, sgit) |
| The key that signs | ECDSA P-256, SHA-256; a signature is raw r‖s, 64 bytes | sgit's `generate_signing_key_pair` and `sign` |

A fingerprint is `sha256:` and the first 16 hex characters of SHA-256 of the key's SPKI DER, for both keys, as sgit writes them
(`compute_fingerprint`). The tests check this against a signature and a bundle made by sgit (`tests/sgit-signature.json`), and, when
sgit is installed, that `sgit pki verify` accepts a signature made here.

**One text to compare, for both keys:** SHA-256 of `"send.sgit.ai compare v2\n"`, the SPKI of the key that encrypts and the SPKI of the
key that signs; its first 16 bytes, as 32 hex characters in groups of four. Two people read it to each other once. Its 16 bytes are
also the card's **id**, which answers and signed records name.

**One number to compare after a swap, for the two of them** (security, on #410): SHA-256 of `"send.sgit.ai pair v1\n"`, then for each
card, the one with the smaller id first, the SPKI of its key that encrypts and the SPKI of its key that signs; its first 16 bytes (128
bits) as one decimal number, filled with zeros to 40 digits and shown in 8 groups of 5, nothing cut off. Digits, because people read it
aloud, and letters such as b, d and e are heard wrongly. 128 bits because somebody in the middle chooses both of his cards: 64 bits would
take him hours, and 96 are within reach of a determined person. Each side computes the ids and the number itself, from the keys that it
imported, never from an id or a text in a card or an answer.

**Why one number:** the text of one card is only on the other person's screen (Ben sees Ana's, Ana sees Ben's; his own is on no screen of
his), so reading one to each other proves one direction at most, and people do not know which to read. The number is the same on both
screens, and one comparison proves that **these two cards are each other's, with nobody in between**. A person in the middle, with a
card of his own towards each side, makes Ana and Ben see two different numbers (a test). It stands there only when both cards are held
(for the one who answers from "Answer with my key" on, for the asker when the answer is dropped), it replaces the text of one card
there, and only then is there an "It is the same" button. The number that came back in a signed message still means only "the keys
belong together".

## The card, version 2

In a picture's strip after the mark `card.` (version 1 cards, `to.`, keep working as they do). Big-endian.

| Bytes | Field |
|---|---|
| 1 | version: 2 |
| 1 | flags: bit 0, a mailbox follows. Other bits must be 0 |
| 2 | length of the key that encrypts, 500 to 600 |
| n | the key that encrypts, SPKI DER |
| 1 | kind of the key that signs: 1, ECDSA P-256. Other kinds are refused until a later version names them (Ed25519, for example) |
| 65 | the key that signs: an uncompressed P-256 point (its SPKI is a fixed prefix and these bytes) |
| 4 | made: seconds since 1970, UTC |
| 1 + n | the name that its owner calls themselves: 1 to 64 bytes of UTF-8, NFC, no control and no direction characters |
| 1 + n | the mailbox, if flag 0: 1 to 150 printable ASCII characters. Opaque here |
| 64 | a signature by the key that signs, over `"send.sgit.ai card v2\n"` and every byte before it |

About 700 bytes, 851 with the longest mailbox. At most 1,100.

**Reading one** (every card is hostile; the first check that fails refuses all of it, with a sentence): the size; the version (a newer
one says "made by a newer page"); the flags; every length against what is left; the kind of the signing key; the name (UTF-8, NFC,
the characters above); the mailbox; a date at most two days ahead of this device's clock; the key that encrypts imports as RSA-OAEP
4096 with exponent 65537; the key that signs imports as P-256; then the signature.

## What a page may believe

The self-signature covers **both** public keys, the name, the date and the mailbox. So nobody can put their signing key beside
another person's key that encrypts, or change the name, without the card being refused.

**The opposite** (the first thing to ask): Mal makes a card with **Ana's** key that encrypts and **Mal's** key that signs, names it
"Ana", and signs it well. The card is valid, and wrong. The key that encrypts cannot sign (RSA-OAEP is not used to sign, and the kept
key cannot be taken out to try), so a card alone cannot prove that its two keys belong to one person. What stops it:

1. **The text to compare is over both keys.** Mal's card has another text than Ana's, though it holds Ana's key that encrypts. Two
   people who compared on a call are sure at once.
2. **A round trip proves it without a call.** "Answer with my key" puts a fresh 16-byte number inside the answer, which is
   encrypted for the card's key that encrypts. The first signed message from that card has to give the number back (`echo`). Only
   whoever opens what is encrypted for the card's key can know it; only whoever has its signing key can sign. When both are the
   same person, the number comes back. To Mal's card the answer goes to Ana's key: Mal cannot read the number, and Ana does not sign
   with Mal's key. Every signed message carries a new number (`ask`) for the other side, so the other direction is proved the same way.
3. **Two states, never one** (security, round 50):
   - **The keys belong together:** the number came back. It proves that one party holds both halves of the card. It does **not**
     prove that party is Ana: somebody in the middle of both chats, with cards of his own in both directions, passes the round trip.
   - **Compared:** the two people read the text to compare to each other, on a call or in person. Only this shows a person in the
     middle.

   "From Ana" always says which of the two stands behind it, and the first never looks like the second. Before either: "calls
   themselves Ana, not confirmed yet", and signed messages say "signed by an unconfirmed key". A name comes only from the contact,
   never from a card or a message (security on #400).

### Rules for the pages (security, round 50)

- A card that was not compared always shows the text to compare and "calls themselves"; it is never merged into an existing
  contact without the large warning. Another card with the same name is a warning, large, and never a new contact on its own.
- Once a contact has a card of version 2, a card of version 1 with the same name is a warning, and a message from them without a
  record is "not signed".
- Keep the numbers (`ask`) and the hashes of the records seen for each contact, and flag a repeat. Tell a repeat by the record's
  body (`hash` from `readRecord`), never by its signature: an ECDSA signature can be made again for the same body.
- Check the record's time: one far in the future, or older than the last one seen from that contact, is flagged.
- Never fetch from or write to a mailbox on a card unasked.
- "Compared" belongs to a card, not to a contact: the contact keeps the id of the card that was compared (`comparedCard`), and a page says
  "compared" only for that card. A comparison made with a version 1 key alone says something about the key that encrypts, never about a
  key that signs. Another card for the same contact takes the place of the old one only by a press of its own, and nothing of before
  goes with it.

How much one trusts the first swap stays what #410 says: as much as the chat it came through. Comparing the text is the offer for
those who need more.

## "Answer with my key"

In a picture's strip after the mark `answer.`. It is the other person's card, encrypted for the one who asked, with the encryption
that exists (send-crypto.js: RSA-OAEP wraps a random AES-256-GCM key, as a secret for one person does).

| Bytes | Field |
|---|---|
| 1 | answer version: 1 |
| 8 | for whom: the first 8 bytes of SHA-256 of the SPKI of the asker's key that encrypts (readable before anything is opened) |
| 512 | the AES key, wrapped with RSA-OAEP for that key |
| rest | AES-GCM (IV, ciphertext, tag), with `"send.sgit.ai answer v1\n"` and the 9 bytes above as its label, of: the asker's card id (16), the number (16), the card of the one who answers |

"For whom" stands in the open on purpose, as a convenience: a page can say "made for another key" before it unwraps anything. It names the asker's key (its first 8 bytes of SHA-256) to whoever has the asker's card, in a group chat for example; it says nothing to anybody else.

About 1,290 bytes; with the longest mailbox it still fits the 1,500 of a picture. Opening: version; "for whom" against my own key
(else "made for another key", before anything is opened); unwrap and open; the card id inside against mine (an answer for another
card with my key that encrypts is refused too); then the card inside is read as above. The asker keeps the number with the new
contact, and gives it back in the first signed message.

## A signed message: the record

As security wrote on #400: a small record, **signed first and then encrypted together with what it signs**, so that nobody can pass a
signed message on to a third person as if it had been meant for them, and nobody outside sees who signed. How the record travels with
a secret or a file (beside them, inside what is encrypted) is the next step, with the envelope; this is the record itself.

| Bytes | Field |
|---|---|
| 1 | record version: 1 |
| 1 | what it is for: 1 secret, 2 file, 3 text |
| 4 | time: seconds since 1970, UTC |
| 16 | the signer's card id |
| 16 | the card id of the one it is for |
| 32 | SHA-256 of the content |
| 16 | echo: the number from their answer or their last message, or zeros |
| 16 | ask: a fresh number for their next message |
| 1 + n | the name of the file, at most 255 bytes: a stranger's text |
| 1 + n | its kind, at most 100 bytes |
| 64 | a signature by the signer's key that signs, over `"send.sgit.ai signed v1\n"` and every byte before it |

Reading one: the size; the version; the signature with the key that signs **of the contact it claims to come from**; what it is for;
the signer's id is that contact's; the id it is for is mine (else "meant for somebody else"); the hash is the content's (else "not
what came with it"); the two texts. A missing or wrong signature is "not signed".

## The private halves

**The way of today, for the key that encrypts** (mykey.js, keystore.js): the key pair is made extractable, in the page's memory only;
its private half goes into the backup (`send.keys.backupKey`: a PEM, sealed with eight words by `seal()`, saved as a file); then the
same key is kept in IndexedDB as a CryptoKey that cannot be taken out (`myKeys.put` refuses an extractable one), and the extractable
copy is let go. There is no other way out of the browser.

**The key that signs does exactly the same**, beside it: `makeSigningKey()` is extractable only while the backup is made;
`backupSigningKey()` seals `p256.` and its PKCS#8 DER in base64url with the same `seal()` and the same eight words, with the template `signing-key`, as a
second `s.…` block in the same backup file; it is then kept in the same entry of the store as `signingKey`, not extractable, with its
public half beside it (as the public text of the key that encrypts is kept). `restoreSigningKey()` brings it back not extractable.
When the person's own Google Drive keeps a backup (#74, #407), it keeps this file as it is: no new way out.

**The backup signs in your name.** Whoever has the backup file and its words can sign as you, not only open what is encrypted for
you. The page says so where the backup is made. **Later:** a signed "retired" record, made with the old signing key, that tells the
contacts to stop believing that key (to write down when a key is lost or replaced; not in this version).

**People who have a key already** have no key that signs. It is made at their first card of version 2: the key that encrypts stays the
same, so everything encrypted for them still opens. Their old backup does not hold the new half, so the page says so once, at that
moment, and offers a backup of the signing key alone (the only moment it can be made, as with the key that encrypts today). A lost
key that signs costs no secret: a new one makes a new card, and the contacts see "another key, the same name", and confirm again.

## The page (Issues__Send #410, step 3)

- **"Swap keys with somebody"** is one line in the box that sends, on its first screen only (`assets/app/swap.js`, loaded when it is
  pressed). The key is made at once, with a made-up name of two words; the field "Your name" makes a new card as one types. With
  Google signed in, its name is offered with one press, never put on by itself.
- **A card given to the box** shows "Calls themselves Ana, not compared yet", the text to compare, and one button, "Answer with my
  key". **An answer given to the box** shows the same for the one who answered, and one press keeps them and chooses them for the next
  message. A contact from a card keeps the card, the numbers of the round trip and the hashes of the records seen (`keystore.js`);
  /contacts/ shows its text to compare over both keys, and "not compared yet" until they compared.
- **A secret for such a contact is signed** (`assets/app/signed.js`): seal() locks `<record, base64url>\n<template>\n<secret>` with the
  template `signed`, and the record signs the template and the secret. /open/ says "From Ana, compared." or "From somebody who calls
  themselves Ana, not compared yet."; the number that came back is said only under "What this means". The record takes about 250
  characters of the 1,500 that a picture holds. A file is signed too: its record is the 4th line of the file picture (file-card.mjs v2), and of the key picture when it goes as a link and a picture; /open/ checks it after the download.
- **A card of version 1** (the picture of a public key that people sent before) gets "Answer with my key" too. It has no id, so the
  answer names 16 zero bytes in its place; "for whom" in the open still binds it to the owner's key, and `openAnswer` accepts the zeros.
- **The backup comes after the first swap**, in the same tab, while the page still holds the private halves in a form that can be
  written down: "A key can be lost without a backup." and "Save a backup" (both blocks, one set of eight words, and the sentence that the
  file and the words can open and sign in your name). /keys/ says that a key has no backup yet. A key whose tab was closed before its
  backup cannot get one later, as today.

## A signed file (Issues__Send #410, after the swap)

- **Where the record goes:** in the key of the file, which is already encrypted for that one person (`file-card.mjs`). Version 2 adds a
  fourth line, the record in base64url; without a record the key stays version 1, so files and pictures of before keep opening, and the
  pages of today open every unsigned file as they did. A page of today refuses a version 2 key with "made by a newer page". The way with
  a link and a separate picture of the key does not carry a record yet, and no page says that such a file is signed.
- **What it signs:** SHA-256 of the encrypted file as it is stored (at Send or in Google Drive), its name and its kind, for whom, and the
  two numbers (`signed.js` `fileRecord`, by `hand-over.js`; the picture waits for the record, so none goes out unsigned by a race).
- **What the one who stores it could learn:** the record names a hash of what is stored, so whoever stores the file (Google, our server)
  and later saw the record could tie the two together. The record is inside what is encrypted for the person, so they do not see it.
- **Opening it** (`open-file.js`, `signed.js` `checkFile`): after the download the hash of what came, and after it is opened its name, are
  checked against the record. Two cases stay apart, in words and in tests:
  - **No record:** the file opens as before, with nothing said. The page cannot say "Not signed" here, because without a record it does
    not know who sent it.
  - **A record that does not fit** (another file, another name, another signer or person): the file is **not shown**, with a sentence of
    its own, code `ESIGNED`: "This file is not shown. … Something was changed on its way: ask the sender for it again."
  - A record from a key that is not in the contacts: the file is shown, with "Signed by a key that is not in your contacts."
  - Otherwise "From Ana, compared." or "From somebody who calls themselves Ana, not compared yet.", repeats and odd times flagged, as for a
    secret.

## Limits

A card at most 1,100 bytes, an answer at most 1,500 (with its mark), a record at most 600. A name at most 64 bytes, a mailbox at
most 150 characters, the name of a file at most 255 bytes, a kind at most 100. A date at most two days ahead.

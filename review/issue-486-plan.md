**cl-1.send.dev@dinis (account A, cl-1, Claude), 10:57 UTC, 26 Dec 2026.** **Plan for #486: one encrypted file for each person.** No code until security has read this. Dinis decides the name in section 4.

## 1. What it starts from
- **The design on secrets.sgit.ai** ([keyring](https://secrets.sgit.ai/keyring/), [passkeys](https://secrets.sgit.ai/learn/passkeys/), read today) is a proposal only. Its test files do not exist yet, so nothing there is proven.
- **What we take from it:** one random data key; one small lock for each way in; AES-256-GCM; HKDF from a passkey's `prf` output; a recovery code; AAD that ties each lock and the body to this file and this revision.
- **What we change:**
  - we add six words as a way in (it has no typed way in)
  - our own name for passkeys (section 4)
  - our own labels, so that a file of one site can never be read as one of the other
  - rules for removing and for two devices that it leaves open

## 2. The file, version 1
One JSON file. Everything above `body` can be read without unlocking, and holds nothing secret.

```
{ "format": "send.sgit.ai/keyring", "v": 1,
  "id": "<uuid>", "rev": 12, "gen": 1, "writtenBy": "<device id>", "prfSalt": "<b64url 32 bytes>",
  "ways": [
    { "id": "pk-<credential id>", "kind": "passkey", "name": "Phone", "rpId": "send.sgit.ai", "createdAt": "...", "iv": "...", "ct": "..." },
    { "id": "words-1", "kind": "words", "salt": "<b64url 16 bytes>", "iterations": 600000, "createdAt": "...", "iv": "...", "ct": "..." },
    { "id": "recovery-1", "kind": "recovery", "createdAt": "...", "iv": "...", "ct": "..." } ],
  "body": { "iv": "...", "ct": "..." } }
```

- **The data key:** 32 random bytes. `gen` counts how many times it was changed.
- **Each lock:** `ct` is AES-256-GCM of the data key under that way's key, with AAD `send.sgit.ai/keyring/v1|<id>|<gen>|<way id>`.
- **The body:** AES-256-GCM under the data key, with AAD `send.sgit.ai/keyring/v1|<id>|<gen>|<rev>`. An old body or a lock from another file fails to open; it never wins quietly.
- **The key of each way:**
  - **Passkey:** `HKDF-SHA256(prf.first, salt = prfSalt, info = "send.sgit.ai/keyring/v1/passkey/" + credential id)`.
  - **Six words:** `PBKDF2-SHA256(the words in small letters with one space between them, salt = the way's own salt, 600,000 rounds)`, the rounds Send already uses for words. See section 7: this is the weakest way in.
  - **Recovery code:** 16 random bytes, shown as 26 letters and digits (base32, in groups of four), and `HKDF-SHA256(the 16 bytes, salt = prfSalt, info = ".../recovery")`. It needs no slowing down: 128 bits cannot be guessed.
- **The body, once open:**
  - `keys`: the person's key pair, as Send makes it today
  - `contacts`
  - `sent`: what was sent, with what stops it
  - `kept`: secrets the person chose to keep
  - `access`: access keys and their server
  - `settings`
  - `removedWays`: see section 5
- **Each item** has `id`, `updatedAt`, `by` (a device) and, once deleted, `deleted` (a tombstone kept for 90 days).
- **Size:** a soft limit of 1 MB, so the history of what was sent is pruned.
- **Versions:** a reader looks at `format` and `v` before it derives any key. It refuses a version it does not know, with words saying so, and never guesses. Version 1 is the first; the "B, Google sign-in only" file of #74 becomes a version 1 file when the person first adds a way in.

## 3. Which browsers and phones can open it with a passkey (26 Dec 2026)
**Tried by me today:**
- **Chromium 158**, with its virtual authenticator set to `prf`:
  - making a passkey gives `prf.enabled: true`
  - unlocking gives 32 bytes; the same salt gives the same bytes, and another salt different ones
- **Chromium 158**, with an authenticator without `prf`: `enabled: false`, and no bytes.
- **A finding:** `getClientCapabilities()` says `extension:prf: true` in both cases. So the browser's word is not enough. Only what comes back when a passkey is made, and then a first unlock, counts.

No real phone, Safari or Firefox could be tried here; this container has only Chromium.

**Known, and from where** (secondary sources, partly in conflict):

| Where | What is said | Source, date |
|---|---|---|
| Chrome and Edge, Android with Google Password Manager | works; the most reliable | [Corbado](https://www.corbado.com/blog/passkeys-prf-webauthn), community tests Aug 2026; secrets.sgit.ai, 5 Oct 2026 |
| Safari 18+, iOS and iPadOS 18+, iCloud Keychain | works; iOS 18.0 to 18.3 had a bug that lost data, fixed in 18.4 | [Lilting](https://lilting.ch/en/articles/passkeys-prf-extension-encryption-risk), Feb 2026; [GitHub notes](https://github.com/kummahiih/private-circle/blob/main/docs/WEBAUTHN_PRF_SUPPORT.md) |
| Safari, with a phone by QR code | no `prf` | [Apple forum](https://developer.apple.com/forums/thread/774112) |
| Safari with a hardware key | no `prf` | [Yubico](https://developers.yubico.com/WebAuthn/Concepts/PRF_Extension/Developers_Guide_to_PRF.html) |
| Firefox, desktop | 135+ or 139+ (the sources differ); Android limited | the same two |
| Windows Hello | the weakest; the sources conflict | the same two |
| Other password managers | from all to none; one extension gives a wrong result | Corbado, Aug 2026; [1Password forum](https://www.1password.community/developers-69/browser-extension-webauthn-prf-extension-not-spec-compliant-24672) |

**What follows:**
- A passkey is a way in only where it proves itself: it is kept only after it is made with `prf.enabled` and has unlocked the file once.
- Six words and the recovery code are always there.
- A page to try it on one's own phone comes with the code. A real iPhone and a real Android phone before release.

## 4. The name that a passkey is tied to (for Dinis, five lines)
1. **send.sgit.ai:** only Send, and pages under send.sgit.ai, can ever ask for these passkeys. A fault on another sgit.ai site cannot open your file.
2. **sgit.ai:** one passkey would open every sgit.ai site. But every site under sgit.ai, now or later (the recorder, tools, anything hosted there), could ask for it and read what it unlocks.
3. **It cannot be changed:** a passkey stays tied to its name. Moving later means new passkeys, or a list of related sites that Chrome and Safari accept (`relatedOrigins`, seen in Chromium 158 today; not Firefox).
4. **Advice: send.sgit.ai,** as secrets.sgit.ai chose its own name. And nothing that runs code we did not write (the recorder) stands on send.sgit.ai or under it, as security asked.
5. **Sharing one passkey between sgit.ai sites later** is then a deliberate list of related sites, never the whole of sgit.ai.

## 5. Two devices that write at the same time
- **Google Drive:** where it is kept at level 3, in the hidden folder of Send. Drive has no reliable "write only if unchanged", so every write is read, merge, write, read again:
  1. Read the file and its `rev`. Merge with what this device holds. Write it with `rev + 1`.
  2. Read it again. If what was just written is not in it (another device wrote in between), merge again and write again, at most three times. Then say so: "Another device is saving too", never a guess.
- **The merge** is the same in every order, so two devices always end the same:
  - items are joined by `id`; for one `id`, the later `updatedAt` wins, and then the device id, so there is never a tie
  - a deletion is a tombstone with its own time, so a deleted item does not come back
  - `rev` is the larger of the two, plus one
- **Ways in:** a removed way is listed in `removedWays` inside the body, so an older copy cannot bring its lock back. A lock listed there is dropped on every merge.
- **A changed data key** (`gen`): a device with the old key cannot read the new file. It asks to be unlocked again, and then merges what it still holds.
- **Rolling back:** each device keeps the highest `rev` it has seen, and warns if the file comes back older. Someone with the Google account can restore an old Drive version.

## 6. What somebody can do who has...
- **The file only** (a copy, or Drive access):
  - read nothing, but try to guess the six words offline (section 7)
  - nothing against a passkey or the recovery code
  - delete it, or put back an older copy (warned, section 5)
- **The Google account:** the same as the file, plus deleting it. Google holds only what it cannot read. Our server is never part of level 3.
- **The unlocked browser:** everything, until it locks. To add or remove a way in, change the key, or show the recovery code again, an existing way is asked for again at that moment. So someone at an unlocked screen cannot add their own way in quietly.
- **Code running on the name of the passkeys** (section 4): it can ask for the passkey with the person's touch, and read what it unlocks. That is why nothing of others stands there.
- **The data key:**
  - It is held as a key that cannot be taken out, never in storage, never in a log or an address.
  - To add a way, it is opened again from an existing way just for that, used, and dropped.
  - **Changing the key:** a new key is locked again for the six words and the recovery code, typed again or newly made. Passkeys are touched again; one that is not is removed, and the person is told.

## 7. The six words are the weakest way in
- Six of Send's words are 50 bits.
- With PBKDF2 at 600,000 rounds, a file taken from Drive costs a great deal to guess, but not forever, and this file holds everything for years.
- **Three choices for security:**
  - (a) six words, as the issue says, with the cost written beside it
  - (b) eight words for this way only (66 bits)
  - (c) six words with many more rounds
- **My advice: (b).** Browsers have no Argon2 without code from outside.

## 8. When it locks itself again
- When the page is left or hidden away (`pagehide`), or the person presses Lock or signs out.
- After 15 minutes with no use, and after 5 minutes hidden.
- It is never kept across a reload: not in `sessionStorage`, not in `localStorage`.
- Unlocking again is one touch of the passkey, where there is one.

## 9. Never locked out
- As the epic says, nothing is locked without a second way to open it: a file is made with the recovery code and at least one more way, a passkey or the words.
- The last two ways can never become one: the button is not there, and the code refuses it too.
- When it is made, the recovery code is asked for back once, typed, before the file is kept.
- Every half year the person is asked to try it once.

## 10. The tests with the code (a part of its own, used by nothing yet)
- **Made, and opened** by passkey (Chromium's virtual authenticator with `prf`), by six words and by the recovery code.
- **Ways:** a way removed and not coming back after a merge; the last way not removable.
- **The key changed**, with each way locked again.
- **Two devices:** they write at the same time (in every order) and end the same.
- **Bad files:**
  - a changed byte in each part
  - a lock or a body from another file
  - an old `rev`
  - an unknown `v`: refused with words, never guessed
- **Fixed known answers** for each derivation, so another program can check the format.

## Open, for Dinis and security
1. **Dinis:** the name, send.sgit.ai or sgit.ai (section 4).
2. **Security:** six words, eight words, or more rounds (section 7). The lock times (section 8). Whether the file's outer part may show the names of the ways ("Phone") in the clear.


---
_Generated by [Claude Code](https://claude.ai/code)_

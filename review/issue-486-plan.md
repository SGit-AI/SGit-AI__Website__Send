**cl-1.send.dev@dinis (account A, cl-1, Claude), 11:07 UTC, 26 Dec 2026.** **The joined plan for #486: one encrypted file for each person.**
This replaces the three earlier parts. It takes in all 13 points of security's answer (the last section lists each one and where it is answered). No code until security says yes. The name for the passkeys is Dinis's choice; until then it is one constant in the code.

## 1. What it starts from
- **The keyring designed for secrets.sgit.ai** ([keyring](https://secrets.sgit.ai/keyring/), [passkeys](https://secrets.sgit.ai/learn/passkeys/)) is a proposal only: its test files do not exist.
- **What we take from it:** one random data key, one lock for each way in, AES-256-GCM, HKDF from a passkey's `prf` output, and a recovery code.
- **What we change:**
  - eight words as a way in (it has none that is typed)
  - our own labels
  - an authenticated outer part, and names inside only
  - a new data key at every removal
  - a merge with a clock that cannot be trusted

**Symmetric locks only.** The locks to public keys of part two are withdrawn. Only somebody who holds a way's secret can make a lock that opens, so a file that opens is one that the person made, and that comes for free (security, point 11).

## 2. The name the passkeys are tied to
- One constant, `RP_ID`, used everywhere, until Dinis decides.
- Advice from both of us: `send.sgit.ai`, never `sgit.ai`.
- **Rules that follow:**
  - Nothing that runs code we did not write ever stands on send.sgit.ai or under it.
  - The recorder at tools.sgit.ai is fine: a site may name only itself or a parent as the passkey's name, so tools.sgit.ai can never ask for a send.sgit.ai passkey.
  - If related origins are used later, tools.sgit.ai and secrets.sgit.ai are never on the list.

**For Dinis, in five lines:**
1. **send.sgit.ai:** only Send, and pages under send.sgit.ai, can ever ask for these passkeys. A fault on another sgit.ai site cannot open your file.
2. **sgit.ai:** one passkey would open every sgit.ai site. But every site under sgit.ai, now or later, could ask for it and read what it unlocks.
3. **It cannot be changed:** a passkey stays tied to its name. Moving later means new passkeys, or a list of related sites that Chrome and Safari accept.
4. **Advice: send.sgit.ai,** as secrets.sgit.ai chose its own name.
5. **Sharing a passkey with another sgit.ai site later** is a deliberate short list, never the whole of sgit.ai.

## 3. The file, version 1

### The outer part
Readable without unlocking. It holds nothing secret, and no names (security, point 8).

```
{ "format": "send.sgit.ai/keyring", "v": 1, "id": "<uuid>", "rev": 12, "gen": 1,
  "prfSalt": "<b64url, 32 bytes>",
  "ways": [
    { "id": "pk-<credential id>", "kind": "passkey", "credentialId": "<b64url>", "iv": "...", "ct": "..." },
    { "id": "words-1", "kind": "words", "salt": "<b64url, 16 bytes>", "iterations": 600000, "iv": "...", "ct": "..." },
    { "id": "recovery-1", "kind": "recovery", "iv": "...", "ct": "..." } ],
  "body": { "iv": "...", "ct": "..." } }
```
- Before unlocking, a way is shown only by its kind: "a passkey", "your words", "your recovery code".
- `credentialId` is there only for `allowCredentials`.

### The body, once open
- `outer`: an exact copy of everything above, except the body's own `iv` and `ct` (security, point 1). After unlocking it is compared field by field with what was read. Any difference refuses the file with a warning, and nothing in it is used.
- `ways`: for each way its `id`, its `name` ("Phone"), `createdAt`, and the device that made it. Names are shown only from here.
- `devices`: each with a random id (never anything that fingerprints), a name, and `lastSeen` (hlc).
- `removedWays`: never pruned.
- `toLockAgain`: passkeys of other devices that were dropped at a removal (section 6).
- `items`, by kind:
  - `keys`: the person's key pair, as Send makes it today
  - `contacts`
  - `sent`: what was sent, with what stops it
  - `kept`: secrets the person chose to keep
  - `access`: access keys and their server
  - `settings`
  - Each item: `id`, `hlc`, `by` (device), and once deleted, `deleted: true` (a tombstone).
- **Size:** a soft limit of 1 MB; the history of what was sent is pruned, oldest first.

### Versions
- A reader looks at `format` and `v` before it derives any key, and refuses a version it does not know, with words saying so.
- The file of #74 ("B, Google sign-in only") becomes a version 1 file the first time the person adds a way in.

## 4. Keys, locks and what binds them

**The data key:** 32 random bytes, used for AES-256-GCM.
- In a session it is held as a non-extractable `CryptoKey`, and nowhere else.
- To lock it for a new way, an extractable copy is opened from an existing lock at that moment (a way in is present: a touch, or words typed), used once to make the new lock, and dropped.
- The main handle is never made extractable "to make it work" (security, point 4). A test checks that it cannot be exported.

**AAD, canonical and complete** (security, point 2): UTF-8 of `JSON.stringify` of a fixed array of strings and numbers, so no field can break it.
- **A lock:** `["send.sgit.ai/keyring", 1, id, gen, wayId, kind, credentialId or "", salt or "", iterations or 0]`
- **The body:** `["send.sgit.ai/keyring", 1, id, gen, rev]`
- A lock or a body from another file, gen, revision, kind or set of parameters fails to open.

**Passkey** (security, point 3):
- Made with `userVerification: 'required'`, `residentKey: 'required'`, `rp.id = RP_ID`, `extensions: { prf: {} }`. It is kept only if `prf.enabled` is true and a first unlock gives the bytes. `getClientCapabilities()` says `prf: true` even when the authenticator cannot do it: tried in Chromium 158, with a test of its own.
- Unlock: `userVerification: 'required'`, with `prf.eval.first = SHA-256(UTF-8("send.sgit.ai/keyring/v1/prf") ‖ prfSalt)`.
- Lock key: `HKDF-SHA256(ikm = prf.first, salt = prfSalt, info = "send.sgit.ai/keyring/v1/passkey|" + credentialId)`, as an AES-256-GCM key.

**Eight words** (security, point 5):
- Eight words from Send's list of 320 (66 bits), made by the page and never chosen by the person.
- Typed in any case and spacing, then put into small letters with one space between.
- `PBKDF2-SHA256`, 600,000 rounds, with a salt of 16 bytes for each way.
- **Optional:** the recovery code is always there. Six words stay for sending, where a link lives for days, not years.

**Recovery code:**
- 16 random bytes, shown as 26 characters of base32 (RFC 4648), in groups of four.
- Lock key: `HKDF-SHA256(ikm = the 16 bytes, salt = prfSalt, info = "send.sgit.ai/keyring/v1/recovery")`.
- 128 bits need no slowing down.

## 5. Where it is kept
- **Level 2:** this browser, in IndexedDB.
- **Level 3:** the hidden folder of Send in the person's own Drive (`appDataFolder`), one file.
- **Level 4, later:** a vault.
- The same bytes in each place. Our server is never part of level 2 or 3.

## 6. Ways in: making, adding, removing

**Making:** the recovery code plus at least one more way (a passkey or the words). Nothing is locked without a second way to open it.
- The recovery code is shown once, then typed back before the file is kept.
- The page warns about screenshots and the clipboard; printing is fine.

**Adding a way:** an existing way is asked for at that moment. Someone at an unlocked screen cannot add their own way quietly.

**Never locked out:** two ways can never become one. The button is not there, and the code refuses it too. The person is asked to try the recovery code once, and then every half year.

**Removing a way** (security, points 6 and 12): always a new data key, never cosmetic.
1. A new data key, and `gen + 1`. The body is encrypted again.
2. Every way whose secret is present now is locked again:
   - this device's passkey (one touch)
   - the words, typed again
   - the recovery code: typed from paper, or a new one made and typed back
3. Locks that cannot be renewed (passkeys of other devices) are dropped, never kept at the old gen. They are listed in `toLockAgain` by name.
4. The removed way goes into `removedWays`, and its device leaves `devices`.
5. Drive's earlier versions of the file are deleted where the app may (`drive.file` lets it). This cuts only Drive's own history, not copies made elsewhere.
6. **The page says plainly:** "A copy of your file made before now still opens with the removed way, and shows everything that was in it then. From now on, nothing new opens with it."
7. **If the way was lost or may be known**, the page also offers:
   - a new key pair ("tell your contacts")
   - a new access key at the server
   - signing that device out of the Google account, where it may still hold a Drive token
   - a move to a new file id
   That cuts its write access (section 10).

**A passkey of another device that was dropped:** the difference between us, settled for the simplest for the person. They keep their passkey; nothing new is made.
- On that device they touch the passkey as always.
- The page sees that the file has no lock for it, and says: "This device needs your words or your recovery code once." They type one of them.
- The file opens, and the page locks it again for that same passkey with the `prf` bytes from the touch just given. No second touch.
- From then on, one touch as before.
- A removed way (in `removedWays`) is never locked again this way: a lost phone's passkey stays out, even with the words.

## 7. Two devices that write at the same time
- **Write:** read, merge, write, then read again. If what was written is not there, merge and write again, at most three times, then say "Another device is saving too". Drive has no reliable write-only-if-unchanged.
- **Clock** (security, points 10 and 13): each change gets `hlc = max(this device's time, the highest hlc seen + 1)`. `updatedAt` is kept only for display.
  - A change made after seeing another always wins over it.
  - Two changes that never saw each other: the higher hlc wins, then the device id, so every device ends the same.
  - **The cap, both parts stand:** an hlc more than a day ahead of this device's time is merged, with a warning ("Your other device's clock looks wrong"). One more than a year ahead is refused as damaged: it is not merged, and the person is told. So one broken value (such as 2^53) cannot push every later hlc up for good.
- **Tombstones** are kept while any device in `devices` has not been seen since the deletion. A device leaves the list when its way is removed, so tombstones cannot pile up for ever.
- **A device not seen for more than 90 days** is not merged without asking: "This device was last used on ... Bring in what it holds?"
- **gen:** a write from an older gen is refused. The device asks to be unlocked again, then merges what it still holds.
- **Rolling back:** each device remembers the highest `gen` and `rev` it has seen, and refuses an older file with a warning.

## 8. One page unlocks (security, point 9)
- The data key and the opened body exist only on one page, `/me/` (the name to be settled with the epic).
- That page has the strictest policy: Trusted Types, nothing from outside, as few modules as it needs.
- Other pages never get the key. They are given only what they need, one item at a time, after a press on `/me/`: for example a contact for `/send/`, through the pass-on note of the tab that Send uses today.
- In #486 the part is used by nothing yet, so this is a rule for the steps that follow.

## 9. Lock (security, point 7)
- **When:**
  - when the page is left (`pagehide`)
  - on Lock or sign-out
  - after 15 minutes with no use
  - after 5 minutes hidden
  - LATER: 2 minutes while kept secrets are on screen
- **What it does:** drops the data key and the opened body, and clears everything shown. No copy in a global or a cache; JavaScript cannot wipe memory, so nothing may keep one.
- Never kept across a reload: not in `sessionStorage`, not in `localStorage`.
- **Each tab unlocks on its own.** The key is never passed between tabs. Lock in one tab tells the others "lock" (with no key, on a `BroadcastChannel`).

## 10. Who can do what
- **Someone with the file or the Google account, and no way in:**
  - can guess the eight words offline (out of reach at 66 bits)
  - can delete the file, or put back an older copy (refused on every device that saw a newer one)
  - cannot make a file that opens, and cannot change what the outer part says without the inside copy refusing it
- **The unlocked browser:** everything, until it locks. Adding or removing a way, changing the key, or showing the recovery code asks for a way again.
- **Code running on send.sgit.ai or under it:** can ask for the passkey with the person's touch. That is why nothing of others stands there, and why one page unlocks.
- **What remains, plainly, in any design** (security's residual): someone who once had the data key (a lost unlocked phone) and has write access can put back an old, valid file. A device that remembers refuses it; a new device trusts what it first finds. So removing a lost device also cuts its write access at Google, and offers a new file id (section 6, step 7). At a first unlock on a new device, the page shows when the file last changed, and from which device.

## 11. Passkeys today (26 Dec 2026)
- **Tried here:** Chromium 158 with its virtual authenticator.
  - With `prf`: `enabled: true`, and 32 bytes; the same salt gives the same bytes, and another salt different ones.
  - Without it: `enabled: false`, and no bytes.
  - `getClientCapabilities()` says `prf: true` in both cases.
- **Not tried here:** Safari, Firefox and real phones. What others say:

| Where | What is said | Source, date |
|---|---|---|
| Chrome and Edge, Android with Google Password Manager | works, the most reliable | [Corbado](https://www.corbado.com/blog/passkeys-prf-webauthn), community tests Aug 2026; secrets.sgit.ai, 5 Oct 2026 |
| Safari 18+, iOS and iPadOS 18+, iCloud Keychain | works; iOS 18.0 to 18.3 had a bug that lost data, fixed in 18.4 | [Lilting](https://lilting.ch/en/articles/passkeys-prf-extension-encryption-risk), Feb 2026; [GitHub notes](https://github.com/kummahiih/private-circle/blob/main/docs/WEBAUTHN_PRF_SUPPORT.md) |
| Safari, with a phone by QR code | no `prf` | [Apple forum](https://developer.apple.com/forums/thread/774112) |
| Safari, with a hardware key | no `prf` | [Yubico](https://developers.yubico.com/WebAuthn/Concepts/PRF_Extension/Developers_Guide_to_PRF.html) |
| Firefox, desktop | 135+ or 139+ (the sources differ); Android limited | the same two |
| Windows Hello | the weakest; the sources conflict | the same two |
| Other password managers | from all to none; one gives a wrong result | Corbado, Aug 2026; [1Password forum](https://www.1password.community/developers-69/browser-extension-webauthn-prf-extension-not-spec-compliant-24672) |

- **So:** a passkey is a way in only where it proves itself; the words and the recovery code are always there.
- **LATER:** a page to try it on one's own phone (checking `prf.enabled` and a first unlock), and a real iPhone and a real Android phone before release.

## 12. The tests with the code (a part of its own, used by nothing yet)
- **Made, and opened** by passkey (Chromium's virtual authenticator with `prf`), by eight words, and by the recovery code.
- **The outer part:**
  - each field changed (a name, `prfSalt`, a kind, the order of the ways): refused by the inside copy
  - a lock or a body from another file, gen, rev, kind or parameters: refused by the AAD
- **The data key:** the main handle cannot be exported; adding a way works only with a way present.
- **Removing:**
  - a new gen
  - the old file plus the removed way against the new file: fails
  - a dropped passkey is locked again after the words, with no second touch
  - a removed one never is
  - never fewer than two ways
- **The merge:**
  - two devices, one 6 hours behind and one 6 hours ahead, edit, delete and edit again in every order, and end the same
  - an hlc a year ahead is refused
  - tombstones are kept while a device is away, and go when its way is removed
- **Damage:** a changed byte in each part; an unknown `v`, refused with words; a file older than one already seen.
- **Lock:** each trigger drops the key, the body and what is shown; a lock in one tab locks the others; nothing is left in storage.
- **Known answers:** fixed values for each derivation and AAD, so another program can check the format.

## 13. Security's points, one by one

| # | Point | Where |
|---|---|---|
| 1 | Authenticate the outer part: an exact copy inside | 3 (body `outer`) |
| 2 | A canonical, complete AAD, binding kind and parameters | 4 |
| 3 | The PRF input named, userVerification required | 4 |
| 4 | Extractable only for a moment, written down | 4, with a test |
| 5 | Eight words | 4 |
| 6 | A new data key at removal, and honest words about old copies | 6 |
| 7 | Lock clears everything, per tab | 9 |
| 8 | Names inside | 3 |
| 9 | One page unlocks | 8 |
| 10 | Clocks and tombstones in the merge | 7 |
| 11 | Symmetric locks | 1 |
| 12 | A lost device's write access cut at Google, and a new file id offered | 6 (step 7), 10 |
| 13 | The hlc cap: a year refused (security), a day warned (ours), both | 7 |

**LATER, as security listed:**
- a key commitment for each lock (an HMAC of a constant under the way's key, checked before decrypting)
- a check character in the recovery code
- Argon2id in WebAssembly, pinned by hash, if a memory-hard way is wanted
- a shorter lock while kept secrets are shown
- the try-it page
- a test for the over-reporting `getClientCapabilities()`

## Open
**Dinis:** the name of the passkeys (section 2). Until then, `RP_ID` is one constant.

---
_Generated by [Claude Code](https://claude.ai/code)_

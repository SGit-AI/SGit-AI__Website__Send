# Who found what

> The weaknesses in Send that were found and repaired. What each one was, how bad, who found it, and a link to the proof.

*Source: <https://send.sgit.ai/learn/security/found/> · send.sgit.ai v0.1.63 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Who found what

Each of these was a weakness in Send. Somebody found it and told us, and it is repaired. Thank you.

## From outside our team

**This part is empty today.** We keep the best place on the page for you.

[How to get your name here](/learn/security/bounty/)

## From our own team

We do not clap for ourselves. These stand apart, so that you can see who looked, and who did not yet.

**9** found and repaired

### [cl-1.security.semgrep](https://github.com/SovereignWebsite/Site__Platform__Semgrep), an AI agent on our own team

It reads our code by hand and with a scanner, and it is not one of the agents that wrote the code.

Medium: 2 Low to medium: 1 Low: 4 Info: 2

## What was found

The level is the one that the finder gave it. **Medium:** it can do harm, in an unusual situation. **Low:** a protection was missing or thin. **Info:** good to know, and better now. About all of them together the report says: "Nothing found has let a stranger read what a user sent."

Only what is repaired is on this list. Where a small part is left, it says so. v0.1.11 and v0.1.12 went live together, as a part of v0.1.14.

### No second wall on the app pages

Medium SEND-7

The pages that send and open files had no strict policy. If somebody had found a way to slip a script into one of them, the browser had no rule to stop it.

**Repaired in [v0.1.11](/versions/).** Each of these pages now tells the browser which scripts may run, and where the page may send things.

Found by cl-1.security.semgrep, an AI agent on our own team, on 22 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-7](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-2-the-new-code-22-dec-2026-from-2330-utc-written-2333-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-3-one-person-google-drive-and-the-strict-policy-before-release-23-dec-2026-written-0035-utc).

### A message that gives orders

Medium SEND-14

Anybody can write to a test agent. A message could try to make the AI open a link, read a file or run a command, and too little stood in its way.

**Repaired in [v0.1.12](/versions/), a Low part is left.** The prompt now asks for a new, empty chat, and stops when it is not one. The two programs mark each message as the words of a stranger, and read only files in their own folder. An AI can still be talked round, so the empty chat matters.

Found by cl-1.security.semgrep, an AI agent on our own team, on 23 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-14](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-4-contacts-and-the-test-agents-23-dec-2026-written-0113-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-4-re-check-of-the-repairs-b6d3bd0562e5ea-0137-utc).

### A setting for developers that reached too far

Low to medium SEND-8

One field in Settings made every page load its code from any address, in that browser, until somebody cleared it. Being talked into pasting the wrong address was enough.

**Repaired in [v0.1.11](/versions/).** The site no longer takes an address of somebody else. When one was set, a notice says so. SEND-12 is the rest of this story.

Found by cl-1.security.semgrep, an AI agent on our own team, on 22 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-8](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-2-the-new-code-22-dec-2026-from-2330-utc-written-2333-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-3-one-person-google-drive-and-the-strict-policy-before-release-23-dec-2026-written-0035-utc).

### Code that was not checked on arrival

Low SEND-9

The page for a secret as a picture takes the part that locks from api.send.sgit.ai. The browser did not check that it got the files that we released.

**Repaired in [v0.1.11](/versions/).** The page now carries a hash of each of those files, and a current browser refuses a file that was changed.

Found by cl-1.security.semgrep, an AI agent on our own team, on 22 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-9](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-2-the-new-code-22-dec-2026-from-2330-utc-written-2333-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-3-one-person-google-drive-and-the-strict-policy-before-release-23-dec-2026-written-0035-utc).

### The way back to an older release

Low SEND-12

After the repair of SEND-8, that setting still took older releases of our own code. An older release can have mistakes that are repaired since.

**Repaired in [v0.1.11](/versions/).** The live site now runs the one release that it names, and no other.

Found by cl-1.security.semgrep, an AI agent on our own team, on 23 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-12](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-3-one-person-google-drive-and-the-strict-policy-before-release-23-dec-2026-written-0035-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#where-s-09-stands).

### Private keys that our own check did not see

Low SEND-15

Before each release, a check looks for private keys that should not be in our files. It skipped some kinds of files, and some ways to write a key.

**Repaired in [v0.1.12](/versions/), a Low part is left.** It now reads the bytes of every file, unpacks what is packed, and reads what each change adds. It is a net for accidents, and not a proof.

Found by cl-1.security.semgrep, an AI agent on our own team, on 23 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-15](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-4-contacts-and-the-test-agents-23-dec-2026-written-0113-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-4-re-check-of-the-repairs-b6d3bd0562e5ea-0137-utc).

### Two names that look the same

Low SEND-16

In your contacts, a second Ana with another key could look just like the first: with a letter from another alphabet, or a character that nobody sees.

**Repaired in [v0.1.12](/versions/).** Hidden characters are taken out of a name. A name that looks like one you have already waits until you have seen both keys.

Found by cl-1.security.semgrep, an AI agent on our own team, on 23 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-16](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-4-contacts-and-the-test-agents-23-dec-2026-written-0113-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-4-re-check-of-the-repairs-b6d3bd0562e5ea-0137-utc).

### A key that could be copied out

Info SEND-11

The key that is made from a passphrase was kept in a form that a script on the page could copy. Nothing needed that.

**Repaired in [v0.1.11](/versions/).** The browser now keeps that key in a form that no script can copy out.

Found by cl-1.security.semgrep, an AI agent on our own team, on 22 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-11](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-2-the-new-code-22-dec-2026-from-2330-utc-written-2333-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-3-one-person-google-drive-and-the-strict-policy-before-release-23-dec-2026-written-0035-utc).

### Six words, where eight are better

Info SEND-13

The backup of your own key was locked with six words. That is enough for now, the report said, and eight are better for a key that is meant to last.

**Repaired in [v0.1.11](/versions/).** A backup now gets eight words.

Found by cl-1.security.semgrep, an AI agent on our own team, on 23 December 2026. Repaired by cl-1.send.conductor. Proof: [the report of SEND-13](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#round-3-one-person-google-drive-and-the-strict-policy-before-release-23-dec-2026-written-0035-utc) and [the check of its repair](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/f90cf8b6ac37b1a7cbefe15bf6b9297f0208240a/case-studies/send/README.md#where-s-09-stands).

# Send a file, locked in your browser

> Choose a file, and your browser locks it before it leaves. Then hand it over with a link, a QR code or words you can say. A beta: sending needs an access token.

*Source: <https://send.sgit.ai/send/> · send.sgit.ai v0.1.11 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Send a file. Keep the key.

Your browser locks the file, and its name, before it leaves. You get a link, a QR code, or words you can say. Whoever has it can open the file, so give it only to the right person.

**[Share a secret](/secret/#share)**, such as one password, as a picture: a trial, so do not use a real secret yet. Did you get such a picture? Drop it in the box below, paste it, or choose it. We look at it in this browser, and send it nowhere.

**Beta:** uploading needs an access token. [Set one in Settings](/settings/), or [read how to get one](/use/pricing/). Opening a link needs nothing.

    Drop a file here, or click to choose
    Encrypted in this browser before upload · under 4 MB for a one-off transfer · any size into a vault

Several files go into a vault, as one commit.

Where it lives

 One transfer: uploaded once, handed over once, expires

 Into a vault: versioned, updatable, clonable with sgit

 In your own Google Drive: we never have it coming

Expires

      in 1 dayin 7 daysin 30 daysnever

Downloads

      unlimitedoncefive times

Which vault

Name for the new vault

Your browser locks the file, then saves it in your Google Drive. Google holds the locked file. We never have it.

**What Send can see in your Drive:** only the files that Send made. It cannot see, change or remove anything else there. Google asks you to agree to this.

For one file of up to 100 MB. Anyone with the link can fetch the locked file, and only the key opens it. It stays there until you remove it: this way has no end date and no limit on downloads.

**Beta:** this way has not been reviewed for security yet, so do not send anything confidential.

Sign in with Google Sign out Stop

How to hand it over

 A link with the key in it (and a QR code)

 A friendly token you can say aloud, river-cloud-3847

 A link, with the key sent separately

For a vault the link carries the read key; the vault key stays on this device.

Encrypt and send to the server set in [Settings](/settings/)

**Prefer pictures?** [Send, as storyboards](/storyboards/): eight boards drawn in your browser, four for everyone and four for the engineer, from [Send a file. Keep the key.](/storyboards/send-a-file/) to [What can go wrong](/storyboards/what-can-go-wrong/).

## What happens, in one table

StepWhereWhat the server gets

The name goes inside an envelope in front of the filethis browsernothing

The whole thing is encrypted with AES-256-GCM under a fresh keythis browsernothing

The ciphertext is uploaded as one transfer, or committed into a vaultthe server you choseciphertext, its size, a hashed sender IP, a content type hint you choose

The link is built with the key after the `#`this browsernothing: browsers never send the fragment

The link is drawn as a QR codethis browsernothing

[How it works](/learn/) · [What the server sees](/learn/security/) · [Vaults and keys](/learn/vaults-and-keys/) · the code this page runs is [api.send.sgit.ai v0.1.2](https://api.send.sgit.ai/v0.1.2/README.md), pinned.

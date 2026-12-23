# Send a file or a secret, locked in your browser

> Choose a file or type a secret, and say who can open it. Whoever has the link, whoever knows a passphrase, or one person with their key. Your browser locks it first. A beta, and sending a file needs an access token.

*Source: <https://send.sgit.ai/send/> · send.sgit.ai v0.1.10 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Send a file or a secret

Your browser locks it before it leaves. Then you hand over a link.

**Beta:** this has not been reviewed for security yet. Do not send a real secret, or anything confidential.

To send a file you need an access token. [Set one in Settings](/settings/), or [read how to get one](/use/pricing/). A secret needs none, and opening a link needs none.

    What do you send?

A file

A secret a password, a code, a short text

      Drop a file here, or click to choose
      Under 4 MB. Several files, or a larger one, go into a vault.

Your secret

It travels inside the link, locked. It goes to no server, and this page empties the box when the link is made.

    Who can open it?

Whoever has the link the simplest way

Whoever has the link and knows the passphrase you tell them the words another way

One person, with their key nobody else can open it, not even you

        Other ways to hand it over

 A link with the key in it (and a QR code)

 A friendly token you can say aloud, river-cloud-3847

 A link, with the key sent separately

For a vault the link carries the read key; the vault key stays on this device.

The passphrase

Hide Make other words

Tell it to them another way, on a call or in person. **Not in the same chat as the link.**

Their key, or their link to receive

        Ask them for their key

They make it once, in their own browser, and the page gives them a link for you. Send them this:

Copy this message

A public key that sgit made works here too. The owner cannot open it on this site yet, because their private key is in sgit.

Our page opens it for

    1 day7 days30 daysno end date

It is checked with the clock of their device only, so it is a help and not a lock.

      Where it lives

 One transfer: uploaded once, handed over once, expires

 Into a vault: versioned, updatable, clonable with sgit

A vault opens for whoever has its link, so it does not go with a passphrase or one person yet.

Expires

        in 1 dayin 7 daysin 30 daysnever

Downloads

        unlimitedoncefive times

Which vault

Name for the new vault

Lock and send to the server set in [Settings](/settings/)

**A picture instead of a link?** [Share a secret](/secret/#share) as a picture. Did you get such a picture? Drop it in the box for a file, paste it, or choose it. We look at it in this browser, and send it nowhere.

**Prefer pictures?** [Send, as storyboards](/storyboards/): eight boards drawn in your browser, four for everyone and four for the engineer, from [Send a file. Keep the key.](/storyboards/send-a-file/) to [What can go wrong](/storyboards/what-can-go-wrong/).

## What happens to a file, in one table

StepWhereWhat the server gets

The name goes inside an envelope in front of the filethis browsernothing

The whole thing is encrypted with AES-256-GCM under a fresh keythis browsernothing

For a passphrase or for one person, that key is locked toothis browsernothing

The ciphertext is uploaded as one transfer, or committed into a vaultthe server you choseciphertext, its size, a hashed sender IP, a content type hint you choose

The link is built with the key, open or locked, after the `#`this browsernothing: browsers never send the fragment

The link is drawn as a QR codethis browsernothing

A secret has no upload at all: it is locked in the same way, and the locked bytes are the link.

[Who can open it](/learn/#who) · [How it works](/learn/) · [What the server sees](/learn/security/) · [Vaults and keys](/learn/vaults-and-keys/) · the code this page runs is [api.send.sgit.ai v0.1.3](https://api.send.sgit.ai/v0.1.3/README.md), pinned.

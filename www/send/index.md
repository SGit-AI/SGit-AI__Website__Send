# Send a file or a secret, locked in your browser

> Choose a file or type a secret, and say who can open it. Whoever has the link, whoever knows a passphrase, or one person with their key. Your browser locks it first. A beta, and sending a file needs an access key.

*Source: <https://send.sgit.ai/send/> · send.sgit.ai v0.1.13 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Send a file or a secret

Your browser locks it. Then you hand over a link.

**Beta:** not reviewed for security yet. Do not send anything confidential.

    What do you send?

A file

A secret a password, a code, a short text

To send a file through our server you need an access key: [put it in Settings](/settings/), or [see how to get one](/use/pricing/#get-a-key).

Without a key: Send a secret Use your own Google Drive

      Drop a file here, or click to choose
      Under 4 MB. Several files, or a larger one, go into a vault.

Your secret

It travels inside the link, locked. It goes to no server.

    Who can open it?

Whoever has the link the simplest way

Whoever has the link and a passphrase you tell them the words another way

One person, with their key nobody else can open it, not even you

The passphrase

Hide Make other words

Tell it to them another way, on a call or in person. **Not in the same chat as the link.**

Your contacts

Their key, or their link to receive

Or a picture of their key

Keep them as a contact, with this name

 Keep them

You have no contacts yet. [Your contacts](/contacts/) stay in this browser. To try it with nothing real, there are [test agents](/test-agents/).

        Ask them for their key

They make it once, in their own browser, and the page gives them a link for you. Send them this:

Copy this message

A public key that sgit made works here too. The owner cannot open it on this site yet, because their private key is in sgit.

    More choices

Our page opens it for

      1 day7 days30 daysno end date

It is checked with the clock of their device only, so it is a help and not a lock.

The link works

          for 1 dayfor 7 daysfor 30 dayswith no end date

It can be downloaded

          as often as they likeoncefive times

        Where the locked file is kept

 On the Send server, until the link ends

 In a vault, which keeps every version. You can add files later

 In your own Google Drive: we never have it coming

A vault opens for whoever has its link, so it does not go with a passphrase or one person yet.

Which vault

Name for the new vault

Your browser locks the file, then saves it in your Google Drive. Google holds the locked file. We never have it.

**What Send can see in your Drive:** only the files that Send made. It cannot see, change or remove anything else there. Google asks you to agree to this.

For one file of up to 100 MB. Anyone with the link can fetch the locked file, and only the key opens it. It stays there until you remove it: this way has no end date and no limit on downloads.

Sign in with Google Sign out Stop

        How you hand it over

 A link, and a QR code of it

 Words that you can say, such as river-cloud-3847

 A link, and its key apart from it

The Send server is set. You can change it in [Settings](/settings/).

Lock and send

**A picture instead of a link?** [Share a secret](/secret/#share) as a picture. Did you get such a picture? Drop it in the box for a file, paste it, or choose it. We look at it in this browser, and send it nowhere.

**Prefer pictures?** [Send, as storyboards](/storyboards/): eight boards drawn in your browser, four for everyone and four for the engineer, from [Send a file. Keep the key.](/storyboards/send-a-file/) to [What can go wrong](/storyboards/what-can-go-wrong/).

## What happens to a file, in one table

StepWhereWhat the server gets

The name goes inside an envelope in front of the filethis browsernothing

The whole thing is encrypted with AES-256-GCM under a fresh keythis browsernothing

For a passphrase or for one person, that key is locked toothis browsernothing

The ciphertext is uploaded as one transfer, or committed into a vaultthe server you choseciphertext, its size, a hashed sender IP, a content type hint you choose

Or it is saved in your own Google Drive (coming)Googlenothing: it does not pass through us

The link is built with the key, open or locked, after the `#`this browsernothing: browsers never send the fragment

The link is drawn as a QR codethis browsernothing

A secret has no upload at all: it is locked in the same way, and the locked bytes are the link.

[Who can open it](/learn/#who) · [How it works](/learn/) · [What the server sees](/learn/security/) · [Vaults and keys](/learn/vaults-and-keys/) · the code that locks it is [api.send.sgit.ai v0.1.3](https://api.send.sgit.ai/v0.1.3/README.md), pinned.

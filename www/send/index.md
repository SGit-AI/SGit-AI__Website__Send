# Send a file or a secret, encrypted in your browser

> Encrypt a file or secret in your browser for anyone with the picture or one person with their key. For a file, you can also send two pictures in separate chats.

*Source: <https://send.sgit.ai/send/> · send.sgit.ai v0.2.87 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Send a file or a secret, encrypted

Your browser encrypts it, and you hand it over as a picture. A file opens with it, and a secret is in it.

This box needs JavaScript, because it encrypts in your browser. Switch it on and load the page again.

Start here
Drive connected

Start again

    What do you send?

Send a file

Share a secret

      Drop or paste anything here
      Choose a file Paste or a folder
      A file, several files or a folder.

The text that you typed is still here. Put it back

or type a secret

No file at hand? Try an example: Birthday card Photo Short text

Swap keys with somebody

Change

This is an example, and not a file of yours. Everything in it is made up.

    How to send it

**In a picture** no account, up to 20 MB: send it as a file

** In your own Google Drive** free*, up to 100 MB

**Through Send** with an access key

[I have an access key](/settings/)

It goes to the Drive of

Sign in with Google Disconnect

To send a file via the Send server, you need an access key.

[I have a key](/settings/) Share a secret instead Use your own Google Drive [How to get a key](/use/pricing/#get-a-key)

Your secret
 0 of 1,500 bytes

Add a file

It becomes a picture, and your browser makes it. The picture has room for 1,500 bytes. A plain letter takes 1. A letter like é, or an emoji, takes more.

    More choices

    Who can open it?

Whoever has the picture the simplest way. Phones often keep pictures from a chat in the gallery and its backup

Two pictures, for two different chats one with the file, one with its key. In one chat, two pictures protect no more than one

Only one person, who gave you their key nobody else can open it, not even you

The passphrase

Hide Make other words

Tell it to them another way, on a call or in person. **Not in the same chat as the picture.**

**To: ** Change

Your contacts

The picture with their public key

        Drop it here, paste it, or click to choose. It stays in this browser.

Or their key as text

      Write to one of our agents

Keep them as a contact, with this name

 Keep them

You have no contacts yet. There are [agents that you can add now](/contacts/#ready) (in a new tab: what you typed stays here), and test agents to try it with nothing real. Your contacts stay in this browser.

        Ask them for their key

They make it once, in their own browser, and the page gives them a picture for you: their public key. Send them this:

Copy this message

A public key that sgit made works here too. The owner cannot open it on this site yet, because their private key is in sgit.

Our page opens it for

      1 day7 days30 daysno end date

It is checked with the clock of their device only, so it is a help and not a guarantee.

It works

          for 1 dayfor 7 daysfor 30 dayswith no end date

It can be downloaded

          as often as they likeoncefive times

        Where the encrypted file is kept

 On the Send server, until it ends

 In a vault, which keeps every version. You can add files later. Several files go in one by one, and not as a zip

 In your own Google Drive: we never have it coming

A vault opens for whoever has its link, so it cannot be for one person only yet.

Which vault

Name for the new vault

The Send server is set. You can change it in [Settings](/settings/).

It is the address of SG/Send, the service that this site grew from, and both use its server. [Where this site comes from](/learn/from-sgraph/)

Send it in Messages Share the picture Encrypt and send
Your own Google Drive takes files up to 100 MB, and you can remove them later.
 Save the picture

Cancel

Google treats Send and some other sites of ours as one app: each of them can see the files that the others made in your Drive. Send changes and deletes only the files that it made. [More about this](/learn/security/#google-drive)
What Send can see

Your browser encrypts the file, then saves it in your Google Drive. Google holds the encrypted file. We never have it.

**What Send can see in your Drive:** only files that were made with this sign-in, and nothing else there. Google asks you to agree to this. Send asks Google for your name, e-mail address and photo, to show them to you on this page only. We never get them, and the page forgets them when it closes.

For one file of up to 100 MB. Anyone with its address can fetch the encrypted file, and only the key opens it. It stays there until you remove it: this way has no end date and no limit on downloads.

Encrypted in your browser, before it leaves your device. [Open source](https://github.com/SGit-AI/SGit-AI__Website__Send)

**Did you get a picture?** [Open it](/open/): drop it there, paste it or choose it. The drawing in it is the encrypted secret, and you can choose another one beside it. For a short password there is also [Share a secret](/secret/share/).

**Prefer drawings?** [Send, as storyboards](/storyboards/): eight boards drawn in your browser, four for everyone and four for the engineer, from [Send a file. Keep the key.](/storyboards/send-a-file/) to [What can go wrong](/storyboards/what-can-go-wrong/).

## What happens to a file, in one table

StepWhereWhat the server gets

The name goes inside an envelope in front of the filethis browsernothing

The whole thing is encrypted with AES-256-GCM under a fresh keythis browsernothing

For one person, that key is encrypted toothis browsernothing

The ciphertext is uploaded as one transfer, or committed into a vaultthe server you choseciphertext, its size, a hashed sender IP, a file type that is the same for every file

Or it is saved in your own Google DriveGooglenothing: it does not pass through us

The address of the encrypted file and its key go in a picturethis browsernothing: you send the picture yourself

Or a link holds the address, and a picture the key, for two different chatsthis browsernothing: the key is not in the link

The link from before, with the key after the `#`, is under "More choices"this browsernothing: browsers never send that part

A secret is encrypted in the same way, and the encrypted bytes are in the picture. We get nothing and keep nothing. Whoever gets the picture can read it. So can the chat or e-mail service that carries it, unless the chat is end-to-end encrypted, and so can whoever has its backups. To keep it from them, send two pictures in two different chats, or encrypt it for one person with their key. We make no link with a secret in it, because a link stays in the history of a browser.

[Who can open it](/learn/#who) · [How it works](/learn/) · [What the server sees](/learn/security/) · [Vaults and keys](/learn/vaults-and-keys/) · the code that encrypts it is [api.send.sgit.ai v0.1.3](https://api.send.sgit.ai/v0.1.3/README.md), pinned.

# Make a key pair: a public key and a private key

> Create a public key and a private key in your browser, RSA with 4096 bits or ECDSA P-256, as PEM files with their fingerprint. Free. Nothing that you type or make is sent or kept, no ads, no account.

*Source: <https://send.sgit.ai/tools/key-pair/> · send.sgit.ai v0.1.66 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Make a key pair

Two keys that belong together: a public key that you give away, and a private key that you keep.

This page needs JavaScript, because it makes the keys in your browser. Switch it on and load the page again.

What is it for?

**To encrypt and open** People encrypt something with your public key, and only your private key opens it. RSA, 4096 bits. This is the kind that Send uses.

**To sign** You sign with your private key, and people check it with your public key. ECDSA, P-256.

Make my key pair

## Your key pair is made

Fingerprint, the name of this pair

Longer, to compare on a call

## The public key

Give it to anybody. It is not secret.

Copy the public key
Save it as a file

## The private key

**Only for you.** Whoever has it can open everything that was encrypted for you. Whoever has it can sign in your name. Nobody else may have it, and nobody needs to ask you for it.

Save it now. When this page closes, it is gone, and we cannot bring it back.

Save it, encrypted with words
Show the private key

1. Write these words down, or put them in a password manager. They open the backup.

2. Save the file, in another place than the words.

Save the backup

This is the key itself, not encrypted. Nobody may see your screen now.

Copy the private key
Save it, not encrypted

## Use it on Send

Then people can send you something that only you can open. First save the backup above, encrypted with words. Then one press takes the key to the page Keys, still encrypted. It asks for the words once, and keeps the key in this browser. Then you get your public key, a picture to give away.

Keep it on Send

Save the backup first.

## What now?

Send does not use keys for signing. This pair works with programs that read PEM files, such as openssl.

Make another key pair

## How it is made

Your browser makes both keys, with its own random numbers. We write them as text in the usual form, PEM: `PUBLIC KEY` and `PRIVATE KEY` (PKCS #8). openssl reads them, and the RSA pair is of the kind that sgit makes.

The fingerprint is a short name for the pair, made from the public key with SHA-256. Is it the right key? Compare the longer one, on a call.

This page makes no SSH key and no PGP key. For SSH, `ssh-keygen` on your own computer does it.

Nothing that you type or make is sent, and nothing is kept. Your browser asks before it leaves this page when you did not save the private key. [How to check that nothing you make is sent](/tools/#check)

## Do you have something for somebody else?

A private key is never for somebody else. A password is: [Send it to somebody](/use-cases/send-a-password/), encrypted in a picture.

[All tools](/tools/)[Make a password](/tools/password/)[Make a passphrase](/tools/passphrase/)[Read a key](/tools/read-a-key/)

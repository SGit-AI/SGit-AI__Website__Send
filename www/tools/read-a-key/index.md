# Read a key: its kind, its size and its fingerprint

> Paste a public key, PEM, OpenSSH or JWK, and see what kind it is, how large, and its fingerprint. Check whether two keys are the same. Free*, in your browser. Nothing that you type or make is sent or kept, no ads.

*Source: <https://send.sgit.ai/tools/read-a-key/> · send.sgit.ai v0.2.87 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Read a key

What is this key, and is it the same as another one?

This page needs JavaScript, because it reads the key in your browser. Switch it on and load the page again.

##
Paste a public key

Choose a file or a picture

##
Compare it with another key

Choose another file or picture

## Send can encrypt something for this key

Then only its owner can open it. Compare the longer fingerprint with them first, on a call. One press takes the key there, and they are chosen already. It goes as a note of this tab, never in an address.

Encrypt something for it

Empty both boxes

## How do I compare two public keys?

Paste one public key in each box. The result tells you whether they match. It cannot tell you who owns them.

## What it reads

- PEM, the text that starts with `-----BEGIN PUBLIC KEY-----`, and the same as a DER file

- a line of OpenSSH, such as `ssh-ed25519` or `ssh-rsa`

- a JWK, the file that sgit gives out, and a link or a picture from Send with a public key in it

It does not read PGP keys, and not the key inside a certificate.

## What a fingerprint tells you

It is a short name for a key, made with SHA-256. The same key has the same fingerprint, in every form. It does not say whose key it is. Ask the owner to read the longer one to you, on a call.

The short one is written as Send and sgit write it. When we compare two boxes, we compare the whole keys.

## Never give away a private key

If you paste one here, we take it out of the box at once and keep nothing of it. Where we can, we show the fingerprint of its public half, so that you see which public key belongs to it. That half is not secret.

Nothing that you type or make is sent, and nothing is kept. [How to check that](/tools/#check)

## Do you have a password for somebody?

[Send it to somebody](/use-cases/send-a-password/), encrypted in a picture.

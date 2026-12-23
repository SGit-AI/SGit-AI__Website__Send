# Open a link

> Open a transfer link, a friendly token, or a vault's read key. Everything after the # stays in your browser; decryption happens here, and opening needs no account and no token.

*Source: <https://send.sgit.ai/open/> · send.sgit.ai v0.1.15 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Open

It opens in your browser. It is free, with no account.

Paste what the sender gave you

Only got the home page? Ask for the full link.

Open Choose a picture

Is the picture in a chat? Open the full picture there and save it. Choose the saved one here.

## What this page can open

A link, a token, a key or a picture. Your browser never sends the part of a link after the `#` to any server.

Looks likeIt isWhat happens

`#abc123def456/`43 charactersa transfer with its keydownloaded, decrypted here, saved with the name that was inside the ciphertext

`#abc123def456/s.`…a transfer whose key is locked, with a passphrase or for one personthis page asks for the passphrase, or uses your key from [Keys](/keys/), and only then downloads

`#s.`…a secret, inside the linkfor one person it opens here, with your key; every other one opens on [its own page](/secret/)

a picture with coloured squaresa secret, inside the picturechoose it, drop it on this page or paste it; then it is as with a link

`#abc123def456`a transfer, link onlythis page asks for the key that travelled separately

`#g.`file id`/`keya file in the sender's own Google Drive (coming)fetched from Google with no account, unlocked here; the key can be locked too, as above, and with no key in the link this page asks for it

`#river-cloud-3847`a friendly tokenthe transfer id and the key are both derived from the token, here

`#sgit_public_read_…:vaultid`a vault's read keyopens here. Whoever has this can read everything in the vault, every version too, and change nothing; also `sgit clone`-able

`#sgit_private_vault_…:vaultid`a vault keyopens too, with a warning: it is write access and should not have travelled in a link

A link made on [send.sgraph.ai](https://send.sgraph.ai) opens here too, and the other way round: the formats are the same. [QR codes and friendly tokens](/learn/qr-codes/).

# QR codes and friendly tokens

> Why the link is drawn as a QR code, what the code carries and does not, and the trade a friendly token makes against a random key.

*Source: <https://send.sgit.ai/learn/qr-codes/> · send.sgit.ai v0.2.81 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# QR codes and friendly tokens

*As a storyboard: [Why we stopped making spoken codes](/storyboards/say-it-aloud/).*

## The QR code is the link

A file goes as a picture, or as a link and a picture. Under "More choices" there is still the link from before, with the key in it, and it comes with a QR code, drawn in your browser by the pinned release's QR module from the link itself. Nothing is sent to make it; it is an SVG of the same characters you can copy. A phone's camera opens the link, and the key in the fragment reaches the phone's browser and no server.

That makes the QR code the first way to hand a link over when the two people are in the same room, on a call with a screen, or when one of them is on a phone and the other is not. It replaces the step that broke most hand-overs before: reading out or pasting a long key. The code carries everything the link carries, so it is as secret as the link: do not put it on a slide you will publish.

## The QR code on a picture {#picture}

**On a picture with a secret,** the code is only the way to our page: it leads to `send.sgit.ai/open/` or `send.sgit.ai/secret/`, and nowhere else. The secret, or the key of a file, is in the drawing. If a code on a picture leads to another address, the picture is not from us: type nothing there.

## Friendly tokens: we make no new ones {#tokens}

`river-cloud-3847` was a link that you could say on the phone: two words and four digits. We took it off the Send page on 23 December 2026, because there are too few of them, and a program can try them all.

- **A token that you got still opens** on [the open page](/open/).
- **Did you send something with one?** Whoever knows or guesses the token can open the file. To stop it, open [What you sent](/sent/) in the browser you used to send the file. Choose "Stop it for everybody" if available, then confirm. "Forget it here" only removes the entry from this list. Anyone who saved a copy still has it.
- **Something you can say** may come back in a stronger form. [Issue 281](https://github.com/SovereignWebsite/Issues__Send/issues/281) has the research.

## Scanning

This release draws codes; it does not scan them. A phone's camera app opens a scanned link in the browser, which is the common case. Scanning with the page's own camera is proposed and listed as such in [the reality file](/about/reality/).

## Compatibility

A link made here opens on [send.sgraph.ai](https://send.sgraph.ai), and one made there opens on [the open page](/open/) here: the fragment grammar, the token derivations and the word list are the same, copied from the SG/Send repository and held by tests. [The contracts](https://api.send.sgit.ai/docs/contracts/) are written down on the API's site.

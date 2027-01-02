# Check this browser

> Are the files of Send that your browser has the ones we published? One press checks each file of this version against our list, by its SHA-256, in your browser, and says which one is old or changed.

*Source: <https://send.sgit.ai/check/> · send.sgit.ai v0.2.88 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Check the files of this browser

This page checks that each file of Send that this browser fetches for this version is the one we published. It cannot see what a page that is already open holds in its memory, and our list comes from this same site: so it shows that the files fit the list, and the message of this release on GitHub is what shows that the list is ours.

This check runs in your browser, so it needs JavaScript. Switch it on and load the page again.

Check this browser

Repair

What it checks, and what it cannot know

Each time the site is built, the build writes a list of every file of the code of that version: its address, its size and its SHA-256, a fingerprint that changes when one byte of the file changes. The list of the version that is live is named, with the SHA-256 of the list itself, at [one address](/files.json).

When you press the button, this page reads that list, fetches each file the way this browser fetches it for any page, from what it keeps when it has it, and works out its SHA-256 here, in your browser. A file that does not match is old, or it was changed on the way.

**What it cannot know.** It checks the files as this browser fetches them now. A page that is already open keeps the code that it loaded in its memory, and no other page can look there: after a repair, load such a page again. A page opened before a release also keeps using the files of its own version, which stay on this site for a while after it; this page checks only those of the version that is live now, and loading the older page again moves it to them. And the list comes from this same site, so whoever could change our files could change the list too. The check shows that the files fit the list. That the list is ours is shown by its SHA-256 in the message of this release on GitHub, a place outside this site: [the releases of Send on GitHub](https://github.com/SGit-AI/SGit-AI__Website__Send/commits/dev).

And this page is itself one of the files that it checks, so a changed one could say that all is well. The honest check is that number on GitHub, compared by hand with the SHA-256 of [the list of this version](/files.json): sha256sum of that file gives it.

**Repair** appears only when a file does not match, and says which files it will load again. Only after you press it, it fetches those files again from the site, past what this browser keeps, and loads this page again. Nothing else is deleted or changed.

This page sends nothing anywhere. It reads files of this site, as every page does, and counts its view, as every page does.

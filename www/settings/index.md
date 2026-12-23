# Settings

> Which SG/Send server this browser talks to, the access key for it, and which copy of the API the pages load. All of it stays in this browser.

*Source: <https://send.sgit.ai/settings/> · send.sgit.ai v0.1.17 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Settings

The server

The SG/Send API host that stores ciphertext. The hosted one is `send.sgraph.ai`; [you can run your own](https://sgit.ai/deploy/), or [one on this machine](/use/#local), with a copy of this site on the same machine.

Host

Access key for that server

Sent as a request header to that host only, never in a URL, kept in [your keys](/keys/). You need one to send a file: [how to get one](/use/pricing/#get-a-key).

Save and check

## The code these pages run

  Pinned releaseLoaded

Load the API from another copy (this browser only)

For developers. It takes a release on our own host, for example `https://api.send.sgit.ai/v0.1.3`, and nothing else. A copy of this site that your own machine serves also takes a copy of the API there, for example `http://localhost:8788/v0.1.3`. While it is on, every page says so. Other readers are not affected.

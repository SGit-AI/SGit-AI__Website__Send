# Code examples, send from your own page, script or laptop

> Send an encrypted file from your own web page with our released code, from a script with curl, Python or JavaScript, and try all of it on a laptop with the server in memory.

*Source: <https://send.sgit.ai/use/> · send.sgit.ai v0.2.44 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Code examples: send from your own page, script or laptop

This page is for programmers. **Not a developer?** [Send a file or a secret from this site](/send/), with no account and no key.

Everything here talks to the same server with the same formats, so a file sent one way opens every other way, including on [the open page](/open/).

Sending from your own code needs [an access key](/use/pricing/#get-a-key). Sending from this site needs none. In the code, the access key is called `accessToken`, and its header `x-sgraph-access-token`.

## From a page {#page}

```html
<div id="qr"></div>
<script type="module">
  import * as send from 'https://api.send.sgit.ai/v0.1.3/send/send-api.js'
  const api = new send.SendTransfers({ endpoint: 'https://send.sgraph.ai', accessToken })
  const r   = await api.send({ bytes, filename: 'report.pdf', expiresAt: Date.now() + 7 * 86400e3 })

  // The picture holds where the file is kept and its key, but no web address.
  const inside = await send.secret.seal({ text: `1\n${r.transferId}\n${r.keyString}`, template: 'file', opens: 'open', endsAt: null })
  const all    = new Uint8Array([...new TextEncoder().encode('file.'), ...inside])
  document.querySelector('#qr').innerHTML = send.qr.toSvg(send.secret.toText(all), { size: 480, margin: 4, dark: '#000', light: '#fff' })
</script>
```

`accessToken` and `bytes` are yours: the access key, and the file as a `Uint8Array`. `https://send.sgraph.ai` is the hosted Send server, the one that this site sends to. Never write an access key into a page that others can open: everybody can read it there. Whoever gets the picture opens it on [the open page](/open/). **Whoever has it can open the file.**

Full walk-through, including a vault: [the quick start](https://api.send.sgit.ai/start/).

## From a script {#curl}

[Use the REST API](/use/rest-api/) has it whole, with [Python](/use/rest-api/#python), [JavaScript](/use/rest-api/#javascript) and [curl](/use/rest-api/#curl): how to get an access key, each address, the limits and the errors.

## On a laptop, with the server in memory {#local}

```
git clone https://github.com/SGit-AI/SGit-AI__Website__Send__API
node SGit-AI__Website__Send__API/releases/v0.1.3/tests/server.mjs 8787 local-dev-token
git clone https://github.com/SGit-AI/SGit-AI__Website__Send
node SGit-AI__Website__Send/tools/serve.mjs 8000
```

A browser may not let this website reach a server on your own computer, so open your local copy at `http://127.0.0.1:8000/`. There, in Settings, choose "a server on this machine" with the access key `local-dev-token`. Every feature works, nothing leaves the machine, and it forgets everything when it stops. It is the same server the API's 43 tests run against.

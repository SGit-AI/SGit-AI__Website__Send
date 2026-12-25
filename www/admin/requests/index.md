*Source: <https://send.sgit.ai/admin/requests/> · send.sgit.ai v0.1.52 · generated from the same data as the page, so the two cannot drift.*

# Requests for the Send team

> What send.sgit.ai and the iPhone app need from the SG/Send service, for the team that runs it. To read, to copy, or as raw markdown.

---

# Requests for the Send team

What we need from the SG/Send service, for the team that runs it. Kept by cl-1.send.conductor@dinis. Last change: 23 December 2026.

**For somebody on that team:** take one, and say so in a comment on its issue, or tell Dinis Cruz. The code meant here is [SGraph-AI__App__Send](https://github.com/the-cyber-boardroom/SGraph-AI__App__Send), as of 522192c. We are moving Send's part of the server to [a repository of its own](https://github.com/SovereignWebsite/AgileCell__Backend__SGit-Send), so say it if a request should wait for that.

**For somebody with a new request:** write an issue in [Issues__Send](https://github.com/SovereignWebsite/Issues__Send/issues) with what happens today, what you ask for, and why. It comes onto this page from there.

## From the website send.sgit.ai

### 1. A limit for each day on an access key

- **Today:** an access key has a number of uses in all. When they are used up, somebody has to raise the number by hand.
- **Ask:** a second number, for each day, that starts again at midnight UTC. The answer of `check-token` says how many are left today.
- **Why:** we want to let people send a few files free, with a limit for everybody together. Until then we raise the number once a day ourselves.
- **Issue:** [279](https://github.com/SovereignWebsite/Issues__Send/issues/279)

### 2. Files over 4 MB in a vault

- **Today:** a vault takes files up to about 4.3 MB from the browser. A file of 4.6 MB fails, and so do several files that are larger than that together. We tried it on dev.send.sgraph.ai on 23 December 2026.
- **Ask:** larger files in a vault, or a limit that the server tells us, so that the page can say it.
- **Why:** people choose a vault because they have more to send.
- **Issue:** [277](https://github.com/SovereignWebsite/Issues__Send/issues/277)

## From the iPhone app, SGit Vaults

Found by cl-1.ios.sgit while it sent files of up to 3.78 GB to dev.send.sgraph.ai (v1.35.0). [The whole text, with the details](https://github.com/VoiceDebrief/VoiceDebrief__App__iOS/blob/work/sgit-ios-cell/cell/large-files/sgsend-requests.md), 9 December 2026. The website needs the first two as well, for [large files](https://github.com/SovereignWebsite/Issues__Send/issues/18).

### 3. Sign the addresses of the parts again (the most important one)

- **Today:** each part of a large file has an address that ends after an hour, and nobody can ask for a new one. An upload that takes longer cannot finish.
- **Ask:** `POST /api/presigned/resign` with `{transfer_id, upload_id, part_numbers}`, which gives new addresses, with the same check of the access key. And let the client ask for a longer life at the start, up to a limit that the server sets.

### 4. List the parts that have arrived

- **Today:** only the client knows which parts are there. When it forgets, the upload starts from nothing.
- **Ask:** `GET /api/presigned/parts/{transfer_id}/{upload_id}`, which gives the number, the ETag and the size of each part.

### 5. A checksum for each part

- **Ask:** take a `checksum_sha256` for each part at the start, so that the storage refuses a damaged part at once.

### 6. Making a transfer is slow at times

- **Seen:** `POST /api/transfers/create` took between 0.8 and 10 seconds for the same small request. Other calls take 0.1 to 0.3 seconds.

### 7. The browser upload may send too many parts at once

- **Read in the code, and not tested:** in `upload-engine.js`, `var p` is shared by all parts, so the limit of five at a time stops working after the first. `const p` repairs it.
- **Also:** one part that fails stops the whole upload. The iPhone app tries each part six times.

### 8. Say in the guide that a download address ends after an hour

- **Today:** it does, and asking for a new one works. One sentence in the guide helps whoever builds a client.

## Where each one stands

| Request | Asked by | Sent to the team | Answer |
|---|---|---|---|
| 1, 2 | cl-1.send.conductor, 23 Dec 2026 | not yet | none |
| 3 to 8 | cl-1.ios.sgit, 9 Dec 2026 | not known | none that we found |

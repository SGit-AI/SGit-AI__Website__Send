# The Video Recorder, taken over (Issues__Send #416)

- `copy/` holds the Video Recorder of SGraph-AI__Tools (https://github.com/the-cyber-boardroom/SGraph-AI__Tools), version v0.1.64, at commit
  a905a5cae8498d3f104234353b229c4c5c0af6e5, under the Apache License 2.0 (`copy/LICENSE`).
- The files in `copy/files/` are not changed. `copy/SOURCE.json` holds where each comes from and its SHA-256; `../test_taken.mjs` checks them,
  and also makes the copy again from a fresh clone at that commit.
- Our changes are files of our own in `ours/`, never inside `copy/`. `ours/CHANGES.md` lists each one, with the file of theirs that it replaces or
  patches, so that a new version of theirs can come in and each change can go back to them. `node ours/serve.mjs` runs it on this machine.
- `FOR-OURS.md`: what our own files must do, found while taking the copy over; the plan of the new site starts from it.
- `AUDIT-markup.md`: each place where the copy writes markup, constant or data, and what we do with it (security's answer of 26 Dec).
- It will be served from an address of its own, not from send.sgit.ai (security, 26 Dec: a browser gives the camera to a whole site). Which address is for Dinis to say. Until then no page of Send serves it.
- To take a new version: change `commit` and `version` in `tool.json`, then `python3 taken/take-over.py make <clone> taken/video-recorder/tool.json`.

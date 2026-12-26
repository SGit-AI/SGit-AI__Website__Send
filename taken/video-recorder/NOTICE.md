# The Video Recorder, taken over (Issues__Send #416)

- `copy/` holds the Video Recorder of SGraph-AI__Tools (https://github.com/the-cyber-boardroom/SGraph-AI__Tools), version v0.1.64, at commit
  a905a5cae8498d3f104234353b229c4c5c0af6e5, under the Apache License 2.0 (`copy/LICENSE`).
- The files in `copy/files/` are not changed. `copy/SOURCE.json` holds where each comes from and its SHA-256; `tests/test_taken.mjs` checks them,
  and also makes the copy again from a fresh clone at that commit.
- Our changes will be files of our own, next to `copy/`, never inside it. Each one will be listed here, with the file of theirs that it replaces,
  so that a new version of theirs can come in and each change can go back to them.
- Its home will be a tools site of its own later. Until then the copy is not served by any page.
- To take a new version: change `commit` and `version` in `tool.json`, then `python3 tools/take-over.py make <clone> taken/video-recorder/tool.json`.

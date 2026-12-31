# Skills for AI agents

Each folder here is a skill: `SKILL.md` says when an agent uses it and how. People get it as a zip from https://send.sgit.ai/skills/.

- **use-send:** an agent opens and makes the pictures of SGit Send for its user

The text and the folder are what is read for security. The zip in `website/static/skills/` holds the same files, byte for byte. Its SHA-256 stands in `SHA256SUMS` and on the page /skills/. After a change:

```
python3 skills/pack.py           makes the zip and SHA256SUMS again
python3 skills/pack.py --check   fails when the zip is not the folder
```

Then write the new SHA-256 into `website/pages/skills/index.md`: tests/test_skills.mjs says which.

`use-send` names one release of SGit Send and its hashes on purpose. So it can be older than the site, and it works on. A newer release goes into it only by hand, after a new reading by security.

# Get send.mjs, once

Ask your user before the first command. Say: "I would get the program of SGit Send from its public repository, about 10 MB, at release v0.2.82, and check it. It runs on this computer and uses no network after that. May I?"

In a folder of your own, outside any git repository:

```
git clone --depth 1 --branch v0.2.82 \
    --filter=blob:none --sparse \
    https://github.com/SGit-AI/SGit-AI__Website__Send \
    send-site
git -C send-site sparse-checkout set \
    website/assets/app website/assets/secret \
    website/static/api website/static/test-agents
git -C send-site rev-parse \
    HEAD:website/assets/app \
    HEAD:website/assets/secret \
    HEAD:website/static/api \
    HEAD:website/static/test-agents
```

git also says something about a "detached HEAD": that is normal. The last command has to say exactly these four lines, in this order:

```
e8565e17c42a869dcfda33cc9038ec7d304c5a51
43b62b751bddc19a89659f7944bea6d96c627b12
f265c4016933457bd8bb570a0339884121a6a4ec
a1c8bc7f82f04e556690b1b0b500ef47af2b374f
```

**Another line? Stop, run nothing, and tell your user.** git works these numbers out from the files that it got. So when they fit, the files are exactly those of the release that this skill was written for. They do not show that the code is good.

Settings for Node from elsewhere have to stay away from it. Put `unset NODE_OPTIONS;` before each command when your shell forgets between them. Then look:

```
node --version
node send-site/website/static/test-agents/send.mjs
```

With nothing after it, it prints its commands and ends with 2.

## A newer release

**A newer release needs a newer version of this skill,** which brings its own numbers. Do not take new numbers from the site: a site that was changed could give you other code and the numbers for it.

Until there is one, stay with this release, or let your user do it on the page. Never take a branch in place of a release.

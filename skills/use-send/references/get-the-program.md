# Get send.mjs, once

Ask your user before the first command. Say: "I would get the program of SGit Send from its public repository, about 10 MB, at release v0.2.73, and check it. It runs on this computer and uses no network after that. May I?"

In a folder of your own, outside any git repository:

```
git clone --depth 1 --branch v0.2.73 \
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
23f8ccf9feff7ec08562009506d1974767ce1937
e31c094513e4876959e9146cbdfbeda6c823fa76
f265c4016933457bd8bb570a0339884121a6a4ec
93087a0118267dab10f6ea0f0f3091369b83a571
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

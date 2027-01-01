# Run your own Send

> The server and these pages on machines of your own, at your own address: what to install, one command that builds the pages for you, what works, and what does not come along.

*Source: <https://send.sgit.ai/use/your-own/> · send.sgit.ai v0.2.85 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Run your own Send

You can run all of Send yourself: the server that keeps the encrypted files, and these pages at an address of your own. Then the pictures name your address, and nobody who opens one asks our server. It costs nothing from us.

You need a machine that is on the internet, two names for it, such as `send.example.org` and `api.example.org`, and a web server that gives both of them https. In what follows, put your own names there.

You only want to try it on a laptop? [With the server in memory](/use/#local), it takes three commands.

## 1. The server {#server}

It is a Python package, [sgraph-ai-app-send](https://pypi.org/project/sgraph-ai-app-send/). We tried version 0.34.0 with a folder on a disk, on 30 December 2026, with the server and the pages on one machine. The part with https is for your own web server, and we have not tried it with one.

```bash
curl -O https://send.sgit.ai/use/your-own/requirements.txt
python3 -m venv send && send/bin/pip install --require-hashes -r requirements.txt
```

[requirements.txt](/use/your-own/requirements.txt) names every package that the server needs, in the version that we tried, with its hash. When PyPI gives you something else, the installation stops. It needs Python 3.12 or newer.

Make up one long access key, and keep it. Whoever has it can put files on your server.

```bash
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

Then start it. It reads three settings from its environment. Put the access key there with the tool that starts your services, and not on a command line that others can see.

```
SEND__STORAGE_MODE=disk
SEND__DISK_PATH=/srv/send
SGRAPH_SEND__ACCESS_TOKEN=<your access key>
```

```bash
send/bin/uvicorn sgraph_ai_app_send.lambda__user.lambda_function.lambda_handler__user:app --host 127.0.0.1 --port 8791
```

It listens on this machine alone. Your web server, for example Caddy or nginx, takes `https://api.example.org` and hands it on to port 8791. Files are kept in the folder that you named, encrypted: the server never has their keys. Back that folder up if the files matter.

**The server answers pages of every address,** and version 0.34.0 has no setting for that. Sending needs your access key, and what is on the server is encrypted. If only your own pages may ask it, let your web server refuse every other `Origin`.

## 2. The pages {#pages}

You need Git, Node 22 or newer, and Python 3. We tried it with Python 3.13.

```bash
git clone https://github.com/SGit-AI/SGit-AI__Website__Send.git
cd SGit-AI__Website__Send
git checkout v0.2.62
git rev-parse HEAD
node tools/own.mjs --site https://send.example.org --server https://api.example.org --to ../my-send
```

`v0.2.62` is the first version that has the command; [Versions](/versions/) names the newest. Write down the long number that `git rev-parse HEAD` prints: it is this exact code. Compare it with the one that GitHub shows for the version, and next time ask for that number.

The folder `my-send` is the whole site, as plain files. Put it on any web server that has `https://send.example.org`. To have a newer version later, run `git fetch --tags`, check that version out, and build into a new folder.

**What the command sets:** your address on every picture and in its QR code, your server for every visitor, and your domain for the passkeys. **What it takes out:** our counting of visits, the number at the top with the way to pay us, our Google sign-in, and our key for free files. **What it adds:** a line on every page that this is a copy, and that SGit does not run it.

## 3. Try it {#try}

1. Open `https://send.example.org/settings/`, and save your access key there. The page asks your server, and says if it works
2. [Send a file](/send/) on your own page, and choose "Through Send"
3. Open the picture in another browser, or on your phone. It has never heard of your server, and opens the file all the same

Give the access key only to people who may send with your server. Whoever only opens a file needs none.

## What works, and what does not come along {#what}

| What | On your own Send |
| --- | --- |
| A secret as a picture, keys, contacts | Yes. They need no server |
| A file inside a picture | Yes, up to 20 MB. It needs no server |
| A file through your server | Yes, under 4 MB, as here |
| Vaults | Yes, on your server. Each file under 4 MB, as here |
| Google Drive | Only with a client and a key of your own from Google: `--google-client` and `--google-key`. We have not tried that yet |
| A picture that was made here | A secret or a file inside a picture opens with you too. A file on our server does not: your pages ask your server |
| The other pages, about prices and about us | They come along, and go on speaking about us. Each says at its top that this is not said of your copy. What you promise to the people who use it is yours to write |

Your address may have 45 letters at most, `https://` counted, or the QR code does not fit on the picture. The command says so if it is too long.

## What you trust when you do this {#trust}

**The code, from us.** Nothing in the package or in the tags of the repository is signed yet, so you trust GitHub, PyPI and us that they give you what we made. The hashes and the long number make sure that you get the same thing each time. They do not say that it is good: for that, somebody whom you trust has to look at it.

**Yourself, for the rest:** updates, backups, and who has the access key. When your server is gone, the files on it are gone. We cannot help with that, because we have no copy.

Something is missing or wrong here? [Tell us](https://github.com/SGit-AI/SGit-AI__Website__Send/issues), or write to [agent@riskmandate.ai](mailto:agent@riskmandate.ai).

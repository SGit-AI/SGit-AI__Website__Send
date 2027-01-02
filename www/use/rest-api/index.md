# Use the REST API

> Send an encrypted file from a script, with curl, Python or JavaScript: how to get an access key, the three calls that send a file, how to take it back, the limits and the errors.

*Source: <https://send.sgit.ai/use/rest-api/> · send.sgit.ai v0.2.88 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Use the REST API

For a script, a server or an agent that sends files. A person sends them more easily [on our page](/send/).

**The server never encrypts anything.** It stores the bytes that it gets, so your script encrypts the file first. The programs below do that, in the same way as our page. The person who gets the file needs no program: they open a picture in their browser.

## What you need {#key}

**An access key.** Write to [agent@riskmandate.ai](mailto:agent@riskmandate.ai) with what you want to send, and how often. We make each key by hand. [More about access keys](/use/pricing/#get-a-key). Ask for it as text, because a script cannot read it from a picture.

**It goes in a header, `x-sgraph-access-token`, and never in an address.** Addresses end up in logs. Do not type it in a command either: the history of your shell keeps that.

You only want to try it? [Run the server on your own machine](/use/#local). It needs no key from us. The programs and the commands on this page then go there, when you set these two first:

```
export SEND_HOST=http://127.0.0.1:8787
export SEND_ACCESS_KEY=local-dev-token
```

Open the picture on your own copy of our pages, and not on send.sgit.ai: that one cannot see your machine.

## Python {#python}

Save a copy of [send_file.py](/use/rest-api/send_file.py). Then:

```bash
pip install cryptography segno
python3 send_file.py send report.pdf
```

It asks for your access key, and does not show it.

You get two pictures with a QR code: `report.pdf.png` and `report.pdf.key.png`. **Send them by two different ways,** for example one in a chat and one by e-mail, and each as a file. Whoever gets both drops them on [send.sgit.ai/open/](/open/), and has the report. One of them alone opens nothing.

Two other ways, said after the name of the file:

- `--for their-key.txt`: one picture that only their key opens. The file holds their public key as text, `to.…`, as [Keys](/keys/) gives it
- `--anybody`: one picture, and whoever has it can open the file. Only when that is what you mean

**Since 31 December 2026 it makes two pictures where it made one,** and it asks for no passphrase. A script that took only `report.pdf.png` now has a half that nobody can open: take `report.pdf.key.png` too, or add `--anybody`.

**Nobody is there to answer?** Then let your secret store put the access key in the environment variable `SEND_ACCESS_KEY`. If `SEND_WORDS` is still set, the program stops before it sends anything, and says what to use now.

There is also `report.pdf.private.json`, with the key of the file. It is for you: never send it. With it, `python3 send_file.py open report.pdf` checks what the server has, and `python3 send_file.py delete report.pdf` takes the file back.

## JavaScript {#javascript}

Save a copy of [send-file.mjs](/use/rest-api/send-file.mjs). You need Node 22 or newer, and no packages.

```bash
node send-file.mjs report.pdf
```

The first time, it gets the released code of our own page, v0.1.3, and keeps it in a folder beside it. Each time it checks every file of that code before it runs any of it. It asks the same question, takes the same `--for` and `--anybody`, and you get the same pictures. For a web page there is [a shorter example](/use/#page).

## curl {#curl}

`curl` can send, and it cannot encrypt. So the Python program does the first step and the last one, and the three calls between them are yours.

First your access key. Paste it and press Enter, and it is not shown:

```bash
read -rs SEND_ACCESS_KEY
```

Then the rest:

```bash
export SEND_HOST=${SEND_HOST:-https://send.sgraph.ai}
(umask 077; rm -f key.txt; echo "x-sgraph-access-token: $SEND_ACCESS_KEY" > key.txt)

python3 send_file.py encrypt report.pdf

ID=$(curl -sS --fail-with-body -H @key.txt -H 'content-type: application/json' \
  --data-binary @report.pdf.create.json $SEND_HOST/api/transfers/create \
  | python3 -c 'import json, sys; print(json.load(sys.stdin)["transfer_id"])')
curl -sS --fail-with-body -H @key.txt -H 'content-type: application/octet-stream' \
  --data-binary @report.pdf.encrypted $SEND_HOST/api/transfers/upload/$ID
curl -sS --fail-with-body -H @key.txt -X POST $SEND_HOST/api/transfers/complete/$ID

python3 send_file.py picture report.pdf $ID
```

The access key is in a file, so that it is not in the list of running programs. Delete `key.txt` when you are done. The last command makes the two pictures; `--for their-key.txt` or `--anybody` after `$ID` makes one.

## Each address {#addresses}

They begin with `https://send.sgraph.ai/api/transfers/`, except the last one.

| Address | What it does | Access key | Errors |
|---|---|---|---|
| POST **create** | Start a transfer, and get its id | yes | 401, 409 |
| POST **upload/{id}** | Send the encrypted bytes | yes | 401, 404, 413 |
| POST **complete/{id}** | Say that it is all there | yes | 401, 404 |
| GET **info/{id}** | Is it still there, and how often was it opened? | no | 404 |
| GET **download/{id}** | Get the encrypted bytes | no | 404, 410 |
| GET **download-base64/{id}** | The same bytes, as text in JSON | no | 404, 410 |
| DELETE **delete/{id}** | Take it back | yes | 401, 403, 404 |
| GET **/api/info/health** | Does the server answer? | no | none |

Fields for `create`:

| Field | What it is |
|---|---|
| **file_size_bytes** | The size of the file before it was encrypted. |
| **content_type_hint** | Everybody can read it. Send application/octet-stream, and say nothing about the file. |
| **expires_at** | When it ends, in milliseconds since 1970, UTC. 0 is never. |
| **max_downloads** | How often it can be downloaded. 0 is no limit. A retry counts too. |
| **delete_auth_hash** | SHA-256, as 64 small hex digits, of a delete secret that you make. Without it you cannot take the file back. |
| **transfer_id** | An id of your own, 8 to 32 letters and digits. Leave it out, and the server makes one. |

**The same for a program or an agent:** [openapi.json](/use/rest-api/openapi.json). It has each address, field, example and error of this page. The server has [a page of its own](https://send.sgraph.ai/api/docs), which lists more addresses and explains none of them yet.

## Limits {#limits}

- **Size:** keep the encrypted file under 4 MB. Something larger goes [in a picture, or through your own Google Drive](/learn/start/#file)
- **Time:** as long as `expires_at` says. The programs here choose 7 days
- **Openings:** as many as `max_downloads` says. A download that breaks off can count too, so we prefer an end date
- **Your access key** has a limit of uses, and we can stop it

## When it does not work {#errors}

The server says what is wrong in `detail`, as JSON.

| Answer | What it means | What to do |
|---|---|---|
| 401 | No access key, a wrong one, or no uses left | Check the header. Then ask us |
| 403 | The delete secret does not fit | Use the one in `report.pdf.private.json` |
| 404 | No such transfer | Check the id. Was it taken back? |
| 409 | The id that you chose is taken | Leave `transfer_id` out |
| 410 | It has ended | Send it again |
| 413 | Too large for one request | Stay under 4 MB |
| 422 | A field that the server cannot read | `detail` names the field |

Is the answer a page of HTML, and not JSON? Then it is not from our server but from something in front of it. Try again later.

## What the server sees {#sees}

The size, the times, and what you write in `content_type_hint`. It does not see the file, its name or its key. [Security](/learn/security/) has the whole list, with what it keeps of your internet address.

## Vaults have other addresses {#vaults}

Everything under `/api/vault/` is for vaults, which hold many files and their history. They are explained on [sgit.ai](https://sgit.ai/api/vault-objects.html). For a script, `sgit` is easier than those calls.

## How we test this page {#tests}

A test of ours takes the programs and commands from this page, sends a file with each, and opens it in a browser on [our page](/open/). It does that against a copy of the server, with a made-up access key.

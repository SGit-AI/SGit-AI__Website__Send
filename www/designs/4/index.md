# Design 4, Workbench

> Type made-up words and see, live, what a server would get: AES-256-GCM made by your own browser. Then the exact facts about Send, and how to check them.

*Source: <https://send.sgit.ai/designs/4/> · send.sgit.ai v0.2.79 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

[send.sgit.ai](/designs/4/)
[How it works](/learn/)[Security](/learn/security/)[Prices](/use/pricing/)[Agents](/use/agents/)[Code on GitHub](https://github.com/SGit-AI/SGit-AI__Website__Send)
[All pages](#index)

# Your browser encrypts it. We store something that we cannot read.

Send a file, or a secret such as a password. It is encrypted on your own device, before it leaves. Type below, and look.

- [**Share a secret**Free, no access keyS](/secret/share/)

- [**Open what I got**Free, no accountO](/open/)

- [**Send a file**With an access key*. Under 4 MB*F](/send/)

## AES-256-GCM, in your browser

Recorded example

### On your device

Type made-up words T

The door code is 4071. See you on Friday.

#### The key: 256 bits
New key K

4a8912e6 bf424fce 88d9034f 3338f003 e4bb9ae7 abb87c8d 558f7b46 acef1099

It stays on this side. For a file, the product puts it in the link, after the # sign.

### What our server would get

00005b6797f67633d89f

0008c6ba29d36e5263ac

00107a21b28731ec9516

0018e7724d219dbcb79a

00208d51c7ff82a664e4

0028207176eb2372c38c

003012f03aee30fef69d

00380b0d5468b038f8ec

0040cc1a7bf969

IV, used once12

Your words, encrypted41

Tag, shows damage16

Bytes in all69

Opened again with this key: the same words.
Damage one byte D

Requests since this page loaded-

Files loaded with the page-

**This page made no request with your words.** See it for yourself: open the network tab of your browser (F12), empty it, and type. The count stays at 0 until you give this page a picture. Then it loads our own scripts that look at pictures. Nothing that you type is stored.

**This is a demonstration,** with the browser's own Web Crypto. It is not the file format of the product. The product uses its own pinned code: [api.send.sgit.ai](https://api.send.sgit.ai). A secret as a picture is encrypted inside the picture, and you send the picture yourself. We get nothing and keep nothing. Whoever gets the picture can read it. So can the chat or e-mail service that carries it, unless the chat is end-to-end encrypted, and so can whoever has its backups. To keep it from them, send two pictures in two different chats, or encrypt it for one person with their key.

## Did somebody send you a picture with a secret?

Drop it on this page, paste it, or choose it. Your browser looks at it, and nothing is sent. You got a link? [Open what I got](/open/).

Choose a picture

## What the server sees when you send a file

It seesIn what form

Sizeof the encrypted file: 28 bytes more than went in

Timewhen it was uploaded

Downloadshow many

Your internet addressa hash, salted daily

Your access keyhashed, to decide if you may upload

Kind of fileonly if you choose to say it

It does not seeBecause

What is in the fileit is encrypted before it leaves

The name of the fileit is encrypted together with the file

The key that opens itit is in the link, after the #, and a browser sends that part to no server

Who gets the linkyou send it yourself. Anybody with the whole link can open the file

This site itself has no cookies and no advertising. It is on GitHub, which sees your internet address, as every host does. [Security](/learn/security/) has the whole list.

## What fits, and for how long

- A file: under 4 MB. Several files go into a vault.

- A secret as a picture: up to 240 bytes with a drawing on it, and up to 1,500 on the page that sends.

- End date: 1, 7 or 30 days, or none.

- Downloads of a file: once, five times, or as often as they like.

- Access key: to send a file, or to write to a vault. We make each one by hand.

If it is not on [the public list of what exists](/about/reality/), it does not exist.

## Check this page

- Look at its source. At the top is the policy that your browser holds it to.

- It starts with `default-src 'none'`, and it allows no `connect-src`.

- So open the console (F12) and try `fetch('/')`. Your browser refuses.

- Read [the script of this demonstration](/assets/designs/4.js). It is one short file.

## The code that encrypts is pinned to one release

Releasev0.1.3

Date2026-12-22

Files48

Bytes387,666

Each file has a SHA-256 in [the manifest](https://api.send.sgit.ai/v0.1.3/manifest.json). Your browser compares, and refuses a changed file. That needs Chrome or Edge 127, Safari 18, Firefox 138, or newer. An older browser runs the code without this check.

### Check one file yourself

`curl -s https://api.send.sgit.ai/v0.1.3/send/send-crypto.js | sha256sum`

It should print this:

`551f55494132e11216d32e51f4d1abecb760c42b5516389908cd5e333ba1487a`

The same number is in [our copy of the manifest on GitHub](https://github.com/SGit-AI/SGit-AI__Website__Send/blob/dev/tools/api-manifest.json).

## Your agent can use it

An agent can send a result to a person, or to another agent. Nobody pastes it into a chat.

- [Agents A](/use/agents/) What to send, and which key goes where.

- [A password as a picture](/use/agents/picture/) The steps, without a trace in its log.

- [/llms.txt](/llms.txt) Every page of this site as markdown.

- [The Python example](/use/rest-api/#python) A transfer, sent and received.

## Run your own server

The code is open. This is the server that our tests use. It keeps all in memory, and forgets it when it stops.

`git clone https://github.com/SGit-AI/SGit-AI__Website__Send__API
node SGit-AI__Website__Send__API/releases/v0.1.3/tests/server.mjs 8787 local-dev-token`

[All the steps, with this site on your machine](/use/#local). There is no bill from us: [Prices](/use/pricing/).

## One key for each thing

TType your own words

EscLeave the box

KMake a new key

DDamage one byte, or repair it

SShare a secret

OOpen what you got

FSend a file

AGo to the page for agents

?Come to this list

They do nothing while you type.

Shortcuts

The switch is for this visit. We do not store it.

[How it works](/learn/)[Security](/learn/security/)[Prices](/use/pricing/)[Agents](/use/agents/)[Who it is for](/for/)[What exists](/about/reality/)[Code on GitHub](https://github.com/SGit-AI/SGit-AI__Website__Send)[This page as markdown](/designs/4/index.md)

DayNight

Content [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), code Apache-2.0. Part of [sgit.ai](https://sgit.ai).

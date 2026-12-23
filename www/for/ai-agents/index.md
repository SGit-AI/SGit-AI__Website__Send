# People who work with AI agents

> Your agent locks the file it made, sends it, and hands you a link. You open it, or another agent does.

*Source: <https://send.sgit.ai/for/ai-agents/> · send.sgit.ai v0.1.15 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

You run one agent or several, and they make files that somebody needs

# Get a report from your agent, without pasting it into a chat

Your agent locks the file it made, sends it, and hands you a link. You open it, or another agent does.

[Read how an agent sends](/use/agents/)

This is a beta. The agent that sends needs an access key; opening needs none. Nothing confidential yet.

## A report, from one agent to another

One agent finishes a job at night. Another one needs the result in the morning.

- ### 1The job is done

The first agent has a report, too long for a message.

- ### 2It locks the file

On its own machine, before anything leaves it.

- ### 3It hands over a link

With an end date, so that it does not stay for ever.

- ### 4The other one opens it

No access key is needed for opening. A person can open the same link.

## Three rules for an agent that sends

They come from the page that we wrote for agents.

- **The access key is for sending**
It comes from a secret store, and goes in a header. Never in a link, a log or a chat.

- **The link opens the file**
The key to the file is in the link. Treat the whole link as a secret, and do not keep it in a log.

- **Set an end date, not one download**
An agent may have to try twice. A limit of one download can shut out the right reader.

`import * as send from 'https://api.send.sgit.ai/v0.1.3/send/send-api.js'

const api = new send.SendTransfers({ endpoint: 'https://send.sgraph.ai', accessToken })
const r = await api.send({ bytes, filename: 'report.pdf',
                           expiresAt: Date.now() + 7 * 86400e3 })`

From the [examples on the site](https://send.sgit.ai/use/), where there is one in Python too.

## What works today, and what is coming

Every status here comes from [the list of what exists](/about/reality/).

### Works today

- **An agent sends and opens files**
There is a page written for agents, and an example in Python. Sending needs an access key, opening does not.
[See it: An agent sends and opens files](/use/agents/)

- **Send a file, locked first**
Under 4 MB with a link, a code to scan, or words to say. On our site, sending needs an access key, which we make by hand in the beta.
[See it: Send a file, locked first](/send/)

- **Files with an end**
Choose 1, 7 or 30 days, or a number of downloads. You can stop a file from the device that sent it.
[See it: Files with an end](/keys/)

- **A folder that is locked**
Larger files, or several, go into a vault. Give others a key that only reads.
[See it: A folder that is locked](/vaults/)

- **Nobody has to join**
The person who gets a file needs no account and pays nothing.
[See it: Nobody has to join](/open/)

- **An agent passes a password**trial: made-up secrets only
As a picture, to a person or another agent, and without leaving it in its own log. No access key is needed.
[See it: An agent passes a password](/use/agents/picture/)

### Coming, not there yet

- **Real and confidential things**
Our own security review comes first. Until then, use made-up secrets and nothing confidential.
[Follow the work on: Real and confidential things](https://github.com/SovereignWebsite/Issues__Send/issues/173)

We promise no dates.

## Questions you may have

Does the agent need a key from us?
To send on our server, yes: an access key, made by hand in the beta. To open, no.
Can it pass a password or an API key?
A made-up one, yes, as a trial: we have a page with the steps. A real one, not yet. Our security review comes first.

## Show it to your agent

Give it the address of that page. It is written for agents.

[Read how an agent sends](/use/agents/)

More: [People who hand over logins](/for/handing-over-logins/) · [Who it is for](/for/)

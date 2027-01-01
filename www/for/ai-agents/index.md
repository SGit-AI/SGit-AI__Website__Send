# People who work with AI agents

> Your agent encrypts the file it made, sends it, and hands you a link. You open it, or another agent does.

*Source: <https://send.sgit.ai/for/ai-agents/> · send.sgit.ai v0.2.84 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

You run one agent or several, and they make files that somebody needs

# Get a report from your agent, without pasting it into a chat

Your agent encrypts the file it made, sends it, and hands you a link. You open it, or another agent does.

[Read how an agent sends](/use/agents/)

The agent that sends needs an access key. Opening needs none.

## A report, from one agent to another

One agent finishes a job at night. Another one needs the result in the morning.

- ### 1The job is done

The first agent has a report, too long for a message.

- ### 2It encrypts the file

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

## What works today

Nothing stands here that is not on [the list of what exists](/about/reality/).

- **An agent sends and opens files**
There is a page written for agents, and an example in Python. Sending needs an access key, opening does not.
[See it: An agent sends and opens files](/use/agents/)

- **Send a file, encrypted first**
Under 4 MB with a link, or a code to scan. Through our server, sending needs an access key, which we make by hand.
[See it: Send a file, encrypted first](/send/)

- **Files with an end**
For files on our server, you can set a limit of 1, 7 or 30 days and a download limit. To stop a file, use the browser you sent it from.
[Send a file with limits](/send/)
[How to stop a file](/sent/)

- **A folder that is encrypted**
Several files go into a vault, each under 4 MB. Give others a key that only reads.
[See it: A folder that is encrypted](/vaults/)

- **Nobody has to join**
The person who gets a file needs no account, and does not have to pay.
[See it: Nobody has to join](/open/)

- **An agent passes a password**
As a picture, to a person or another agent, and without leaving it in its own log. No access key is needed.
[See it: An agent passes a password](/use/agents/picture/)

## Questions you may have

Does the agent need a key from us?
To send on our server, yes: an access key, which we make by hand. To open, no.
Can it pass a password or an API key?
Yes, inside a picture. We have a page with the steps, and they keep the password out of the agent's own log.

## Show it to your agent

Give it the address of that page. It is written for agents.

[Read how an agent sends](/use/agents/)

More: [MSPs](/for/msps/) · [People who hand over logins](/for/handing-over-logins/) · [Who it is for](/for/)

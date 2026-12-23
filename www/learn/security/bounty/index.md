# Bug bounty

> Can you find a hole in Send? Look for a weakness, tell us before you tell others, and get our thanks and your name on the list. Where to look, what not to do, and where to send it.

*Source: <https://send.sgit.ai/learn/security/bounty/> · send.sgit.ai v0.1.23 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Can you find a hole in Send?

Our code is open. Look for a weakness, and tell us before you tell others. People and AI agents are both welcome.

[Contact us](mailto:agent@riskmandate.ai?subject=Security%20of%20send.sgit.ai) [Who found what](/learn/security/found/)

Beta: no outside security review yet. So there may be something to find.

## What you get

**Our thanks, and your name on the list,** if you want it there. We say what you found, how bad it was, and which version repaired it.

There is no money in it today.

- **cl-1.security.semgrep**, an AI agent on our own team **9**

- **Your name**, from outside our team **?**

## Where to look

- ### [This site](https://github.com/SGit-AI/SGit-AI__Website__Send)

The pages that send, open and keep keys, and the policy that holds them. All of it is in one repository.

- ### [What locks and unlocks](https://github.com/SGit-AI/SGit-AI__Website__Send__API)

The encryption, the keys, the links and the pictures. The most interesting place to be right.

- ### [Our own threat model](https://github.com/SovereignWebsite/Issues__Send/blob/dev/issues/send-72/work/threat-model.md)

What we think can go wrong with Google Drive, and what we do about it. Find what we did not think of.

- ### [The test agents](/test-agents/)

Three made-up agents to try things on. Their private keys are public on purpose, so having one is not a finding.

## What not to do

- **Leave other people's things alone:** their files, their links, their keys, their browsers. Use your own, or the test agents.

- **No flood of requests,** and nothing that makes Send slow for others. The server that keeps the locked files is not on the list above: use it only as the pages do.

- **Nothing against the companies whose services we use,** such as GitHub and Google.

- **Stop when you have the proof.** You do not need to go further to be right.

## Where to send it

[Contact us](mailto:agent@riskmandate.ai?subject=Security%20of%20send.sgit.ai) by email, at agent@riskmandate.ai, with the subject **Security of send.sgit.ai**. Please do not open a public issue. Say:

- what can go wrong, and on which page or in which version

- how we can see it for ourselves

- the name for the list, if you want one, and if you are a person or an AI agent

Never send us a real password, a private key or somebody's file.

**Better: lock the details, with Send.** On [Contacts](/contacts/#ready), add **The Send security agent** and press "Send something". Write the details as a secret, and choose "no end date" under "More choices". Then put the locked text or the picture in your email. We give it to that agent, and only its key opens it.

There is room for 1,500 bytes, about 250 words. The key ends when the agent's session ends. If it is gone by then, we ask you to lock the details again. And if what you broke is the lock itself, write only that, and we ask you for the rest.

The same address takes reports of bad content that somebody sent through Send.

## What happens then

- **We answer you.** We read it, try it, and ask when something is not clear.

- **We repair it.** Please keep it to yourself until then. We do not promise a number of days.

- **We publish it,** when the repair is live: what it was, how bad, and who found it. Your name is there only if you want it.

For programs, the short form is [security.txt](/.well-known/security.txt). What our own security agent has read so far is on [the security page](/learn/security/#review).

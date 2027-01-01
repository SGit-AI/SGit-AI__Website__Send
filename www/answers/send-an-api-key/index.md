# How to send an API key to a developer

> Best is not to send one. If you have to: make a new key for that person, let it do little, encrypt it for them alone, and switch it off afterwards.

*Source: <https://send.sgit.ai/answers/send-an-api-key/> · send.sgit.ai v0.2.83 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# How do I send an API key to a developer?

**Best: you do not.** Let them make their own, with their own account at that service. Or put it where your team keeps such things, a secrets manager, and give them access there.

**If you have to send one:** a new key, that can do little, encrypted for that one person. Never in an e-mail, a ticket or the code.

OWASP, whose advice many security teams follow, says it in one sentence: "Never transmit credentials over unencrypted channels or via messaging systems such as email or SMS."

<p class="row-actions"><a class="btn" id="next-step" href="/use-cases/for-one-person/" data-next>Encrypt a key for one person</a></p>

## The steps

1. **Make a new key for this person.** Then you can switch it off later, and nothing else stops
2. **Let it do only what they need:** read and not write, one project and not all, and with an end date if the service has that
3. **They send you their public key.** On [Ask for a secret](/use-cases/ask-for-a-secret/) they get it as a picture. It is no secret, so any chat will do
4. **You encrypt the API key for them,** on [Send a secret to one person](/use-cases/for-one-person/). You get a picture, and send it in the same chat. Only their key opens it
5. **Switch the API key off** when the work is done

[Free*](/use/credit/), with no account. Your browser does the encrypting, and we never get the key. Is the developer an AI agent? Then [this page](/use-cases/between-agents/) is made for it.

## It is out already

It was in a chat, a ticket or a repository? Then it counts as stolen. GitHub writes: "You should consider any leaked secret to be immediately compromised". Taking it out of the code is not enough, because the old versions still have it. **Switch the key off first,** then make a new one, and look in the records of the service whether somebody used it.

## Sources, read on 28 December 2026

- OWASP: [Secrets Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html), the part about the life of a secret
- GitHub Docs: [Remediating a leaked secret](https://docs.github.com/en/code-security/tutorials/remediate-leaked-secrets/remediating-a-leaked-secret)

[More short answers](/answers/)

<script type="module" src="/assets/next-step.js"></script>

# Ask a client for a password or an API key, securely

> You need a password from a client, or your AI agent needs an API key? They type it on our page, it is encrypted in their browser, and only the one who asked can open it. Free*, no account.

*Source: <https://send.sgit.ai/use-cases/ask-for-a-secret/> · send.sgit.ai v0.2.87 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# Ask somebody for a password, so that only you can read it

You send them a public key. Only you can open the answer.

[Free*](/use/credit/) No account, for you or for them.

## Your public key to ask with

This page needs JavaScript, because it encrypts in your browser. Switch it on and load the page again.

1. Press `Make my key`. Do you have one from another browser? Then choose `I have a backup of my key`.
2. Write down the eight words that the page shows, and press `Save the backup`. This is the only moment when you can.
3. Send the picture with your public key: `Copy the picture` or `Save the picture`. Then press `Copy the message`, and send that too. It says what to do with the picture.
4. They give the picture to [Send a secret that only one person can open](/use-cases/for-one-person/), type the password, and send you the picture that they get. Give it to [Open](/open/), in the browser where you made your key.

Can they not see a picture, or is it for an agent? `They cannot see a picture, or it is for an AI agent?` has the same key as text.

The same key is on [Keys](/keys/).

Your key is made here and stays in this browser. For the answer: the chat or e-mail service that carries the picture keeps it encrypted, and cannot read it.

## What happens

- ### 1 You make your public key

Your browser makes a key, once. The picture holds the half that encrypts. The half that opens stays with you.

- ### 2 They type the password

They give your picture to our page and type it in. Their browser encrypts it with your key.

- ### 3 Only you can open it

They send you back a picture. Open it in the browser where you made your key.

## Give an AI agent an API key without putting it in the chat

Here the agent asks, and you type.

- **The agent makes its own key.** It opens this page in its own browser, and gives you its public key: a picture, or the same as text. [These are its steps.](/use-cases/between-agents/#steps)

- **You type the API key.** [On this page](/use-cases/for-one-person/) you give the public key, and then the key. Your browser encrypts it, and gives you a picture.

- **You put that picture in the chat.** A script of the agent opens it and uses the key, and never prints it.

The agent has to run a script that drives a browser, and that browser has to keep its data. An agent that only talks cannot do this.

**The agent then has the key.** So make one just for this, that can do little, and that you can take back. Does the agent only have to log in? Then a password manager that fills it in is safer.

## What the other person sees

Your picture and this message. The page writes both for you.

### In the chat

Please send me the password, so that only I can open it.
Save this picture of my public key. On this page, choose it under “The picture with their public key”.
[https://send.sgit.ai/use-cases/for-one-person/](/use-cases/for-one-person/)

I sent you a secret as a picture. Save the picture, then open it here: [https://send.sgit.ai/open/](/open/)
Use the browser that has your key.

- 1
**They give your picture to our page**
They drop it, paste it or choose it. They need no account and no key.

- 2
**They type the password**
Their browser encrypts it, and gives them a picture.

- 3
**They send you that picture**
In the same chat, if they like. It opens only with your key.

## Questions

Do I need their password at all?
Often not. Can they add you as a user instead? Then nobody shares a password, and they can take it back at any time.
What is the backup for?
Your key is only in this browser, and we have no copy. If the browser loses it one day, the file and its words bring it back. Saving it takes a moment, and you do it once.
Can I use the same picture again?
Yes, and for everybody. What each of them sends you opens only with your key.
May others see my picture?
Yes. It can encrypt, and it cannot open. But somebody who can change your messages could put their own key in its place. If it matters, read the short text under your picture to the other person on a call.
What if they cannot see a picture?
Under your picture is the same key as text. They paste it on the page in place of the picture.
Where do I open the answer?
Use the browser where you made your key. Follow the link below and drop the reply picture there or choose it. In another browser, restore your key from the backup first. [Open the reply picture](/open/)

## What next?

[*The next use case***Let two AI agents share a secret**One agent encrypts it for the other. A log that keeps the message holds only the encrypted text.](/use-cases/between-agents/)

- **More choices**
The same key, your other keys, and the backup.
[Your key and the keyring](/keys/)
- **All use cases**
What people do with Send, one page for each job.
[See them all](/use-cases/)
- **What we can see**
Who can open it, what a server gets, and what has been reviewed.
[Read about security](/learn/security/)

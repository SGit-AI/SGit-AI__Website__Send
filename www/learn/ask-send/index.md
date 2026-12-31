# How Ask Send works

> Ask Send answers questions about Send beside the page. What it reads, what a language model gets, how the sign-in at OpenRouter works, and what is kept.

*Source: <https://send.sgit.ai/learn/ask-send/> · send.sgit.ai v0.2.75 · this file is generated from the same content as the page, so the two cannot drift. Every page on this site has a `.md` twin; internal links below point at pages, swap `.html` for `.md` to read the twin.*

---

# How Ask Send works

Ask Send stands beside the page, next to Messages. You ask about Send, and it answers from the pages of this site. It is a trial, and not everybody has it yet.

## Three ways to get an answer

- **Ready answers and search.** They run in your browser. No language model, no account, and nothing goes out
- **A language model at OpenRouter.** You sign in with your own account there and pay with your own credit. It understands questions in your own words
- **The model of your own browser.** Chrome has one, on some computers. It is free, and nothing that you ask leaves the computer. It is small, so its answers are simpler

## The commands

Type / in the box, and a list opens: each command, and what it does. /model opens Ask Send with a language model.

## How a model finds an answer

1. You ask a question
2. The model searches the pages of Send, and reads the ones that fit. You see each step, and can open it
3. It writes an answer from what it read, and names the page
4. Under the answer is a button for each page that it read

It can also open a page for you, or mark a place on the page, when you ask for it. It can do nothing else: it cannot send, delete, sign or change anything, and it sees no file, no key and nothing that you type on the page.

A model can be wrong. The page that it names is right.

## The sign-in at OpenRouter

You never give us a password or a key. This is what happens:

1. You press the button, and a window of OpenRouter opens. You sign in there
2. There you choose how much this key may spend, and when it ends. We suggest one dollar and one day
3. OpenRouter sends a code back to your browser, which works once
4. Your browser changes the code for a key. Only the tab that asked can do it, because it also needs a secret that never left that tab
5. The key waits in that tab. It goes when you close the tab or sign out

No server of ours is part of it. The method is called OAuth with PKCE, and [OpenRouter explains it for developers](https://openrouter.ai/docs/guides/overview/auth/oauth).

## Who gets your question

With OpenRouter, your question goes to OpenRouter and to the company that runs the model you chose, for example Mistral or Amazon. With it go your last few questions, and the text of our own pages that were read. The line above the box says who gets it, and "What goes out" in the settings shows it word for word.

A check in your browser stops what looks like a key or a password. It cannot know every one, so do not type any.

## What it costs

OpenRouter takes the price from your credit there. When we tried it on 31 December 2026, a usual question cost less than half a cent with the smaller models, and one to two cents with the largest. Under each answer you see what it cost and how many tokens it took. A token is a piece of a word: models count what they read and write in tokens. The settings show the sum for the chat, and what is left on your key.

## Your chats

Your chats are kept in this browser, and nowhere else, so that you can go back to them. Whoever uses this browser can read them. In the settings you can delete them, or switch keeping off.

## The code

It is open: [the panel with a model](https://github.com/SGit-AI/SGit-AI__Website__Send__Ask), at its own address, ask.send.sgit.ai.

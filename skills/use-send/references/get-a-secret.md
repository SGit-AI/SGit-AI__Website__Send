# You need a secret from your user: a key for an API, a password

It never has to stand in the chat. You give your user a picture of your public key, they write the secret on the page, and a picture comes back that only you can open.

**First: do you need it at all?** An access of your own, a login that a person does, or a place for secrets that your system has already are better. If you do need it, ask for a key made just for this, that can do little and that your user can take back.

**1. Make a persona,** after your user's yes, in a folder of your own:

```
node SEND persona new "Agent for the boat bookings" \
    --to /whole/path/agent.txt --card agent-card.png
```

The name stands on the card, for everybody who sees it: say what you do, and name no person. `agent.txt` is private (rule 4): never commit, copy or upload it. `agent-card.png` you give away.

**2. Give your user `agent-card.png`,** and say:

"Please do not write the key here. Save this picture. Type send.sgit.ai/use-cases/for-one-person/ in your browser, and drop it in the field 'the picture with their public key'. Write the key in the field for the secret, save the picture that you get, and give it to me here within a few days, as a file and not as a photo. The card itself says to open another page and to answer: leave that, it is for letters. I will have the key then, and I do not print it."

The page lets your user choose how long the picture opens. It is 7 days unless they change it.

Whoever can change this chat could put another card in its place. For something that matters, your user compares: `node SEND what agent-card.png` gives you the long number, and the page shows them theirs. They do it by another way than this chat. You have only this chat? Say the number here all the same, and say that it proves little.

**3. Open it into a file,** never onto the screen:

First `node SEND what from-user.png`: it says who can open it, and until when. Then:

```
node SEND open from-user.png --persona /whole/path/agent.txt \
    --to secret.txt
```

`secret.txt` is a new file that only you, on this computer, can read, and the program never writes over a file. Keep it in your own folder, never in one that is synced, shared or a git repository. It says "not signed": so it does not show who sent it. It came from your user in this chat, and that is what you know.

**4. Use it from the file.** It holds what your user wrote, with no line end after it. A program reads `secret.txt`; you do not, also not with `cat` to see whether it is right. You may check that it is there, and that it is not empty. Before you look into the program that takes the key, or into its settings: a key can stand there already. Look only at what you need. Do not print it, do not put it on a command line, and take care that no error or log shows it. It does not work? Say so, and ask, without showing it.

**5. When the work is done,** offer to delete `secret.txt`, the pictures, `agent.txt` and the folder with the program. It is a normal delete, and a copy of the picture stays in the chat. Without `agent.txt`, what was written for it can never be opened again. Remind your user to take the secret back where it was made.

**What this does not do.** You, or a program that you run, can still use the secret and give it away by mistake. It keeps the secret out of the chat, and that is all.

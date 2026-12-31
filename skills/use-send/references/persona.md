# A persona of your own

To be written to, or to sign, you need a key. `node SEND persona new NAME --to FILE --card card.png` makes one. Ask your user first, and where the file goes: whoever has it is that persona. Give away only the card. Never use the persona of your user as your own. A person makes theirs on the page. When your user wants you to make it for them all the same, do it, and say that it was in your hands.

With `--persona FILE`, a secret for a key card is signed. With `--from their-card.png`, `open` says whether that key signed it.

The program does not put the file into a git repository. Rule 4 of SKILL.md is for this file: you give its path, and never open it.

## Who signed it?

```
node SEND open picture.png --persona FILE --from their-card.png
```

It says which key signed, and whether that is the key of the card. It says CAREFUL when it does not fit: tell your user that first. It does not say who the person is: "Whose key is it?" in SKILL.md does. A file in a picture can be signed too, and is not kept when its signature does not fit.

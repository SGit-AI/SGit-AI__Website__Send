---
title: When something goes wrong
description: What you see when a link, a picture, a passphrase or a file does not work on send.sgit.ai, why it happens, and what you can do. Also when nothing can be done.
---

# When something goes wrong

Find what you see. Each answer says why it happens and what to do. Sometimes nothing can be done, and then we say that.

**You got something**

- [I only got the home page, or a piece of a link or of encrypted text](#full-link)
- [The picture does not open](#picture)
- [The passphrase does not open it](#passphrase)
- [The link ended, or was used up](#ended)
- [It asks for a key, or the key is wrong](#key)
- [It is for me, and this browser does not have my key](#other-key)

**You send something**

- [The access key is missing or wrong](#access-key)
{{free:- [No free files are left](#no-free)
||}}- [The file is too large](#too-large)
- [The text is too long for a picture](#too-long)
- [I lost the picture or the link](#lost-link)
- [I sent it to the wrong person](#wrong-person)

**On both sides**

- [No connection](#connection)
- [I cleared my browser](#cleared)

## You got something

### I only got the home page, or a piece of a link or of encrypted text {#full-link}

**You see** the page with nothing to open, or one of these:

- "This is only the address of a page. Is there a picture with it? Choose the picture. If not, ask the sender for the full link."
- "This page does not know that link. It may be damaged or incomplete. Copy the whole link again, or ask the sender for it."
- "The key in this link is damaged or incomplete, so nothing was opened."
- "This secret is damaged or incomplete. Copy all of it again, or ask the sender for a new one."
- "This is not complete"

**Why:** a full link has a `#`, and a long row of letters and digits after it. That part opens what was sent. Encrypted text is such a row too, and starts with `s.` Somebody copied only the beginning, or a chat cut the end off.

**What to do:**

1. Go back to the message, and copy the link or the text again, from the first letter to the last.
2. Is there no `#` in the link? Then there may be a picture with it: [the picture is what opens](#picture). If there is none, ask the sender for the full link.

We cannot find the missing part for you. We do not have it.

### The picture does not open {#picture}

**You see** one of these:

- "This is not one of our pictures: we found no secret in it."
- "There may be a code in this picture, but we could not read it."
- "This picture is very small, so we could not read it."
- "There is no secret in this picture that we can find."

**Why:** the secret is in the small coloured marks of the drawing, or in the code. Many chats show a small preview first. If you save the preview, the marks are too small to read. It is the same when a part of the picture is cut off.

**What to do:**

1. Open the picture large in the chat, and save it from there.
2. Choose the saved picture on [Open](/open/).
3. If that does not help, ask the sender to send it again. As a file is best, if the chat can do that.

A picture that was cut cannot be repaired. The missing part is not in it.

### The passphrase does not open it {#passphrase}

**You see:** "It did not open. Check each word, and the order, with the sender."

**Why:** a word is wrong or missing, the order is different, or the words belong to something else. Each new link or picture has its own words, unless the sender typed the same ones again.

**What to do:**

1. Call the sender, and read the words to each other, one by one.
2. Did our page make the words? Then capital letters and commas do not matter. If the sender made them up, they do.
3. If every word is right, ask for a new link or picture.

You can try again as often as you like. A wrong passphrase does not use up a download.

If nobody has the words any more, nothing can be done. The page does not keep them, and we never had them. The sender has to send it again.

### The link ended, or was used up {#ended}

**You see** one of these:

- "This link has ended, or it was downloaded as often as it may be. EGONE"
- "The server does not have this file. The link has a mistake in it, or somebody stopped it. ENOTFOUND"
- "This secret is past its end date"

On our page for files you see it after you press "Open it". The word in capital letters at the end is for people who write programs.

**Why:** the sender chooses for how long a link works, and how often the file can be downloaded. If it was once, the first download used it up. The sender can also stop a link. And the server finds nothing when the first part of a link has a mistake in it.

**What to do:** copy the link once more from the message. If you see the same again, ask the sender to send it again.

### It asks for a key, or the key is wrong {#key}

**You see** "Now drop the picture with the key here", a box with "The key, which travelled separately", or one of these:

- "This picture is the key of another file. Look for the one that belongs to this link."
- "This link has no key in it. Paste the key that you got apart from it. EKEY"
- "This key does not open the file. EDECRYPT"

**Why:** the sender gave you the link in one place, and the key in another: as a picture, or as text. Or the end of the link was lost, and the key was in it.

**What to do:** look in your other chats and in your e-mail for a picture that says "The key to a file". Save it, and drop it on the page of the link. Or look for 43 letters and digits, and copy all of them into the box under "I got the key as text". If there is neither, ask the sender.

Without the key nobody can open the file. We do not have it.

### It is for me, and this browser does not have my key {#other-key}

**You see:** "This file is encrypted for one person, and their key is not in this browser." For a secret it says "This secret".

**Why:** the sender encrypted it for one key. A key lives in the browser where it was made. This is another browser, another device, or a browser that was cleared.

**What to do:**

1. Open it in the browser where you made your key.
2. Or bring the key back here: choose the backup file, type its words, and press "Bring my key back".
3. Did you never make a key? Then it was encrypted for somebody else, or for a wrong key. Tell the sender.

If the key is gone and you have no backup, nothing can be done. Nobody can open it, and we cannot either. [Make a new key](/keys/), give the sender your new link, and ask them to send it again.

## You send something

### The access key is missing or wrong {#access-key}

**You see** one of these on [Send](/send/):

{{free:- "For a vault, or on another server, you need an access key of your own"
||- "To send a file through our server you need an access key"
}}- "To send a file you need an access key." It stands beside the button, and you cannot press the button.
- "Your access key has a letter or a sign that cannot be right. Paste the whole key again."
- "The access key is missing or wrong. Put the right one in Settings. EAUTH"

**Or you see** one of these in [Settings](/settings/):

- "This access key has a letter, a space or a sign that cannot be right."
- "does not accept this access key. Copy the whole key again. If it is right, it can have ended. EAUTH"
- "so we do not know if it works. Try again later."

**Why:** {{free:one small file is free, and for everything else you need an access key of your own. This browser has none, or the one that it has is not right.||you need an access key to send a file through our server. This browser has none, or the one that it has is not right.}} An access key can also end. In the last case the server gave no answer, so nobody knows yet.

**What to do:**

1. Copy the whole access key again, and paste it in [Settings](/settings/). Look for a space or a missing letter.
2. Press "Save and check". The page asks the server about the key, and that does not use it up. When all is well it says "this access key works".
3. You have no access key? [Request one by email](/use/pricing/#get-a-key). We make each one by hand, so it is not there at once.

You need no access key to send a file of up to 20 MB inside a picture, or one of up to 100 MB through your own Google Drive: choose it on [Send](/send/). And none for a short text, such as a password: choose "Share a secret" there.

{{free:### No free files are left {#no-free}

**You see** on [Send](/send/): "No free files are left for now."

**Why:** whoever has no access key can send one file under {size}, for {life}, with a key that is ours. All visitors share it, and it has a number of uses. They are used up for now. You did nothing wrong. Your file was not handed over, and there is no link.

**What to do:** one of these.

- Try again later.
- Is it a short text, such as a password? Choose "A secret" on [Send](/send/). That needs no key.
- Use an access key of your own: put it in [Settings](/settings/). You have none? [Request one by email](/use/pricing/#get-a-key).

||}}### The file is too large {#too-large}

**You see** one of these, under the file:

- "This file is 21 MB. A picture takes up to 20 MB, your own Google Drive 100 MB."
- "This file is 21 MB. That is too large for a picture. Open Send in your browser, and choose the file again there: it can go to your own Google Drive." This is inside another app, such as LinkedIn.
- "This file is 4.77 MB. A file has to be under 4 MB, also in a vault."{{free: Without an access key of your own you see: "A free file has to be under {size}."||}}

**Why:** each way has its own limit.

- **A picture** holds a file of up to 20 MB. It is made in your browser, and nothing is uploaded.
- **Our server** takes less than 4 MB for each file. A vault does not change that.
- **Your own Google Drive** takes up to 100 MB.

**What to do:**

- Up to 20 MB: choose "Make the picture".
- Up to 100 MB: send it through your own Google Drive. Inside another app Google does not let you sign in. So first open Send in your browser: look for three dots, an arrow or a compass in the corner of the app's window, and choose "Open in browser". Then choose the file again there.
- Over 100 MB: make the file smaller. Save a photo in a smaller size, or put a document into a zip file. Several files and folders go together, as one zip.
- With an access key, files that are each under 4 MB can also go into a vault one by one, under "More choices".

A long film does not fit, and there is no way around it here today.

### The text is too long for a picture {#too-long}

**You see:** "This is too long for a picture. Make it shorter, or send it as a file."

**Why:** a chat makes a picture smaller. Then small marks cannot be read any more. So a picture has room for 1,500 bytes on [Send](/send/), and for 240 on [the page with the drawings](/secret/share/). A plain letter takes 1. A letter like é, or an emoji, takes more.

**What to do:** make it shorter until the count is right, or send it in two pictures. Or save the text in a file, and send the file.{{free:|| For that you need an access key.}}

### I lost the picture or the link {#lost-link}

**You sent a file:** open [Keys](/keys/) in the browser that you used. Under "Transfers sent", there are "Copy link" and "Copy key" beside the file. Send them in two different chats. The page that opens the link takes the key under "I got the key as text".

**You sent several files, in a vault:** open [Vaults](/vaults/) in that browser. Press "Open", and then "Copy link".

**You sent a secret:** our page kept no copy. If the picture is not in your chat, make a new one.

**Somebody sent it to you:** ask them for it. We cannot look it up.

### I sent it to the wrong person {#wrong-person}

**A file: you can stop it.**

1. Open [Keys](/keys/) in the browser that you used.
2. Do you want to know if somebody downloaded it? Press "Open" first, and then "Was it opened?". It says "Downloads so far". Do not press "Open it": that counts too.
3. Press "Revoke transfer". The page then says: "the server deleted it". In your list it says "stopped on" and the day. Whoever opens the link after that sees "The server does not have this file. The link has a mistake in it, or somebody stopped it. ENOTFOUND".

It needs your access key in the same browser. Without it you see "Revoking needs the access key".{{free: A free file ends by itself after {life}.||}}

**What that does not undo:** whoever downloaded the file before still has it. We cannot take it back from them.

**Several files, in a vault:** our pages have no button that stops a link to a vault. Whoever has the link can read all files in it. Put nothing more into that vault.

**A secret: nobody can take it back.** It is in the picture itself. If it is a password, change the password now. If it has a passphrase and you did not say the words yet, do not say them.

**It was encrypted for one person, and you sent it to another:** the other person cannot open it without that key.

## On both sides

### No connection {#connection}

**You see** one of these:

- "The server could not be reached. Look if your internet works, and try again. ENETWORK"
- "No connection to the server. Nothing was sent. Try again. ENETWORK"
- "No connection to the server. The sending was not finished, so there is no link. Try again. ENETWORK"
- "The code that this page runs did not load from api.send.sgit.ai."
- "This page did not load"

**Why:** your browser got no answer. Your internet is off or weak, something on the way blocks our server, or the server does not answer.

**What to do:**

1. Open another website. If that does not work either, it is your internet.
2. Load our page again, and try once more.
3. Try another network, for example your phone in place of the network at work.
4. Look in [Settings](/settings/), under "The server". For most people it is send.sgraph.ai.

If the page shows no link after you pressed "Encrypt and send", there is nothing to hand over yet. Send it again.

### I cleared my browser {#cleared}

**You see** on [Keys](/keys/): "This browser keeps no keys for you yet."

**Why:** your key, your contacts, your access key and the list of what you sent are only in your browser. We have no copy. Some browsers clear by themselves: Safari does it when you do not use a site for 7 days.

**What to do:**

- **Your own key:** on [Keys](/keys/), choose "I have a backup of my key". You need the backup file and its words. Without a backup the key is gone, and what was encrypted for it stays encrypted.
- **The list of what you sent, and the keys of your vaults:** if you saved them before with "Export as JSON", choose "Import a JSON export" on [Keys](/keys/). If not, they are gone. You cannot stop those links any more, and you cannot add to those vaults.
- **Your contacts:** if you saved them as a file, bring them back on [Contacts](/contacts/). If not, ask each person for the picture with their public key again.
- **Your access key:** paste it again in [Settings](/settings/). If you do not have it any more, [write to us](/use/pricing/#get-a-key).

Links that you gave to people do not need your browser. Clearing it does not stop them.

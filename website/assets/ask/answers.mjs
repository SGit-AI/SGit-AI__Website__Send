/* answers.mjs: the ready answers of Ask Send (Issues__Send #933, #951): what people ask first, to press and not to type. No model, no key, nothing leaves the browser.
 *
 * `says` holds sentences of our own page, WORD FOR WORD, and `page` is where they stand. Their Portuguese is the one of that page: the build finds it in website/lang/pt/ (tools/lang.py), and stops when it cannot. So it stands once, and an answer changes with its page. tests/test_ask.mjs reads the built pages and fails when one is gone:
 * so the panel never says more than the site does. To change an answer, change the page first. The first questions are by cl-2.send.conductor (#951, part 6).
 * `on`: the pages that offer the question. `more`: words that people use and our page does not, for the search. */
import { w, s } from './words.mjs'
export const ANSWERS = [
    { id: 'what-i-sent', page: '/sent/', on: ['/', '/send/', '/open/'], q: w('Where do I see what I sent?'), more: w('list history find file'),
        says: [s('The files that you sent from this browser. The list stays here. It is on no other device, and we cannot see it.')] },
    { id: 'you-read', page: '/', on: ['/', '/send/', '/learn/'], q: w('Can you read what I send?'), more: w('see privacy private spy people of Send'),
        says: [s('No. The key is in the picture that you send, and we never get it. Anybody who has the picture can open the file, and often the chat service can too, so send it to the right person.')] },
    { id: 'safe-to-open', page: '/open/', on: ['/open/'], q: w('Somebody sent me a picture. Is it safe to open?'), more: w('virus harm danger trust'),
        says: [s('Nothing in a file can run as a program here: this page allows only its own scripts.'), s('If you are not sure, call the person that you think sent it, before you open it.')] },
    { id: 'does-not-open', page: '/learn/problems/', on: ['/open/', '/sent/', '/learn/'], q: w('My friend cannot open the picture. What went wrong?'), more: w('does not work broken error link fails'),
        says: [s('A chat that sends it as a photo makes it smaller, and then the file is lost.'), s('ask the sender to send the same picture once more, and to attach it as a File or a Document.')] },
    { id: 'take-back', page: '/learn/problems/', on: ['/sent/'], q: w('I sent it to the wrong person. Can I take it back?'), more: w('stop sharing delete undo cancel revoke mistake'),
        says: [s('A file that is whole inside its picture: nobody can stop it. Nothing of it is on a server.'), s('whoever downloaded the file before still has it.')] },
    { id: 'where-file', page: '/learn/security/', on: ['/learn/'], q: w('Where does my file go? Is it on a server?'), more: w('stored kept cloud upload'),
        says: [s('The encrypted file is in the picture, up to 20 MB, and no server of ours gets it.'), s('SG/Send keeps the encrypted file until it ends, and cannot read it.')] },
    { id: 'price', page: '/use/pricing/', on: ['/', '/use/pricing/'], q: w('What does it cost? Do I need an account?'), more: w('price free pay money sign up register'),
        says: [s('Opening is free. You need no account and no access key.'), s('Sending a file inside a picture is free*, up to 20 MB: no account, no server.')] },
    { id: 'five-pounds', page: '/use/credit/', on: ['/use/pricing/', '/use/credit/'], q: w('It says £5.00 at the top. Do I have to pay?'), more: w('number top owe charged money'),
        says: [s('Paying is not open yet. Nothing waits for it: everything works.')] },
    { id: 'how-large', page: '/', on: ['/send/'], q: w('How large can my file be?'), more: w('size limit big MB maximum'),
        says: [s('Up to 20 MB inside a picture, with no account. Up to 100 MB through your own Google Drive.')] },
    { id: 'why-google', page: '/learn/google-drive/', on: ['/send/', '/learn/google-drive/'], q: w('What can Send see in my Google Drive?'), more: w('account permission sign in access'),
        says: [s('One permission, and no more: the files that were made with this sign-in. Send cannot see the rest of your Drive')] },
    { id: 'photo-place', page: '/tools/photo-data/', on: ['/send/'], q: w('Does my photo still say where it was taken?'), more: w('location place gps hidden data remove'),
        says: [s('When you send a photo with Send, this is taken off by itself, before the photo is encrypted. You can still choose to send it as it is.')] },
    { id: 'password', page: '/use-cases/send-a-password/', on: ['/', '/send/'], q: w('How do I send a password?'), more: w('secret wifi login code pin give best way'),
        says: [s('Put it in a picture, and send the picture in a chat that only the right person reads. Whoever has it can read the password.')] },
    { id: 'numbers-differ', page: '/learn/security/', on: ['/learn/security/'], q: w('We compared the numbers, and they are not the same. What now?'), more: w('different key contact check compare'),
        says: [s('Compare it on a call: if it differs, stop. Somebody may have changed a key on the way, or one of you has made a new key, and then you swap again.')] },
    { id: 'cleared', page: '/learn/problems/', on: ['/learn/problems/', '/open/'], q: w('I cleared my browser. How do I get my key back?'), more: w('lost gone deleted backup restore new phone'),
        says: [s('on Keys, choose "I have a backup of my key". You need the backup file and its words. Without a backup the key is gone, and what was encrypted for it stays encrypted.')] },
    { id: 'shared-computer', page: '/sent/', on: ['/sent/'], q: w('I share this computer. Can others see what I sent?'), more: w('family work public library'),
        says: [s('Whoever uses this browser can see this list, and can open the files.'), s('There you can also save them, or remove everything from this browser.')] },
    { id: 'my-agent', page: '/use/with-your-agent/', on: ['/use/with-your-agent/', '/learn/'], q: w('Can my AI agent open a picture, or make one?'), more: w('assistant bot automatic script'),
        says: [s('An AI agent that can run programs can open our pictures, and make them.'), s('You need no account for any of this. Copy the words, and give them to your agent.')] },
]
/** The first letter large, because a sentence of a page can begin after a colon. */
export const said = (a, lang) => a.says.map(x => x[lang]).map(x => x[0].toUpperCase() + x.slice(1))
/** What a page offers: its own questions first, and then those of the home page, three in all. */
export const offered = path => [...ANSWERS.filter(a => a.on.includes(path)), ...ANSWERS.filter(a => a.on.includes('/') && !a.on.includes(path))].slice(0, 3)

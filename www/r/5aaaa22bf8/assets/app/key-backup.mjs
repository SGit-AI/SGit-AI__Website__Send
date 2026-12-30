/* app/key-backup.mjs, with its comments: website/assets/app/key-backup.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const backupText = (print, sealed, now = new Date()) => ['A backup of a key for send.sgit.ai. It is encrypted with words that are not in this file.', '', `Key: ${print}`, `Made: ${now.toISOString().slice(0, 10)}`, '',
    'To bring the key back: open https://send.sgit.ai/keys/ and choose "I have a backup of my key".', 'Then give it this file, and type the words.', '', sealed, ''].join('\n')
export const backupName = print => `send-key-backup-${print.slice(7)}.txt`

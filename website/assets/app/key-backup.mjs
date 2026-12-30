/* key-backup.mjs: the file of a backup of one key, encrypted with words that are not in it (mykey.js since issue 418). One text for Keys and for /login/,
 * where a key from before that can still be taken out may be saved first, before it comes into a persona (#843 B, cl-1.security.semgrep, 30 Dec 2026). */
export const backupText = (print, sealed, now = new Date()) => ['A backup of a key for send.sgit.ai. It is encrypted with words that are not in this file.', '', `Key: ${print}`, `Made: ${now.toISOString().slice(0, 10)}`, '',
    'To bring the key back: open https://send.sgit.ai/keys/ and choose "I have a backup of my key".', 'Then give it this file, and type the words.', '', sealed, ''].join('\n')
export const backupName = print => `send-key-backup-${print.slice(7)}.txt`

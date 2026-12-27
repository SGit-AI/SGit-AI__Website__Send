/* secret/templates.mjs, with its comments: website/assets/secret/templates.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const CARD = { id: 'card', title: 'A message for you', opened: 'A message for you', steps: [[{ href: '/tools/cards/', text: 'Make a card, and send one back' }]], keep: '' }
export const TEMPLATES = [
    { id: '', name: 'Plain', field: 'Your secret', hint: '', title: 'A secret for you', opened: 'Plain secret', steps: [] },
    {
        id: 'gmail', name: 'Gmail', field: 'The Gmail password',
        hint: 'Type only the password. Tell them the email address another way. Everyone who sees the picture can read that it is for Gmail. To keep that quiet, choose Plain.',
        title: 'A Gmail password for you',
        opened: 'Gmail password',
        steps: [
            ['Go to ', { href: 'https://mail.google.com/', text: 'mail.google.com' }, '. This is the address of Google. Check it before you type.'],
            ['Sign in with the email address that the sender told you, and this password.'],
            ['If Google asks for a second check, call the sender.'],
            ['If the account is now yours, change the password at ', { href: 'https://myaccount.google.com/', text: 'myaccount.google.com' }, '.'],
        ],
    },
]

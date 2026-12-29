/* templates.mjs: the templates, as data. The id is sealed inside the secret: '' is plain, or 1 to 32 small letters, digits or hyphens. The title is on the picture, for everyone who sees it:
 * a template that names a service says so in its hint. What the recipient reads around the secret comes from here, never from inside it.
 *   name on the button, field the label of the box, hint for the sender, tell what the sender still has to tell after the picture is taken (Issues__Send #749, item 6),
 *   opened the label above the secret, steps for the recipient: parts, each a text or { href, text } */
/** A card from /tools/cards/ (issue 525). It is a greeting, and not one of the choices for a secret. */
export const CARD = { id: 'card', title: 'A message for you', opened: 'A message for you', steps: [], keep: '' }          // its next step is the one button under it (#606)
export const TEMPLATES = [
    { id: '', name: 'Plain', field: 'Your secret', hint: '', tell: '', title: 'A secret for you', opened: 'Secret', steps: [] },
    {
        id: 'gmail', name: 'Gmail', field: 'The Gmail password',
        hint: 'Type only the password. Tell them the email address another way. Everyone who sees the picture can read that it is for Gmail. To keep that quiet, choose Plain.',
        tell: 'Tell them the email address of the account too. Not in the chat with the picture.',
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

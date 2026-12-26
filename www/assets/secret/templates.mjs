/* templates.mjs: the templates, as data. To add one, add an entry here. No other file changes.
 *
 * The name (id) is sealed inside the secret. The title is on the picture, so everyone who sees the picture reads it:
 * a template that names a service has to say so in its hint. Everything the recipient reads around the
 * secret comes from this file, never from inside the secret. id: 1 to 32 small letters, digits or hyphens. '' is plain.
 *
 *   name     on the button           field    the label of the box       hint   one sentence for the sender, or ''
 *   title    the large words on the picture
 *   opened   the label above the secret, for the recipient
 *   steps    for the recipient, or []: a list of parts. A part is text, or { href, text } for a link on our page
 */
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

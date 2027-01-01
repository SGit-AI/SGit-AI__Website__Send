/* templates.mjs: the templates, as data. The id is sealed inside the secret: '' is plain, or 1 to 32 small letters, digits or hyphens. The title is on the picture, for everyone who sees it:
 * a template that names a service says so in its hint. What the recipient reads around the secret comes from here, never from inside it.
 *   name on the button, field the label of the box, hint for the sender, tell what the sender still has to tell after the picture is taken (Issues__Send #749, item 6),
 *   opened the label above the secret, steps for the recipient: parts, each a text or { href, text } */
/** A card from /tools/cards/ (issue 525). It is a greeting, and not one of the choices for a secret. */
export const CARD = { id: 'card', title: 'A message for you', opened: 'A message for you', steps: [], keep: '' }          // its next step is the one button under it (#606)
/** A letter that whoever has the picture can open, from "Write a letter" on /use-cases/write-to-each-other/ (Issues__Send #1127). Like the card, it is not one of the choices for a secret. */
export const OPEN_LETTER = { id: 'open-letter', title: 'A letter for you', opened: 'A letter for you', steps: [], keep: '' }
/** A secret whose text is one kind of says.mjs (Issues__Send #538): one JSON object that starts with its `schema`. It is not one of the choices for a secret,
 *  and only a vault key for one person is made with it (VAULT_KEY, below). A page that does not know it shows the text as a plain secret, as it does for any template that it does not know.
 *  Its title is that of a plain secret, so the picture says nothing about what is inside. */
export const SAYS = Object.freeze({ id: 'says', title: 'A secret for you' })
/** A vault key for one person, from /send/ (Issues__Send #536): the same template, and words of its own on the picture. forOne: the title of a picture for one person, in the place of
 *  "An encrypted message" (live.mjs). Everybody who sees the picture can read it, and /send/ says so before it is made. */
export const VAULT_KEY = Object.freeze({ ...SAYS, title: 'A vault key for you', forOne: 'A vault key for you' })
/** How /secret/ shows a secret that opened with this template name: its own entry, or the plain one for a name that it does not know.
 *  A secret from a pair ends its template in the mark (#522 c), which is taken off first. */
export const shownAs = id => [CARD, OPEN_LETTER, ...TEMPLATES].find(x => x.id === String(id ?? '').replace(/-[a-hj-km-np-z2-9]{4}$/, '')) ?? TEMPLATES[0]          // TEMPLATES stays last in this file: a test adds a template at its end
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

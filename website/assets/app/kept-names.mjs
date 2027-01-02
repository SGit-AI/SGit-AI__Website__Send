/* kept-names.mjs: every name under which Send keeps something in a browser, and in plain words what it is (Issues__Send #509). One list for "This device" on /keys/ and for /kept/.
 * Pure: it reads no storage. A new name belongs here: tests/test_kept.mjs reads our code, and is red when a name in it has no words.
 *
 *   label(key)  -> the words, or 'Other entry' for a name that is not ours or that nobody wrote down here
 *   about(key)  -> { label, group, persona }     group: one of GROUPS. persona: it lies under the name of one persona
 *   database(name) -> { label, group, persona } */
const L = {
    keys: { 'send.sgit.ai.keyring.v1': 'Keyring for files, vaults and access', 'send.sgit.ai.sent-checks.v1': 'What the server last said about files that you sent', 'send.sgit.ai.sent.at': 'Which file What you sent begins at, once',
        'send.sgit.ai.keyring-file': 'Your own key, encrypted', 'send.sgit.ai.mykeys-public': 'The public half of your key', 'send.sgit.ai.file-saved': 'The day when a file of this persona was last saved' },
    persona: { 'send.sgit.ai.accts': 'Personas saved in this browser, and for one in Google Drive the first letter and the domain of its account', 'send.sgit.ai.acct.here': 'Default persona for new tabs', 'send.sgit.ai.acct.tabs': 'When temporary personas were last used',
        'send.sgit.ai.acct.ended': 'Notice that a persona expired', 'send.sgit.ai.acct.tab': 'Temporary persona for this tab only', 'send.sgit.ai.acct.chosen': 'Saved persona chosen for this tab', 'send.sgit.ai.acct.out': 'Keep this tab signed out',
        'send.sgit.ai.acct.swept': 'Notice that a temporary persona was removed', 'send.sgit.ai.first.closed': 'The line about your key was closed in this tab', 'send.sgit.ai.first.no': 'You wanted no key here', 'send.sgit.ai.first.new': 'Your key is new',
        'send.sgit.ai.first.here': 'The line about your new key is not closed yet', 'send.sgit.ai.first.probe': 'A try if this browser keeps anything', 'send.sgit.ai.acct.moving-contacts': 'Reminder to finish moving contacts', 'send.sgit.ai.removed': 'What was taken out, so that your other devices take it out too',
        'send.sgit.ai.in-step': 'This persona keeps itself in step with Google Drive', 'send.sgit.ai.in-step.last': 'When it was last in step with Google Drive', look: 'Colours of a persona' },
    google: { 'send.sgit.ai.google.signed': 'Your sign-in with Google', 'send.sgit.ai.google.asked': 'Google was asked, for the next page', 'send.sgit.ai.try-in-step': 'The trial of a persona that keeps itself in step with Google Drive', 'send.sgit.ai.try-drive': 'Google Drive trial in this tab' },
    messages: { 'send.sgit.ai.feedback-on': 'Messages is set up', 'send.sgit.ai.feedback': 'Who reads your messages, and where they go', 'send.sgit.ai.feedback-sent': 'The reader that you wrote to last', 'send.sgit.ai.feedback-ways': 'The agents that you write to, encrypted',
        'send.sgit.ai.feedback-kept': 'Your messages, encrypted, from an older version', 'send.sgit.ai.feedback-kept.2': 'Your messages, encrypted', 'send.sgit.ai.feedback-kept.2.before': 'Older messages that wait for their key', 'send.sgit.ai.feedback-kept.2.before.2': 'Older messages that wait for their key',
        'send.sgit.ai.messages-look': 'Messages beside the page: open or closed, and its width', 'send.sgit.ai.answered': 'Questions in Admin that were answered from here' },
    way: { 'send.sgit.ai.pass-on': 'Note for the next page', 'send.sgit.ai.vault-to-open': 'Vault on its way to the page Vaults', 'send.sgit.ai.contact': 'Contact chosen for the next send', 'send.sgit.ai.for': 'Public key chosen for the next send', 'send.sgit.ai.letter-draft': 'A letter that you are writing',
        'send.sgit.ai.letter-back': 'The way back to your letter', 'send.sgit.ai.card-back': 'You pressed Make one back, for the next page', 'send.sgit.ai.card-for': 'This tab began an answer to a card that had a key: that key and its number', 'send.sgit.ai.ask-last': 'Your last question to Ask Send', 'send.secret.done': 'Step to count after making or opening a secret', 'send.sgit.ai.check.again': 'Check this site again after the repair', 'send.sgit.ai.lang-pressed': 'Language that you just pressed, for the next page' },
    did: { 'send.sgit.ai.badges': 'Progress towards badges', 'send.sgit.ai.credit': 'Number at the top, and what was used', 'send.sgit.ai.used-on': 'Whether what you do here is written down', 'send.sgit.ai.used.days': 'What you did here, older days as totals', 'send.sgit.ai.used.worth': 'What you changed on the bill',
        'send.sgit.ai.recorder': 'The timeline in Admin records', 'send.sgit.ai.issues-looked': 'Which issues you saw last in Admin', 'send.sgit.ai.cards-sent': 'Cards that you sent with your key: a number and the day of each', 'send.sgit.ai.cards-back': 'Cards that came back to you', 'send.sgit.ai.review': 'Where you are in a review', 'send.sgit.ai.review-tab': 'This tab is the one of the review' },
    count: { 'sg.obs.off': 'Pause for counting visits', 'sg.obs.vid': 'Browser number for counting visits', 'sg.obs.who': 'Choice about counting signed-in visits' },
    settings: { 'send.sgit.ai.endpoint': 'Server for transfers', 'sgit.send.ui.theme': 'Page colours', 'send.sgit.ai.lang': 'Language of the pages', 'sgit.send.ui.design': 'Home page design', 'send.sgit.ai.api-base': 'Alternative source for the Send API', 'send.sgit.ai.clone-branch': 'The name of this browser in the history of a vault',
        'send.sgit.ai.ask-off': 'Ask Send is switched off', 'send.sgit.ai.ask-model': 'Ask Send may use its model' }
}
export const GROUPS = ['keys', 'own', 'persona', 'files', 'google', 'messages', 'way', 'vaults', 'did', 'count', 'settings', 'other'], OTHER = 'Other entry'
export const known = new Map(Object.entries(L).flatMap(([group, names]) => Object.entries(names).map(([key, label]) => [key, { label, group }])))
const PERSONA = /^send\.sgit\.ai\.acct\.[A-Za-z0-9_-]{22}\/(.+)$/

export function about(key) {
    const scoped = PERSONA.exec(key)?.[1], persona = scoped !== undefined
    if (/^send\.sgit\.ai\.rec\.\d+\.[a-z0-9]+$/.test(key)) return { label: 'One visit of a page, for the timeline in Admin', group: 'did', persona }
    if (/^send\.sgit\.ai\.used\.\d{4}-\d\d-\d\d$/.test(key)) return { label: 'What you did here on one day', group: 'did', persona }
    const name = scoped ?? key, k = name === 'look' && !persona ? null : known.get(name)          // 'look' is a name of ours only inside a persona
    if (!k) return { label: OTHER, group: 'other', persona }
    return { ...k, persona, ...persona && name === 'send.sgit.ai.keyring.v1' && { label: 'Keyring for one persona' }, ...persona && name === 'send.sgit.ai.removed' && { label: 'Record of items removed from one persona' } }
}
export const label = key => about(key).label
/** Only a fixed name may stand on a page: what is unfamiliar, or holds the id of a persona, can say something about a person. */
export const showable = key => known.has(key) && key !== 'look'

const DATABASES = [['send.sgit.ai.keys', 'own', 'Your own key, and your contacts'], ['send.sgit.ai.google', 'google', 'The key that opens your sign-in with Google'], ['send.sgit.ai.files', 'files', 'Files that you keep with Send, encrypted'], ['send.sgit.ai.places', 'persona', 'A place for a persona'], ['send.sgit.ai.photo-in', 'way', 'A file on its way to the box that sends, encrypted']]
export function database(name) {
    if (/^send\.sgit\.ai\.keys\.(.+\.)?feedback$/.test(name)) return { label: 'The keys of Messages, and the pictures that go with a message', group: 'messages', persona: name !== 'send.sgit.ai.keys.feedback' }          // messagesDb in accounts.mjs: it begins as the one of the keys
    for (const [base, group, label] of DATABASES) if (name === base || name.startsWith(base + '.')) return { label, group, persona: name !== base }
    return { label: OTHER, group: 'other', persona: false }
}

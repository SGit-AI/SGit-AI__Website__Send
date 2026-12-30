/* badges.js: what the badges are: the name of each one, when it is earned, how to get it, and a small drawing (issue 316). It keeps
 * nothing and asks nobody. badge-keep.js keeps them, in this browser, and badge-shelf.js shows them.
 *
 * There is no badge for "sent to a test agent and opened its answer". A message does not say who made it, the private keys of the test
 * agents are public, and the page that opens a secret promises to keep nothing. So no page can honestly know it. */
export const BADGES = [
    { id: 'first-secret', name: 'First secret', did: 'You encrypted a secret.', how: 'Encrypt a secret on', at: ['/send/', 'Send'],
        lines: ['M14 18h20v14H14z', 'M14 18l10 8 10-8'] },
    { id: 'opened-one', name: 'Opened one', did: 'You opened a file that somebody sent you.', how: 'Open a file that somebody sent you, on', at: ['/open/', 'Open'],
        lines: ['M14 22l10-8 10 8v12H14z', 'M14 22l10 7 10-7'] },
    { id: 'five-secrets', name: 'Five secrets', did: 'You encrypted five secrets, and not all in one minute.', how: 'Encrypt five secrets, not all in one minute, on', at: ['/send/', 'Send'],
        dots: [[17, 17], [31, 17], [24, 24], [17, 31], [31, 31]] },
    { id: 'key-holder', name: 'Key holder', did: 'You have your own key, and it would outlive this browser.', how: 'Make your key and save your persona as a file, or keep it in Google Drive. Bringing a key back from a backup counts too. It is under', at: ['#yours', 'Your key'],
        lines: ['M13 24a5 5 0 1 0 10 0a5 5 0 1 0-10 0', 'M23 24h12v5', 'M30 24v4'] },
    { id: 'for-one-person', name: 'For one person', did: 'You encrypted something for the key of somebody else.', how: 'Choose "One person, with their key" on', at: ['/send/', 'Send'],
        lines: ['M20 17.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M15 34c0-6 4-9 9-9s9 3 9 9z'] },
    { id: 'contact', name: 'Contact', did: 'You compared a key with somebody.', how: 'Compare the key of a contact with them, on a call or in person, and say so in', at: ['/contacts/', 'your contacts'],
        lines: ['M13 19a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0', 'M28 19a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0', 'M11 33c0-5 2-7 5.5-7s5.5 2 5.5 7', 'M26 33c0-5 2-7 5.5-7s5.5 2 5.5 7'] },
]
export const badge = id => BADGES.find(b => b.id === id)

/** The drawing of one badge. The words beside it say the same, so a screen reader does not hear about it. */
export function drawing({ lines = [], dots = [] }) {
    const make = (tag, set) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e }
    const svg = make('svg', { viewBox: '0 0 48 48', class: 'badge-art', 'aria-hidden': 'true', focusable: 'false' })
    const inside = make('g', { transform: 'translate(24 24) scale(1.2) translate(-24 -24.5)' })
    inside.append(...lines.map(d => make('path', { d })), ...dots.map(([cx, cy]) => make('circle', { cx, cy, r: 2.6, class: 'badge-dot' })))
    svg.append(make('circle', { cx: 24, cy: 24, r: 22, class: 'badge-rim' }), inside)
    return svg
}

/* files.mjs: the made-up files of the examples (Issues__Send #493): a trip, a small company, a contract. Every name, place and number is invented. CC BY 4.0. */
import { SCENES } from './scenes.mjs'
const DAYS = [['Mon 4 May', 'Train to the coast', 'train', '09:12'], ['Tue 5 May', 'The harbour and the market', 'harbour', ''], ['Wed 6 May', 'Walk to the lighthouse', 'lighthouse', '10:00'], ['Thu 7 May', 'Beach day', 'beach', ''], ['Fri 8 May', 'A canoe on the lake', 'lake', '08:30'], ['Sat 9 May', 'Back home', 'train', '16:40']]
export const NOTES = `# Six days in Port Marrow

We leave on **Monday at 9:12**. Bring a warm jacket: the evenings at the harbour are cold.

| Day | What we do | From |
|---|---|---|
${DAYS.map(([d, w, , t]) => `| ${d} | ${w} | ${t || 'when we wake up'} |`).join('\n')}

## Still to do

- [x] Train tickets
- [x] The room above the bakery, two nights paid
- [ ] Ask Tilda if we can have the canoe on Friday
- [ ] Buy a map, because the phones do not work at the lake

## If something goes wrong

1. Call Maren: she has the second key
2. The bakery opens at **6:00**, and they know us

> The door code changes on Wednesday. It is not in these notes. Maren sends it, encrypted.

\`Port Marrow\` is not on any map. We made it up, for this example.
`
export const TICKETS = `Day,What,For how many,Each,Together,Paid
2027-05-04,Train to Port Marrow,3,18.50,55.50,yes
2027-05-05,Boat around the harbour,3,12.00,36.00,yes
2027-05-06,Lighthouse,3,4.00,12.00,no
2027-05-07,Two umbrellas on the beach,1,15.00,15.00,no
2027-05-08,"Canoe, half a day",2,22.00,44.00,no
2027-05-09,Train home,3,18.50,55.50,yes
`
export const MAP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 640" width="900" height="640"><title>A map of Port Marrow, which does not exist</title><rect width="900" height="640" fill="#bfe0ea"/><path d="M0 0H900V210C820 250 760 230 700 290C640 350 560 330 500 380C420 440 330 410 260 470C180 530 90 510 0 560z" fill="#e9dfc2"/><path d="M0 0H620C560 90 440 110 360 180C280 250 160 230 0 310z" fill="#c4d8a6"/><ellipse cx="190" cy="120" rx="96" ry="52" fill="#8cc3d6"/><path d="M0 380C160 330 250 330 380 260S620 130 900 90" fill="none" stroke="#fff" stroke-width="16"/><path d="M0 380C160 330 250 330 380 260S620 130 900 90" fill="none" stroke="#8a8f98" stroke-width="4" stroke-dasharray="14 10"/><path d="M430 250C450 300 470 330 500 372" fill="none" stroke="#d98a2e" stroke-width="7"/><path d="M430 250C350 220 280 180 250 140" fill="none" stroke="#5c8f4e" stroke-width="7" stroke-dasharray="4 12" stroke-linecap="round"/><g fill="#c8402f"><circle cx="430" cy="250" r="13"/><circle cx="500" cy="376" r="13"/><circle cx="716" cy="276" r="13"/><circle cx="244" cy="136" r="13"/><circle cx="330" cy="430" r="13"/></g><g font-family="sans-serif" font-size="24" font-weight="700" fill="#17384f"><text x="450" y="238">Station</text><text x="522" y="400">Harbour</text><text x="738" y="296">Lighthouse</text><text x="130" y="128">Lake</text><text x="352" y="458">Beach</text></g><g transform="translate(820 540)"><circle r="44" fill="#fff"/><path d="M0 -34L10 0H-10z" fill="#c8402f"/><path d="M0 34L10 0H-10z" fill="#17384f"/><text x="0" y="-50" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="#17384f">N</text></g></svg>
`
export const CONTRACT = `# Contract for a garden

Between **Marrow and Daughters, Gardens** and **the bakery in Quay Street**. Both are made up.

1. We plant twelve lemon trees behind the bakery, in May 2027.
2. The bakery pays **480** before we begin, and **480** when the trees stand.
3. We water them until the end of August. After that it is the work of the bakery.
4. A tree that dies in the first summer is replaced for free.

| | Name | Date |
|---|---|---|
| Gardens | *made up* | 3 March 2027 |
| Bakery | *made up* | 4 March 2027 |
`
const COMPANY = {
    'README.md': '# Marrow and Daughters, Gardens\n\nEverything that a new colleague needs on the first day. **All of it is made up.**\n\n- `prices.csv`: what we charge\n- `plans/`: the garden behind the bakery\n- `photos/`: where we work\n- `contracts/`: one contract, as an example\n',
    'prices.csv': 'What,Unit,Price\nPlanting a tree,one,40.00\nWatering,a week,25.00\nA plan on paper,one,90.00\nA walk through your garden,one,0.00\n',
    'contracts/garden-for-the-bakery.md': CONTRACT,
    'plans/garden.svg': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400"><title>Twelve lemon trees in three rows</title><rect width="600" height="400" fill="#dfe9c8"/><rect x="20" y="20" width="560" height="60" fill="#c98f6b"/><text x="300" y="58" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#fff">The bakery</text>' + Array.from({ length: 12 }, (_, i) => `<circle cx="${110 + (i % 4) * 126}" cy="${140 + Math.floor(i / 4) * 90}" r="32" fill="#5c8f4e"/><circle cx="${120 + (i % 4) * 126}" cy="${132 + Math.floor(i / 4) * 90}" r="7" fill="#f2c230"/>`).join('') + '</svg>\n',
}
/** A small tune of a ship's bell and an accordion, 9 seconds, as a WAV of one channel. */
export function tune(rate = 22050) {
    const notes = [[0, 392], [.5, 494], [1, 587], [1.5, 784], [2.25, 659], [2.75, 587], [3.25, 494], [4, 523], [4.5, 659], [5, 784], [5.5, 1047], [6.25, 988], [6.75, 784], [7.25, 784]], n = 9 * rate, out = new Float32Array(n)
    for (const [t, f] of notes) for (let i = Math.floor(t * rate), k = 0; i < n && k < 2.2 * rate; i++, k++) { const s = k / rate; out[i] += Math.exp(-2.6 * s) * (Math.sin(6.2832 * f * s) + .5 * Math.sin(6.2832 * f * 2.01 * s) * Math.exp(-3 * s) + .22 * Math.sin(6.2832 * f * 3.98 * s) * Math.exp(-6 * s)) * .28 }
    for (const [t, f] of [[0, 196], [2, 220], [4, 174.6], [6, 196]]) for (let i = Math.floor(t * rate), k = 0; i < n && k < 2 * rate; i++, k++) { const s = k / rate; out[i] += Math.min(1, s * 6) * Math.min(1, (2 - s) * 3) * (Math.sin(6.2832 * f * s) + .4 * Math.sin(6.2832 * f * 2 * s) + .3 * Math.sin(6.2832 * f * 1.5 * s)) * .07 }
    const b = Buffer.alloc(44 + n * 2); b.write('RIFF'); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
    out.forEach((v, i) => b.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32000 | 0, 44 + i * 2)); return b
}
const PHOTOS = [['01-train.jpg', 'train'], ['02-harbour.jpg', 'harbour'], ['03-market.jpg', 'market'], ['04-street.jpg', 'street'], ['05-lighthouse.jpg', 'lighthouse'], ['06-beach.jpg', 'beach'], ['07-lake.jpg', 'lake'], ['08-camp.jpg', 'camp']]
/** jpg: the drawn scenes as JPEG, by name. zip(files): a zip as Buffer. mp3, mp4: Buffers. Gives every example, in the order of the page. */
export const EXAMPLES = ({ jpg, zip, mp3, mp4 }) => [
    { id: 'photo', art: 'harbour', name: 'harbour.jpg', type: 'image/jpeg', bytes: jpg.harbour, title: 'A photo', says: 'The picture shows the photo too, because the sender chose that. You can also keep it a surprise.' },
    { id: 'gallery', art: 'swift-dusk', name: 'port-marrow-photos.zip', type: 'application/zip', bytes: zip(PHOTOS.map(([n, s]) => [n, jpg[s]])), title: 'Eight photos in one zip', says: 'They open as a gallery. Go through them, large, and save one or all.' },
    { id: 'notes', art: 'waves-paper', name: 'six-days-in-port-marrow.md', type: 'text/markdown', bytes: Buffer.from(NOTES), title: 'Notes, in Markdown', says: 'Shown as a page, with its table and its list of things to do.' },
    { id: 'table', art: 'swift-paper', name: 'tickets.csv', type: 'text/csv', bytes: Buffer.from(TICKETS), title: 'A table', says: 'A CSV file, shown as a table.' },
    { id: 'folder', art: 'waves-night', name: 'marrow-and-daughters.zip', type: 'application/zip', bytes: zip([...Object.entries(COMPANY).map(([n, t]) => [`marrow-and-daughters/${n}`, Buffer.from(t)]), ['marrow-and-daughters/photos/harbour.jpg', jpg.harbour], ['marrow-and-daughters/photos/market.jpg', jpg.market]]), title: 'A folder', says: 'With folders in it. You see the tree, and open each file on the page.' },
    { id: 'drawing', art: 'waves-dusk', name: 'map-of-port-marrow.svg', type: 'image/svg+xml', bytes: Buffer.from(MAP), title: 'A drawing', says: 'An SVG file: a map of a place that does not exist.' },
    { id: 'film', art: 'camp', name: 'evening-at-the-harbour.mp4', type: 'video/mp4', bytes: mp4, title: 'A short film', says: 'It plays on the page. On the picture is another photo of the sender.' },
    { id: 'sound', art: 'swift-night', name: 'the-harbour-tune.mp3', type: 'audio/mpeg', bytes: mp3, title: 'A sound', says: 'Nine seconds of a tune. It plays on the page.' },
    { id: 'contract', art: 'street', name: 'contract-for-a-garden.md', type: 'text/markdown', bytes: Buffer.from(CONTRACT), title: 'A contract', says: 'A page of paper, as one picture in a chat.' },
]
/** A short text in each of the drawings that /secret/share/ offers. id: the drawing. */
export const MESSAGES = [
    { id: 'saturn', secret: 'Port-Marrow-Guest / blue-kettle-42', title: 'The password for the wi-fi', says: 'In the ring of Saturn.' },
    { id: 'monarch', secret: 'The key is under the third pot, the one with the lemon tree. Water it, please!', title: 'Where the key is', says: 'In the wings of a butterfly.' },
    { id: 'blossom', secret: 'Happy birthday, Tilda! Be at the harbour at six. Bring nothing, wear boots, and do not ask Maren.', title: 'An invitation', says: 'In the petals of a flower.' },
    { id: 'helix', secret: 'Tilda\'s bread: 500 g flour, 350 g water, 10 g salt, 2 g yeast. Mix it at night, bake it at 230 degrees for 40 minutes.', title: 'A secret recipe', says: 'In a double helix.' },
    { id: 'liftoff', secret: 'login: captain@port-marrow.example\npassword: seven-gulls-over-the-bay', title: 'A login', says: 'In the fire of a rocket.' },
    { id: 'alpine', secret: 'We said yes! In May, at the lighthouse. You are the first to know.', title: 'Some news', says: 'In a mountain lake.' },
    { id: 'balloon', secret: 'Your voucher for a flight over Port Marrow: MARROW-7K2P-LEMON', title: 'A voucher', says: 'In the cloth of a balloon.' },
]
/** Three that do not open, so that one knows what it looks like then (Issues__Send #722). closed.mjs makes them. */
export const CLOSED = [
    { id: 'for-one', title: 'For somebody else', says: 'Encrypted for one person. We threw their key away, so nobody can open it: not you, and not we.', why: /encrypted for one person, and their key is not in this browser/ },
    { id: 'ended', title: 'It has ended', says: 'The sender chose a last day, and it is over. Ask them for a new one.', why: /^This secret ended on/ },
    { id: 'small', title: 'Too small', says: 'A chat may show only a small copy. Open it large there, and save that one.', why: /^This picture is very small/ },
]
export { SCENES }

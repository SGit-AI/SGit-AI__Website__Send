// The drawings of /use-cases/ (issue 303), from the same shapes and colours as "Who it is for" (tools/groups/draw.mjs).
import { STEPS as OLD, BRANDS, SQ, card, cells, person, lock, sheet, report, bot, key, tray, step, sealed } from '../groups/draw.mjs';
const N = '#0A1F33', G = '#5CD6C4', A = '#F6A623', P = '#F6F1E8', R = '#E8745A';
/** A lock that is open: the half of a key that everybody may have. */
const open = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M9 20v-9a13 13 0 0 1 25-5" fill="none" stroke="${P}" stroke-width="6" stroke-linecap="round"/><rect y="18" width="44" height="34" rx="8" fill="${G}"/><circle cx="22" cy="33" r="5" fill="${N}"/><path d="M20 34h4v9h-4z" fill="${N}"/></g>`;
const arrow = (x, y, w = 40) => `<path d="M${x} ${y}h${w}m-10-10l11 10-11 10" fill="none" stroke="${P}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
const says = (x, y, w, h, words, size = 17) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${G}"/><g font-weight="800" font-size="${size}" fill="${N}">${words.map((t, i) => `<text x="${x + 16}" y="${y + 28 + i * (size + 8)}">${t}</text>`).join('')}</g>`;
const paper = (x, y, w, h, small, big) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${P}"/><text x="${x + 16}" y="${y + 28}" font-size="14" fill="#4B5468">${small}</text><text x="${x + 16}" y="${y + 58}" font-size="18" font-weight="800" fill="${N}">${big}</text>`;
/** The picture, small: the ring in it is the locked secret. */
const box = (x, y, who) => card(x + 14, y - 12, -4, .6, BRANDS.send, 'A secret for you', who);
const boxFor = (x, y) => box(x, y, 'For one person. Only their key opens it.');          // a picture for one key says so, as the real one does (Issues__Send #950)
const cross = (x, y) => `<path d="M${x - 11} ${y - 11}l22 22m0-22l-22 22" stroke="${R}" stroke-width="7" stroke-linecap="round"/>`;
/** The picture goes to one person. */
const sent = (l) => step(l, `${card(44, 26, -5, .74, BRANDS.send, 'A secret for you')}${arrow(182, 116, 34)}${person(288, 182, P, 2.4)}`);
/** The label of a drawing of ours: "a field ..." */
const says3 = (list, ...draw) => draw.map((d, i) => d(`A drawing: ${list[i]}.`));
const only = (what, i) => (s) => OLD[what](Array(6).fill(s))[i];

/** A letter (#576): an envelope with a stamp and a seal, and a row of small marks that are the encrypted letter. 200 wide, 200 high from y 50. */
export const envelope = (x = 0, y = 0, k = 1) => { let m = ''; const C = [G, A, R, '#2F7F86']; for (let i = 0; i < 16; i++) m += `<rect x="${22 + i * 10}" y="184" width="7" height="7" rx="1.5" fill="${C[(i * 7 + 3) % 4]}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${k})"><rect x="10" y="50" width="180" height="150" rx="12" fill="${P}" stroke="${N}" stroke-width="4"/><path d="M12 62l88 68 88-68" fill="none" stroke="${N}" stroke-width="5" stroke-linejoin="round"/><rect x="146" y="64" width="30" height="36" rx="3" fill="${A}" stroke="${N}" stroke-width="3"/><circle cx="100" cy="130" r="15" fill="${R}"/>${m}</g>`; };
/** The sign of Wi-Fi: two arcs and a dot, the dot at x, y. */
const wifi = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><g fill="none" stroke="${G}" stroke-width="11" stroke-linecap="round"><path d="M-46 -44a66 66 0 0 1 92 0M-28 -24a40 40 0 0 1 56 0"/></g><circle r="9" fill="${G}"/></g>`;
const play = (x, y, k = 1) => `<circle cx="${x}" cy="${y}" r="${26 * k}" fill="${G}"/><path d="M${x - 8 * k} ${y - 13 * k}l${22 * k} ${13 * k}-${22 * k} ${13 * k}z" fill="${N}"/>`;
const film = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><rect width="168" height="112" rx="12" fill="${N}" stroke="${P}" stroke-width="4"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${14 + i * 25}" y="9" width="14" height="10" rx="2" fill="${P}"/><rect x="${14 + i * 25}" y="93" width="14" height="10" rx="2" fill="${P}"/>`).join('')}${play(84, 56)}</g>`;
const screen = `<rect x="82" y="22" width="196" height="122" rx="12" fill="#0B2836" stroke="${P}" stroke-width="4"/>`;
/** A made-up photo: a sky, a sun and a hill. */
const photo = (x, y, rot, k = 1, i = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><rect width="88" height="76" rx="7" fill="#fff"/><rect x="6" y="6" width="76" height="64" rx="3" fill="${['#8CC7D9', '#F6C27A', '#5E9C93'][i % 3]}"/><circle cx="${[60, 24, 44][i % 3]}" cy="24" r="8" fill="#FFF3D6"/><path d="M6 58c18-18 30-4 42-10s22-10 34 0v19a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="${[N, '#134454', R][i % 3]}"/></g>`;
/** A page to read: a heading, lines, and two points of a list. */
const leaf = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><rect width="112" height="140" rx="9" fill="${P}"/><path d="M16 26h58" stroke="${N}" stroke-width="9" stroke-linecap="round"/><g stroke="#9DB4BE" stroke-width="6" stroke-linecap="round"><path d="M16 48h80M16 62h70M36 86h56M36 102h44M16 122h66"/></g><circle cx="20" cy="86" r="5" fill="${A}"/><circle cx="20" cy="102" r="5" fill="${A}"/></g>`;
/** A page with a price: a heading, lines, and a sum at the end. */
const price = (x, y, k = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><rect width="112" height="140" rx="9" fill="${P}"/><path d="M16 26h50" stroke="${N}" stroke-width="9" stroke-linecap="round"/><g stroke="#9DB4BE" stroke-width="6" stroke-linecap="round"><path d="M16 50h40M82 50h14M16 68h48M82 68h14M16 86h34M82 86h14"/></g><rect x="10" y="102" width="92" height="26" rx="6" fill="${A}"/><path d="M20 115h20M66 115h26" stroke="${N}" stroke-width="7" stroke-linecap="round"/></g>`;
// Dinner card, with the planet of the example on its face.
export const invitation = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">
<rect width="156" height="196" rx="15" fill="${P}"/><rect x="6" y="6" width="144" height="184" rx="11" fill="${N}"/>
<circle cx="78" cy="93" r="37" fill="${A}"/><path d="M44 103Q79 103 113 82A37 37 0 0 1 44 103" fill="${R}"/>
<ellipse cx="78" cy="93" rx="65" ry="16" transform="rotate(-22 78 93)" stroke="${G}" stroke-width="9" stroke-dasharray="4 2" fill="none"/>
<path d="M40 37h76M56 156h44M66 166h24" stroke="${P}" stroke-linecap="round" stroke-width="5"/></g>`;
const plate = x => `<g transform="translate(${x} 122)"><circle r="46" fill="${P}"/><circle r="34" stroke="${G}" stroke-width="3" fill="none"/>
<path d="M-61 34v-65m-6 0v17q6 8 12 0v-17M61 34v-65l-6 29h6" stroke="${P}" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
export const STEPS = {
  'send-an-invitation': s => says3(s,
    l => step(l, plate(89) + plate(271) + invitation(149, 83, .4)),
    l => step(l, invitation(102, 22)),
    l => step(l, invitation(35, 26, .93) + arrow(192, 116, 34) + person(289, 182, P, 2.4))),
  'send-a-password': (s) => says3(s, only('logins-words', 0), sent, only('logins-words', 3)),
  'for-one-person': (s) => says3(s,
    (l) => step(l, `${person(74, 178, G, 2.3)}${person(290, 178, P, 2.3)}${open(152, 84, 1.3)}${arrow(150, 178, 56)}`),
    (l) => step(l, `${paper(26, 72, 128, 78, 'Your secret', 'Door 2580')}${arrow(168, 112, 28)}${boxFor(226, 62)}${lock(300, 112, 1.05)}`),
    (l) => step(l, `${boxFor(128, 34)}${lock(202, 80, 1.05)}${person(64, 180, P, 2.2)}${key(96, 146, .8)}${person(296, 180, '#9DB4BE', 2.2)}${cross(296, 104)}`)),
  'ask-for-a-secret': (s) => says3(s,
    (l) => step(l, `${person(66, 184, P, 2.1)}${key(98, 150, .8)}${says(118, 44, 214, 74, ['Send me the', 'password here.'], 19)}<path fill="${G}" d="M136 112l-26 26 46-22z"/>`),
    only('logins-words', 0),
    (l) => step(l, `${boxFor(28, 64)}${key(108, 118, 1)}${arrow(178, 108, 22)}${paper(216, 68, 126, 78, 'Only for you', 'Tulip-42')}`)),
  'brief-a-board': (s) => says3(s,          // four people, one picture each; who carries it cannot read it; two of four can open it
    (l) => step(l, `${[52, 136, 222, 308].map((x, i) => person(x, 186, [G, P, A, '#9DB4BE'][i], 1.7)).join('')}${says(92, 34, 176, 56, ['One truth, four people'], 14)}`),
    (l) => step(l, `${person(70, 184, '#9DB4BE', 2.2)}${boxFor(128, 40)}${lock(204, 84, 1.05)}${cross(96, 96)}${person(300, 184, P, 2.2)}${key(262, 138, .75)}`),
    (l) => step(l, `<rect x="86" y="24" width="188" height="118" rx="10" fill="#0B2836" stroke="${P}" stroke-width="4"/>${cells(112, 44, 8, 8, 14, 8, SQ, .1)}${[60, 140, 220, 300].map((x, i) => person(x, 206, i % 2 ? '#9DB4BE' : G, 1.35)).join('')}${lock(160, 62, .95)}`)),
  'send-a-film': (s) => says3(s,
    (l) => step(l, film(96, 44)),
    (l) => step(l, `${film(66, 44, .86)}${lock(222, 92, 1.3)}`),
    (l) => step(l, `${screen}${play(180, 84)}<path d="M108 126h144" stroke="${P}" stroke-width="5" stroke-linecap="round" opacity=".4"/><path d="M108 126h58" stroke="${G}" stroke-width="5" stroke-linecap="round"/>${person(180, 214, G, 1.7)}`)),
  'several-files': (s) => says3(s,
    (l) => step(l, `${sheet(56, 52, -8, 1)}${sheet(146, 36, 5, 1)}${photo(208, 84, 8, 1)}`),
    (l) => step(l, `<g transform="translate(-22 50) scale(.68)">${sheet(92, 20, -12, .8)}${sheet(156, 8, 5, .8)}${sheet(222, 26, 14, .8)}${tray('ZIP')}</g>${arrow(180, 116, 26)}${card(234, 32, 4, .66, BRANDS.send, 'A file for you')}`),
    (l) => step(l, `<path d="M96 180v44l40-24z" fill="${P}"/><rect x="86" y="16" width="204" height="190" rx="18" fill="${P}"/>${card(108, 38, 0, .7, BRANDS.send, 'A file for you')}<path d="M250 142V70a11 11 0 0 1 22 0v80a19 19 0 0 1-38 0V84" fill="none" stroke="${N}" stroke-width="7" stroke-linecap="round"/>`)),
  'send-a-quote': (s) => says3(s,          // #888: the price and the photos, one picture, and both on the screen
    (l) => step(l, `${price(62, 44, 1.05, -5)}${photo(190, 48, 6, 1.05)}${photo(214, 122, -4, 1.05, 1)}`),
    (l) => step(l, `<path d="M96 180v44l40-24z" fill="${P}"/><rect x="86" y="16" width="204" height="190" rx="18" fill="${P}"/>${card(108, 38, 0, .7, BRANDS.send, 'A file for you')}<path d="M250 142V70a11 11 0 0 1 22 0v80a19 19 0 0 1-38 0V84" fill="none" stroke="${N}" stroke-width="7" stroke-linecap="round"/>`),
    (l) => step(l, `${screen}${price(98, 34, .7)}${photo(186, 34, 0, .56)}${photo(186, 84, 0, .56, 2)}${photo(236, 34, 0, .4, 1)}${person(180, 214, G, 1.7)}`)),
  'send-pictures': (s) => says3(s,
    (l) => step(l, `${photo(76, 58, -10)}${photo(136, 46, 3)}${photo(196, 60, 12)}`),
    (l) => step(l, `${photo(60, 62, -8)}${photo(116, 56, 6)}${lock(224, 92, 1.3)}`),
    (l) => step(l, `${screen}${[0, 1, 2, 3, 4, 5].map((i) => photo(100 + i % 3 * 56, 36 + (i > 2 ? 52 : 0), 0, .56, i)).join('')}${person(180, 214, G, 1.7)}`)),
  'send-something-to-read': (s) => says3(s,
    (l) => step(l, `${leaf(68, 48, .9)}${leaf(182, 36, 1.05)}`),
    (l) => step(l, `${leaf(92, 40)}${lock(224, 92, 1.3)}`),
    (l) => step(l, `${screen}${leaf(138, 28, .78)}${person(180, 214, G, 1.7)}`)),
  'security-report': (s) => says3(s,          // the report and its client, Ferncombe, are made up
    (l) => step(l, `${report(74, 40, -4, 1)}${person(268, 182, G, 2.4)}`),
    (l) => step(l, `${report(58, 40, 0, 1)}${cells(116, 40, 5, 12, 13, 9, SQ)}${lock(214, 96, 1.4)}`),
    (l) => step(l, `${screen}${report(142, 30, 0, .68)}${key(236, 104, .7)}${person(180, 214, G, 1.7)}`)),
  'file-for-one-person': (s) => says3(s,          // Mia, Rui and the contract are made up
    () => STEPS['for-one-person'](s)[0],          // the same as for a secret: they give you their public key
    (l) => step(l, `${sheet(52, 52, -5, 1.05)}${lock(126, 112, 1.1)}${arrow(188, 128, 36)}${person(286, 176, P, 2.3)}${key(250, 150, .7)}`),
    (l) => step(l, `${sheet(150, 26, 0, .82)}${lock(196, 100, .95)}${person(64, 180, P, 2.2)}${key(96, 146, .8)}${person(296, 180, '#9DB4BE', 2.2)}${cross(296, 104)}`)),
  'write-to-each-other': (s) => says3(s,          // #576 P1: cards swapped, a letter, the number read on a call
    (l) => step(l, `${person(66, 180, G, 2.2)}${person(296, 180, P, 2.2)}${open(110, 60, 1.05)}${open(222, 60, 1.05)}${arrow(146, 132, 64)}<path d="M214 160h-64m10-10l-11 10 11 10" fill="none" stroke="${P}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`),
    (l) => step(l, `${paper(26, 72, 128, 78, 'Your letter', 'Hi Bo!')}${arrow(168, 112, 28)}${envelope(214, 30, .68)}`),
    (l) => step(l, `${person(56, 184, G, 2.1)}${person(304, 184, P, 2.1)}${says(104, 36, 152, 64, ['03391 87606', '30155 98723'], 16)}`)),
  'wifi-for-a-guest': (s) => says3(s,          // the network Harbour-Guest and its password are made up
    (l) => step(l, `${wifi(86, 136)}${paper(158, 62, 172, 82, 'Harbour-Guest', 'Seagull-Tea-7')}`),
    sent,
    (l) => step(l, `${box(24, 70)}${arrow(112, 120, 30)}<rect x="154" y="20" width="128" height="200" rx="18" fill="${N}" stroke="${P}" stroke-width="4"/><rect x="164" y="40" width="108" height="148" rx="6" fill="${P}"/>${wifi(218, 96, .42)}<text x="174" y="128" font-size="11" fill="#4B5468">Harbour-Guest</text><text x="174" y="148" font-size="12" font-weight="800" fill="${N}">Seagull-Tea-7</text><rect x="174" y="158" width="50" height="20" rx="6" fill="${G}"/><text x="182" y="173" font-size="12" font-weight="800" fill="${N}">Copy</text>${person(314, 182, G, 2)}`)),
  'between-agents': (s) => says3(s,
    (l) => step(l, `${bot(290, 128, A, 1.15)}${bot(70, 128, G, 1.15)}${open(154, 58, 1.2)}<path d="M208 142h-54m10-10l-11 10 11 10" fill="none" stroke="${P}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`),
    (l) => step(l, `${bot(72, 128, G, 1.15)}${arrow(124, 112, 40)}${boxFor(200, 62)}${lock(276, 112, 1.1)}`),
    (l) => step(l, `${bot(78, 128, A, 1.15)}${key(124, 104, .95)}<rect x="206" y="50" width="130" height="116" rx="14" fill="${N}"/><g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="15" fill="#8FEBDC"><text x="222" y="80">log</text><text x="222" y="110" font-weight="700" fill="#fff">opened</text></g><path d="M222 134h70" stroke="#1F6A70" stroke-width="7" stroke-linecap="round"/>`)),
};
/** One small drawing for each case on /use-cases/. */
export const SMALL = {
  'send-an-invitation': l => step(l, plate(89) + plate(271) + invitation(149, 83, .4)),
  'send-a-password': only('logins-words', 1),
  'for-one-person': (l) => STEPS['for-one-person'](['', '', '']) [2].replace('A drawing: .', l),
  'ask-for-a-secret': (l) => STEPS['ask-for-a-secret'](['', '', ''])[0].replace('A drawing: .', l),
  'write-to-each-other': (l) => STEPS['write-to-each-other'](['', '', ''])[1].replace('A drawing: .', l),
  'brief-a-board': (l) => STEPS['brief-a-board'](['', '', ''])[2].replace('A drawing: .', l),
  'send-a-film': (l) => STEPS['send-a-film'](['', '', ''])[2].replace('A drawing: .', l),
  'send-something-to-read': (l) => STEPS['send-something-to-read'](['', '', ''])[0].replace('A drawing: .', l),
  'send-pictures': (l) => STEPS['send-pictures'](['', '', ''])[2].replace('A drawing: .', l),
  'between-agents': (l) => step(l, `${bot(70, 128, G, 1.15)}${bot(290, 128, A, 1.15)}${boxFor(128, 52)}${lock(204, 96, 1)}`),
  'wifi-for-a-guest': (l) => STEPS['wifi-for-a-guest'](['', '', ''])[0].replace('A drawing: .', l),
  'login-for-a-client': only('logins-words', 3),
  'file-for-one-person': (l) => step(l, `${sheet(58, 46, -5, 1.05)}${lock(126, 108, 1.1)}<path d="M184 116h42" stroke="${P}" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/>${person(284, 172, P, 2.4)}${key(222, 146, .75)}`),
  'security-report': (l) => step(l, `${report(76, 34, -4, .98)}${cells(196, 46, 9, 10, 12, 9, SQ, .1)}${lock(228, 82, 1.2)}`),
  'give-access': (l) => step(l, `<g transform="rotate(-4 130 100)"><path fill="#0B2836" d="M62 34h136a10 10 0 0 1 10 10v22a9 9 0 0 0 0 18v62a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10V84a9 9 0 0 0 0-18V44a10 10 0 0 1 10-10z"/><path d="M66 75h128" stroke="${P}" stroke-width="2" stroke-dasharray="5 6" opacity=".6"/><text x="68" y="60" font-size="15" font-weight="800" fill="${P}">Access key</text>${key(72, 98, 1.75)}</g>${arrow(224, 104, 24)}${person(300, 180, P, 2.2)}`),
  'send-a-quote': (l) => STEPS['send-a-quote'](['', '', ''])[0].replace('A drawing: .', l),
  'several-files': (l) => step(l, `${sheet(92, 20, -12, .8)}${sheet(156, 8, 5, .8)}${sheet(222, 26, 14, .8)}${tray('ZIP')}`),
  'chat-licence': (l) => step(l, `<g transform="translate(40 34) rotate(-5) scale(.95)"><rect width="112" height="140" rx="9" fill="${P}"/><rect x="72" width="40" height="140" rx="9" fill="${N}"/><path d="M12 24h44" stroke="${N}" stroke-width="9" stroke-linecap="round"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${12 + i % 3 * 18}" y="${44 + (i > 2 ? 22 : 0)}" width="14" height="18" rx="3" fill="${A}"/>`).join('')}<path d="M12 104h48M12 120h34" stroke="#9DB4BE" stroke-width="6" stroke-linecap="round"/></g>${arrow(176, 116, 32)}${bot(286, 128, G, 1.15)}`),          // a picture with closed doors and rules, given to an AI (#978)
  'report-from-an-agent': (l) => OLD.agents(['', '', '', l])[3],
};
export const picture = () => card(18, 10, -2, 1.1, BRANDS.send, 'A secret for you');
/** The picture that holds or opens a file. It asks for no words. */
export const filePicture = () => card(18, 10, -2, 1.1, BRANDS.send);          // its words are in the language of the page, as on a real one: card() marks Send as a name (Issues__Send #820)
/** The other picture of ours: for one person. */
export const message = () => `<clipPath id="msg"><rect width="160" height="200" rx="12"/></clipPath><g transform="rotate(-2 100 116) translate(14 9) scale(1.07)" clip-path="url(#msg)">${sealed('An encrypted message', 'For one person. Only their key opens it.', 'send.sgit.ai/open/')}</g>`;
/** The picture of a public key, as /keys/ makes it: an open lock that smiles, and its body is the marks. */
export const lockCard = () => { const C = ['#1B2A4A', '#2F7F86', '#F2A65A', '#FFF7E8']; let m = ''; for (let j = 0; j < 8; j++) for (let i = 0; i < 11; i++) m += `<rect x="${39 + i * 7.5}" y="${96 + j * 7.5}" width="6.6" height="6.6" fill="${C[(i * i + 3 * j + i * j) % 4]}"/>`
  return `<clipPath id="lck"><rect width="160" height="200" rx="12"/></clipPath><g transform="rotate(-2 100 116) translate(14 9) scale(1.07)" clip-path="url(#lck)"><rect width="160" height="200" fill="#FFF7E8"/><path d="M54 90V66a26 26 0 0 1 50-10" fill="none" stroke="${C[0]}" stroke-width="11" stroke-linecap="round"/><rect x="32" y="89" width="96" height="74" rx="12" fill="${C[0]}"/>${m}<text x="80" y="24" text-anchor="middle" font-size="13" font-weight="800" fill="${C[0]}">A public key</text><text x="80" y="184" text-anchor="middle" font-size="10" fill="${C[0]}">Give this to anybody</text></g>`; };

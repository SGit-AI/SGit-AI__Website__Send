// The drawings of /use-cases/ (issue 303), from the same shapes and colours as "Who it is for" (tools/groups/draw.mjs).
import { STEPS as OLD, BRANDS, SQ, card, cells, person, lock, sheet, report, bot, key, tray, step } from '../groups/draw.mjs';
const N = '#0A1F33', G = '#5CD6C4', A = '#F6A623', P = '#F6F1E8', R = '#E8745A';
/** A lock that is open: the half of a key that everybody may have. */
const open = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M9 20v-9a13 13 0 0 1 25-5" fill="none" stroke="${P}" stroke-width="6" stroke-linecap="round"/><rect y="18" width="44" height="34" rx="8" fill="${G}"/><circle cx="22" cy="33" r="5" fill="${N}"/><path d="M20 34h4v9h-4z" fill="${N}"/></g>`;
const arrow = (x, y, w = 40) => `<path d="M${x} ${y}h${w}m-10-10l11 10-11 10" fill="none" stroke="${P}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
const says = (x, y, w, h, words, size = 17) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${G}"/><g font-weight="800" font-size="${size}" fill="${N}">${words.map((t, i) => `<text x="${x + 16}" y="${y + 28 + i * (size + 8)}">${t}</text>`).join('')}</g>`;
const paper = (x, y, w, h, small, big) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${P}"/><text x="${x + 16}" y="${y + 28}" font-size="14" fill="#4B5468">${small}</text><text x="${x + 16}" y="${y + 58}" font-size="18" font-weight="800" fill="${N}">${big}</text>`;
const box = (x, y) => `<rect x="${x}" y="${y}" width="104" height="92" rx="14" fill="${N}"/>${cells(x + 12, y + 12, 10, 8, 8, 12, SQ)}`;
const cross = (x, y) => `<path d="M${x - 11} ${y - 11}l22 22m0-22l-22 22" stroke="${R}" stroke-width="7" stroke-linecap="round"/>`;
/** The label of a drawing of ours: "a field ..." */
const says3 = (list, ...draw) => draw.map((d, i) => d(`A drawing: ${list[i]}.`));
const only = (what, i) => (s) => OLD[what](Array(6).fill(s))[i];

export const STEPS = {
  'send-a-password': (s) => says3(s, only('logins', 0), only('logins', 2), only('logins', 3)),
  'for-one-person': (s) => says3(s,
    (l) => step(l, `${person(74, 178, G, 2.3)}${person(290, 178, P, 2.3)}${open(152, 84, 1.3)}${arrow(150, 178, 56)}`),
    (l) => step(l, `${paper(26, 72, 128, 78, 'Your secret', 'Door 2580')}${arrow(168, 112, 28)}${box(226, 62)}${lock(300, 112, 1.05)}`),
    (l) => step(l, `${box(128, 34)}${lock(202, 80, 1.05)}${person(64, 180, P, 2.2)}${key(96, 146, .8)}${person(296, 180, '#9DB4BE', 2.2)}${cross(296, 104)}`)),
  'ask-for-a-secret': (s) => says3(s,
    (l) => step(l, `${person(66, 184, P, 2.1)}${key(98, 150, .8)}${says(118, 44, 214, 74, ['Send me the', 'password here.'], 19)}<path fill="${G}" d="M136 112l-26 26 46-22z"/>`),
    only('logins', 0),
    (l) => step(l, `${box(28, 64)}${key(108, 118, 1)}${arrow(178, 108, 22)}${paper(216, 68, 126, 78, 'Only for you', 'Tulip-42')}`)),
  'between-agents': (s) => says3(s,
    (l) => step(l, `${bot(290, 128, A, 1.15)}${bot(70, 128, G, 1.15)}${open(154, 58, 1.2)}<path d="M208 142h-54m10-10l-11 10 11 10" fill="none" stroke="${P}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`),
    (l) => step(l, `${bot(72, 128, G, 1.15)}${arrow(124, 112, 40)}${box(200, 62)}${lock(276, 112, 1.1)}`),
    (l) => step(l, `${bot(78, 128, A, 1.15)}${key(124, 104, .95)}<rect x="206" y="50" width="130" height="116" rx="14" fill="${N}"/><g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="15" fill="#8FEBDC"><text x="222" y="80">log</text><text x="222" y="110" font-weight="700" fill="#fff">opened</text></g><path d="M222 134h70" stroke="#1F6A70" stroke-width="7" stroke-linecap="round"/>`)),
};
/** One small drawing for each case on /use-cases/. */
export const SMALL = {
  'send-a-password': only('logins', 1),
  'for-one-person': (l) => STEPS['for-one-person'](['', '', '']) [2].replace('A drawing: .', l),
  'ask-for-a-secret': (l) => STEPS['ask-for-a-secret'](['', '', ''])[0].replace('A drawing: .', l),
  'between-agents': (l) => step(l, `${bot(70, 128, G, 1.15)}${bot(290, 128, A, 1.15)}${box(128, 52)}${lock(204, 96, 1)}`),
  wifi: (l) => step(l, `<g fill="none" stroke="${G}" stroke-width="11" stroke-linecap="round"><path d="M40 92a66 66 0 0 1 92 0M58 112a40 40 0 0 1 56 0"/></g><circle cx="86" cy="136" r="9" fill="${G}"/>${paper(158, 62, 172, 82, 'For the guest', 'Seagull-Tea-7')}`),
  'login-for-a-client': only('logins', 3),
  'file-for-one-person': (l) => step(l, `${sheet(58, 46, -5, 1.05)}${lock(126, 108, 1.1)}<path d="M184 116h42" stroke="${P}" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/>${person(284, 172, P, 2.4)}${key(222, 146, .75)}`),
  'security-report': (l) => step(l, `${report(76, 34, -4, .98)}${cells(196, 46, 9, 10, 12, 9, SQ, .1)}${lock(228, 82, 1.2)}`),
  'several-files': (l) => step(l, `${sheet(92, 20, -12, .8)}${sheet(156, 8, 5, .8)}${sheet(222, 26, 14, .8)}${tray('One vault')}`),
  'report-from-an-agent': (l) => OLD.agents(['', '', '', l])[3],
};
export const picture = () => card(18, 10, -2, 1.1, BRANDS.send, 'A secret for you');
/** The other picture of ours: a card with the drawing of Saturn, for one person, as assets/secret/message-card.mjs draws it. */
export const message = () => `<g transform="rotate(-2 100 116)"><rect x="16" y="8" width="168" height="214" rx="12" fill="${N}" stroke="${G}" stroke-opacity=".5" stroke-width="1.5"/><g fill="${A}"><path d="M28 19h4l4 4-4 4h-4l4-4zM34 19h4l4 4-4 4h-4l4-4z"/></g><text x="28" y="43" font-size="13" font-weight="800" fill="#fff">An encrypted message</text><text x="28" y="54" font-size="8.5" fill="#D3E0E7">For one person</text><rect x="28" y="60" width="144" height="56" rx="5" fill="#2B2350"/><g fill="${P}"><circle cx="42" cy="70" r="1.2"/><circle cx="160" cy="74" r="1.4"/><circle cx="54" cy="107" r="1"/><circle cx="148" cy="109" r="1.2"/></g><g transform="rotate(-18 100 88)"><path d="M48 88a52 13 0 0 1 104 0" fill="none" stroke="#8062BD" stroke-width="7"/><circle cx="100" cy="88" r="21" fill="${A}"/><path d="M80 82h40M80 94h40" stroke="${P}" stroke-opacity=".6" stroke-width="4"/><path d="M48 88a52 13 0 0 0 104 0" fill="none" stroke="#8062BD" stroke-width="7"/><path d="M48 88a52 13 0 0 0 104 0" fill="none" stroke="${P}" stroke-width="7" stroke-dasharray="3 5"/></g><text x="28" y="129" font-size="9" font-weight="800" fill="${A}">Only their key opens it.</text>${cells(28, 137, 18, 9, 8, 9, SQ)}</g>`;

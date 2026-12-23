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
/** The other picture of ours: a dark card with a closed envelope, for one person, as assets/secret/papers.mjs draws it. */
export const message = () => `<g transform="rotate(-2 100 116)"><rect x="16" y="8" width="168" height="214" rx="12" fill="${N}" stroke="${G}" stroke-opacity=".5" stroke-width="1.5"/><rect x="28" y="28" width="60" height="42" rx="5" fill="${P}"/><path d="M29 31l29 22 29-22" fill="none" stroke="${N}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="58" cy="53" r="7" fill="${A}"/><g font-weight="800"><text x="98" y="35" font-size="8.5" fill="${G}">send.sgit.ai</text><text x="98" y="52" font-size="12.5" fill="#fff">A MESSAGE</text><text x="98" y="66" font-size="9.5" fill="#fff">for one person</text><text x="28" y="96" font-size="10.5" fill="${G}">Only their key opens it.</text></g>${cells(28, 108, 18, 12, 8, 12, SQ)}</g>`;

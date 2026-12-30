/* app/board/people.mjs, with its comments: website/assets/app/board/people.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { loadApi } from '../api.js';
import * as kc from '../../secret/key-card.mjs';
import * as paper from '../../secret/key-card-paper.mjs';
import * as message from '../../secret/message-card.mjs';
import { DRAWINGS } from '../../secret/drawn/index.mjs';
import { softly } from '../../secret/drawn/softly.mjs';
import { loadPicture } from '../../secret/picture.mjs';
import { readPicture } from '../../secret/kinds/index.mjs';
import { whatIs, untilLine } from '../../secret/carry.mjs';
const send = await loadApi();
const b64 = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const enc = (s) => new TextEncoder().encode(s);
const toFile = (canvas, name) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(new File([b], name, { type: 'image/png' })) : no(new Error('no picture'))), 'image/png'));

export async function makePerson(name) {
  const [pair, signing] = await Promise.all([send.keys.makeKeyPair({ extractable: false }), kc.makeSigningKey({ extractable: false })]);
  const cardBytes = await kc.makeCard({ encryptKey: pair.publicKey, signing, name }), card = await kc.readCard(cardBytes);
  return { name, card, cardBytes, privateKey: pair.privateKey, signing, tail: card.fingerprint.slice(-4) };
}
export const pairNumber = (me, theirCard) => kc.pairCompare(me.card, theirCard);

export async function cardPicture(person) {
  const canvas = document.createElement('canvas');
  paper.drawKeyCard(canvas, { bytes: kc.toStrip(kc.CARD, person.cardBytes), name: person.name, compare: person.card.compare });
  return toFile(canvas, `key-card-${person.name.toLowerCase()}.png`);
}
export async function sealFor(from, to, content, drawing = 'saturn') {
  const text = JSON.stringify(content), { bytes } = await kc.signRecord({ send, signer: { privateKey: from.signing.privateKey }, from: from.card, to: to.card, content: enc(`\n${text}`), purpose: 'secret' });
  const sealed = await send.secret.seal({ text: `${b64(bytes)}\n\n${text}`, template: 'signed', opens: 'person', to: to.card.encryptKey, endsAt: null });
  const canvas = document.createElement('canvas');
  await softly(message.messageDrawing(canvas, { bytes: sealed, opens: 'person', print: to.card.fingerprint, until: untilLine(null), artwork: { drawing: Math.max(0, DRAWINGS.findIndex((d) => d.id === drawing)), mood: 0, address: false } }));
  return { file: await toFile(canvas, `for-key-${to.tail}.png`), tail: to.tail };
}
export async function openWith(file, person, from) {
  const picture = await loadPicture(file); let bytes;
  try { bytes = await readPicture(picture); } finally { picture.close(); }
  if (whatIs(bytes).kind !== 'secret') throw new Error('not a message');
  const { text } = await send.secret.open(bytes, person ? { privateKey: person.privateKey } : {});
  const one = text.indexOf('\n'), content = text.slice(one + 1);
  await kc.readRecord({ bytes: unb64(text.slice(0, one)), from: from.card, me: person.card, content: enc(content), purpose: 'secret' });
  return JSON.parse(content.slice(content.indexOf('\n') + 1));
}

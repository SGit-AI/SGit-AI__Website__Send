/* letter.mjs: a letter (Issues__Send #574): a message, the writer's whole card and their signature, signed for one reader and encrypted for them. The format is
 * cl-1.send.crm@dinis's format.md (Site__Agent__Conductor send.crm/letter/), read by cl-1.security.semgrep (Advice: #574). kc: key-card.mjs. send: the pinned API.
 * Every letter is 2,469 bytes, whatever its text and whoever wrote it. It loads only when a letter is written or given. */
export const LETTER = 'letter.', LETTER_VERSION = 1;
/** inside: every letter is filled up with zeros to this size before it is encrypted. So every letter has the same size, and says nothing about its text or its writer. */
export const LIMITS = { text: 800, inside: 1920, letter: 9 + 512 + 28 + 1920 };
const LABEL = 'send.sgit.ai letter v1\n', enc = (s) => new TextEncoder().encode(s), HEAD = 9, WRAPPED = 512;
const join = (...p) => { const out = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of p) { out.set(x, at); at += x.length; } return out; };
const u16 = (n) => Uint8Array.of(n >> 8, n & 255), same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const sha256 = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
/** With its mark, as it is in a picture, and back: the bytes of a letter, or null when it is something else. */
export const toStrip = (bytes) => join(enc(LETTER), bytes), fromStrip = (b) => (same(b.subarray(0, LETTER.length), enc(LETTER)) ? b.slice(LETTER.length) : null);
export const SAY = {
  damaged: 'This letter is damaged or incomplete. Ask for it again, as a file.',
  newer: 'This letter was made by a newer page than this one. Load the page again.',
  forOther: 'This letter is for another key, not for yours. Nothing was opened.',
  changed: 'This letter was changed, or its signature does not fit. Nothing of it is shown.',
  broken: 'This page could not check the letter. Load it again.',
  notForCard: 'This letter was not written for your card. It may be for an earlier card of yours, from before this browser was cleared, or a letter for somebody else that was sent on to you. Nothing was opened. Ask the writer to write again, to your card.',          // for my key that encrypts, signed for another card: an earlier card of mine (a backup brought back the key alone), or a letter sent on. It cannot be told which, so it accuses nobody (#574)
};
export class LetterError extends Error { constructor(code) { super(SAY[code]); this.name = 'LetterError'; this.code = code; } }
const refuse = (code) => { throw new LetterError(code); };
/** What the signature covers, through the SHA-256 in the record: the label, the whole card of the writer with its length, and the text. */
const signed = (card, text) => join(enc(LABEL), u16(card.length), card, text);

/** mine: { card, signingKey }, my card (bytes) and my key that signs. to: what readCard gave for theirs. Gives { bytes, ask }. */
export async function writeLetter({ send, kc, mine, to, text, echo = null, now = Date.now() }) {
  const words = enc(text.normalize('NFC')); if (!words.length || words.length > LIMITS.text) throw new RangeError(`1 to ${LIMITS.text} bytes`);
  const me = await kc.readCard(mine.card), { bytes: record, ask } = await kc.signRecord({ send, signer: { privateKey: mine.signingKey }, from: me, to, content: signed(mine.card, words), purpose: 'text', echo, now });
  const key = await send.crypto.generateKey(), raw = send.crypto.base64urlToBytes(await send.crypto.exportKey(key)), head = join(Uint8Array.of(LETTER_VERSION), (await sha256(to.encSpki)).subarray(0, 8));
  const full = join(u16(mine.card.length), mine.card, u16(record.length), record, u16(words.length), words), inner = new Uint8Array(LIMITS.inside); if (full.length > LIMITS.inside) throw new RangeError('This does not fit in a letter'); inner.set(full);
  return { bytes: join(head, await send.crypto.wrapBytes(to.encryptKey, raw), await send.crypto.encryptBytes(key, inner, join(enc(LABEL), head))), ask };
}

/** bytes: a letter, after its mark. me: what readCard gave for my card. privateKey: my key that opens. Gives { text, card, cardBytes, record } only when all of it fits. */
export async function readLetter({ send, kc, bytes, me, privateKey, now = Date.now() }) {
  if (!(bytes instanceof Uint8Array) || !bytes.length) refuse('damaged');
  if (bytes[0] !== LETTER_VERSION) refuse(bytes[0] > LETTER_VERSION && bytes[0] < 32 ? 'newer' : 'damaged');
  if (bytes.length !== LIMITS.letter) refuse('damaged');
  const head = bytes.subarray(0, HEAD); if (!same(head.subarray(1), (await sha256(me.encSpki)).subarray(0, 8))) refuse('forOther');
  let inner; try { const raw = await send.crypto.unwrapBytes(privateKey, bytes.subarray(HEAD, HEAD + WRAPPED)), key = await send.crypto.importKey(send.crypto.bytesToBase64url(raw), ['decrypt'], { extractable: false }); inner = new Uint8Array(await send.crypto.decryptBytes(key, bytes.subarray(HEAD + WRAPPED), join(enc(LABEL), head))); } catch { refuse('damaged'); }
  let at = 0; const need = (n) => { if (at + n > inner.length) refuse('damaged'); return inner.slice(at, at += n); }, part = () => { const [a, b] = need(2); return need(a * 256 + b); };
  const cardBytes = part(), record = part(), words = part(); if (!words.length || words.length > LIMITS.text || inner.length !== LIMITS.inside || inner.subarray(at).some((b) => b)) refuse('damaged');
  const card = await kc.readCard(cardBytes, { now });                                                    // every check of a card, with its own sentences
  let got; try { got = await kc.readRecord({ bytes: record, from: card, me, content: signed(cardBytes, words), purpose: 'text' }); } catch (e) { if (e?.name === 'CardError') refuse(e.code === 'notForMe' ? 'notForCard' : 'changed'); console.error(e); refuse('broken'); }          // only the check's own no accuses the letter; a fault of ours says so (cl-1.send.conductor, 27 Dec)
  if (got.purpose !== 'text' || got.name || got.kind || got.time > now + 2 * 86400e3) refuse('changed');
  let text; try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(words); } catch { refuse('damaged'); }
  return { text, card, cardBytes, record: got };
}

/** What the picture of a letter says (A4): where it opens, and that the words prove nothing. from, to: names, only when the writer shows them. unsigned: a secret
 *  for one person in the same envelope, with no key and no signature (the program for agents, note). The page that opens it checks everything again. */
export const letterWords = ({ from = '', to = '', unsigned = false } = {}) => ({
  title: !to ? 'A letter for one person' : to.length > 24 ? 'A letter' : `A letter for ${to}`,
  who: unsigned ? `${to.length > 24 ? `For ${to}. ` : ''}It does not say who wrote it.` : !from || !to ? 'Only their key opens it.' : to.length > 24 ? `For ${to}, from ${from}.` : `From ${from}. Only one key opens it.`,
  how: 'Open it at send.sgit.ai/open/, where your key is',
  note: unsigned ? 'No signature: ask who sent it. No key: you cannot answer with a letter.' : 'Anybody can print these words. The page checks the signature.', until: 'Beta.',
});

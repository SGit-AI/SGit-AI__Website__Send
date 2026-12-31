// game.mjs: the game of /use-cases/brief-a-board/ (an idea of Dinis Cruz, by cl-1.send.crm@dinis). Five levels in one room. The words are in story.mjs, the encryption in people.mjs.
// Nothing is made before somebody presses Start: six keys of RSA 4096 take a phone some seconds. Nothing is sent and nothing is kept.
// Everything can be dragged, and everything works with a press too: press a thing on the desk, then press a person (or the screen, or your folder).
import { PEOPLE, OWEN, BRIEFINGS, PRIVATE, PRIVATE_FOR, PRIVATE_WHY, ANSWERS, BUDGET, OPTIONS, LEVELS } from './story.mjs';
const $ = (id) => document.getElementById(id), room = $('board'), IDS = Object.keys(PEOPLE), still = matchMedia('(prefers-reduced-motion: reduce)').matches, HERE = document.documentElement.lang || 'en-GB';          // the page may be in another language (#581)
const el = (tag, props = {}, ...kids) => { const { dataset, ...rest } = props, n = Object.assign(document.createElement(tag), rest); if (dataset) Object.assign(n.dataset, dataset); n.append(...kids.filter((k) => k !== null && k !== undefined && k !== '')); return n; };
const say = (text, kind = '') => { $('b-says').textContent = text; $('b-says').className = kind && `b-${kind}`; };
const pause = (ms) => new Promise((ok) => setTimeout(ok, still ? 0 : ms));
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const face = ({ colour, hair }) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 64 64'); s.setAttribute('aria-hidden', 'true');
  const add = (tag, a) => { const n = document.createElementNS(s.namespaceURI, tag); for (const k in a) n.setAttribute(k, a[k]); s.append(n); };
  add('path', { d: 'M6 64c0-15 11-22 26-22s26 7 26 22z', fill: colour }); add('path', { d: 'M27 40h10v8c0 3-10 3-10 0z', fill: '#d9a07c' }); add('circle', { cx: 32, cy: 26, r: 14, fill: '#ecbb98' }); add('path', { d: 'M17 27c-2-15 6-21 15-21s17 6 15 21c-2-7-5-10-8-11-6 3-14 3-17 1-2 2-4 5-5 10z', fill: hair }); return s; };

let people = null, me = null, folk = {}, stranger = null, level = 0, run = 0, held = null, slips = 0;
const stars = [0, 0, 0, 0, 0], seats = {}, things = new Map();

// ------------------------------------------------------------------------------------------------ the room
function seat(id, who) {
  const line = el('span', { className: 'b-line' }, ''), key = el('span', { className: 'b-key' }, id === 'owen' ? 'no key needed' : 'no key yet');
  const b = el('button', { type: 'button', className: 'b-seat', id: `seat-${id}` }, el('span', { className: 'b-face' }, face(who)), el('strong', { translate: false }, who.name), el('span', { className: 'b-role' }, who.role), key, line);
  b.style.setProperty('--c', who.colour); b.dataset.target = id; seats[id] = { b, line, key }; return b;
}
$('b-table').append(...IDS.map((id) => seat(id, PEOPLE[id])), seat('owen', OWEN));
const mark = (id, text, kind = '') => { seats[id].line.textContent = text; seats[id].b.dataset.state = kind; };
const keyOf = (id) => { seats[id].key.textContent = folk[id] ? `key …${folk[id].tail}` : 'no key yet'; };

/** A thing on the desk: { id, title, note, picture (File), text }. */
function put(list) {
  things.clear(); held = null; $('b-tray').replaceChildren();
  for (const t of list) {
    const b = el('button', { type: 'button', className: `b-thing ${t.picture ? 'b-pic' : 'b-paper'}`, draggable: true, id: `thing-${t.id}` });
    b.setAttribute('aria-pressed', 'false');
    if (t.picture) { t.url ??= URL.createObjectURL(t.picture); b.append(el('img', { src: t.url, alt: '', draggable: false })); }
    b.append(el('strong', {}, t.title), t.note ? el('span', {}, t.note) : '');
    b.addEventListener('click', () => hold(held === t.id ? null : t.id));
    b.addEventListener('dragstart', (e) => { hold(t.id); e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; });
    things.set(t.id, { ...t, b }); $('b-tray').append(b);
  }
}
function hold(id) { held = id; for (const [k, t] of things) t.b.setAttribute('aria-pressed', String(k === id)); room.classList.toggle('b-holding', !!id); if (id) say(`You hold "${things.get(id).title}". Now press where it goes.`); }
const gone = (id) => { things.get(id)?.b.remove(); things.delete(id); hold(null); };
async function fly(id, target) {
  const from = things.get(id)?.b, to = room.querySelector(`[data-target="${target}"]`); if (still || !from?.animate || !to) return;
  const a = from.getBoundingClientRect(), z = to.getBoundingClientRect();
  await from.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${z.x + z.width / 2 - a.x - a.width / 2}px,${z.y + z.height / 2 - a.y - a.height / 2}px) scale(.25)`, opacity: .3 }], { duration: 420, easing: 'ease-in' }).finished.catch(() => {});
}

/** What was opened, drawn on the big screen. Every word is put in as text, never as a page. */
function show(note, who = '', open = true) {
  const box = el('article', { className: 'b-brief' }); if (note.lang) box.lang = note.lang;
  box.append(el('p', { className: 'b-from', lang: HERE }, who), el('h3', {}, note.title), el('p', { className: 'b-lead' }, note.lead));
  if (note.bars) { const most = Math.max(...note.bars.flatMap((b) => b.slice(1))); box.append(el('div', { className: 'b-bars' }, ...note.bars.map(([name, cost, saves]) => { const bar = (n, cls, text) => { const i = el('i', { className: cls }); i.style.width = `${Math.max(2, n / most * 62)}%`; return el('span', { className: 'b-bar' }, i, text); }; return el('div', {}, el('b', {}, name), bar(cost, 'b-cost', `£${cost},000 cost`), bar(saves, 'b-saves', `£${saves},000 less lost`)); }))); }
  if (note.points) box.append(el('ul', {}, ...note.points.map((p) => el('li', {}, p))));
  if (note.ask) box.append(el('p', { className: 'b-ask' }, note.ask));
  if (note.en) box.append(el('details', { lang: HERE }, el('summary', {}, 'In English'), el('p', { lang: 'en-GB', translate: false }, note.en)));
  if (open) $('b-screen').replaceChildren(box); return box;
}
const screenSays = (...kids) => $('b-screen').replaceChildren(el('div', { className: 'b-idle' }, ...kids));

// ------------------------------------------------------------------------------------------------ the levels
let drop = async () => {}, press = () => {};
function done(text) {
  stars[level] = Math.max(stars[level], slips === 0 ? 3 : slips <= 2 ? 2 : 1); dots(); hold(null);
  $('b-learn').replaceChildren(el('p', {}, el('strong', {}, 'What you just did: '), text ?? LEVELS[level].learn), el('p', { className: 'b-stars' }, `${'★'.repeat(stars[level])}${'☆'.repeat(3 - stars[level])}`),
    level < 4 ? el('button', { type: 'button', className: 'b-go', id: 'b-next', onclick: () => start(level + 1) }, `Next: ${LEVELS[level + 1].name}`) : '');
  $('b-learn').hidden = false; $('b-next')?.focus();
}
function dots() { $('b-levels').replaceChildren(...LEVELS.map((l, i) => { const b = el('button', { type: 'button', onclick: () => start(i) }, `${i + 1}. ${l.name}`, el('span', {}, stars[i] ? ' ' + '★'.repeat(stars[i]) : '')); if (i === level && run) b.setAttribute('aria-current', 'step'); return b; })); }
const slip = (text) => { slips++; say(text, 'bad'); };

const PLAY = [
  // 1. Swap keys
  async (now) => {
    const cards = shuffle([...IDS.map((id) => ({ id, who: folk[id] })), { id: 'stranger', who: stranger }]), kept = new Set();
    const list = []; for (const c of cards) { list.push({ id: c.id, title: c.who.name, note: `key …${c.who.tail}`, picture: await (c.who.picture ??= people.cardPicture(c.who)) }); if (now !== run) return; }
    put(list); IDS.forEach((id) => { seats[id].key.textContent = 'no key yet'; mark(id, ''); }); mark('owen', '');
    screenSays(el('p', { className: 'b-big' }, 'Five cards, four people.'), el('p', {}, 'Each card is a public key. Everybody may see it. The question is only: whose is it?')); say('Drag a card to its owner. Or press the card, and then the person.');
    const keep = async (thing, id) => { await fly(thing, id); gone(thing); kept.add(id); keyOf(id); mark(id, 'keys swapped', 'ok'); say(`You and ${PEOPLE[id].name} can now write to each other.`, 'good'); if (kept.size === 4) { put([]); done(); } };
    drop = async (thing, id) => {
      const card = thing === 'stranger' ? stranger : folk[thing]; if (id === 'owen') return say('Owen only carries the papers. He gets no key.');
      if (!PEOPLE[id]) return; if (kept.has(id)) return say(`You have the key of ${PEOPLE[id].name} already.`);
      if (card.name !== PEOPLE[id].name) return slip(`This card says "${card.name}", and that is not ${PEOPLE[id].name}.`);
      if (id !== 'tom') return keep(thing, id);
      const [mine, his] = await Promise.all([people.pairNumber(me, card.card), people.pairNumber(folk.tom, me.card)]), same = mine.join() === his.join();
      const digits = (n) => el('span', { className: 'b-digits' }, ...n.map((g) => el('span', {}, g)));
      const answer = (yes) => async () => { if (yes === same) { if (same) { screenSays(el('p', { className: 'b-big' }, 'The same number.'), el('p', {}, 'This card is from Tom.')); await keep(thing, 'tom'); } else { gone(thing); screenSays(el('p', { className: 'b-big' }, 'Well seen.'), el('p', {}, 'Somebody made a card with his name. Whoever it is would have read every briefing for Tom.')); say('That card goes in the bin. Now find the real Tom.', 'good'); } } else slip(same ? 'Look again: every group is the same. This one is Tom.' : 'Stop: the numbers are not the same. You would give a stranger the briefings for Tom.'); };
      $('b-screen').replaceChildren(el('div', { className: 'b-call' }, el('p', { className: 'b-big' }, 'You call Tom, and read the number to each other.'), el('p', {}, 'On your screen:'), digits(mine), el('p', {}, 'Tom reads from his:'), digits(his), el('p', { className: 'b-row' }, el('button', { type: 'button', className: 'b-go', onclick: answer(true) }, 'It is the same'), el('button', { type: 'button', onclick: answer(false) }, 'It is not the same'))));
      say('Compare the two numbers on the big screen.'); hold(null); $('b-screen').querySelector('button').focus();
    };
    press = (id) => say(id === 'owen' ? OWEN.wants : `${PEOPLE[id].name} waits for your card.`);
  },
  // 2. Brief them
  async () => {
    const got = new Set(); IDS.forEach((id) => { keyOf(id); mark(id, 'press to ask'); }); mark('owen', '');
    put(shuffle(IDS).map((id) => ({ id, title: BRIEFINGS[id].card, note: 'a briefing' })));
    screenSays(el('p', { className: 'b-big' }, 'What does each of them want to hear?'), el('p', {}, 'Press a person to ask.')); say('Press the people first. Then give each one a briefing.');
    press = (id) => { const w = id === 'owen' ? OWEN : PEOPLE[id]; screenSays(el('p', { className: 'b-big', lang: w.wantsEn ? 'pt-PT' : HERE }, `"${w.wants}"`), w.wantsEn ? el('p', {}, `"${w.wantsEn}"`) : '', el('p', {}, `${w.name}. `, w.role)); say(`${w.name}: "${w.wantsEn ?? w.wants}"`); };
    const now = run;
    drop = async (thing, id) => {
      if (id === 'owen') return say('Not to Owen yet: a briefing on paper can be read by whoever carries it.'); if (!PEOPLE[id] || got.has(id)) return;
      if (thing !== id) { press(id); return slip(`${PEOPLE[id].name} puts it down after one line. Read again what they want.`); }
      const t = things.get(thing); say(`Signing it, and encrypting it for the key …${folk[id].tail}`); t.b.disabled = true; show(BRIEFINGS[id], `Your briefing for ${PEOPLE[id].name}`);
      const { file } = await sealed(id); if (now !== run) return; gone(thing); got.add(id); mark(id, 'briefing is ready', 'ok');
      screenSays(el('img', { src: URL.createObjectURL(file), alt: `The briefing for ${PEOPLE[id].name}, encrypted: a picture with a drawing.` }), el('p', {}, `The drawing is the briefing. Only the key …${folk[id].tail} opens it.`)); say(`The briefing for ${PEOPLE[id].name} is now a picture.`, 'good');
      if (got.size === 4) done();
    };
  },
  // 3. Hand it over
  async (now) => {
    const got = new Set(); let tried = false; IDS.forEach((id) => { keyOf(id); mark(id, 'waits'); }); mark('owen', 'ready to carry'); put([]); say('Making the four pictures…'); screenSays(el('p', { className: 'b-big' }, 'Four pictures for four people.'));
    const list = await Promise.all(IDS.map(async (id) => { const { file, tail } = await sealed(id); return { id, title: `…${tail}`, note: 'needs this key', picture: file }; })); if (now !== run) return;
    put(shuffle(list)); say('Start with Owen: give him one of the pictures.');
    press = (id) => say(id === 'owen' ? 'Owen: "Give me one. I bring it to them."' : `${PEOPLE[id].name} has the key …${folk[id].tail}.`);
    drop = async (thing, id) => {
      const t = things.get(thing), w = id === 'owen' ? OWEN : PEOPLE[id]; if (!w) return;
      say(`${w.name} tries to open it…`); let note = null; try { note = await people.openWith(t.picture, id === 'owen' ? null : folk[id], me); } catch { /* the key does not fit: that is the lesson */ }
      if (now !== run) return;
      if (id === 'owen') { tried = true; mark('owen', 'cannot read it', 'no'); screenSays(el('img', { src: t.url, alt: 'The encrypted picture, as Owen sees it.' }), el('p', {}, 'This is all that Owen sees. He can carry it, and he cannot read it.')); return say('Now bring each picture to its owner.', 'good'); }
      if (!note) { mark(id, 'does not open', 'no'); return slip(`It does not open for ${w.name}, whose key ends in ${folk[id].tail}. This picture needs the key ${t.title}.`); }
      await fly(thing, id); gone(thing); got.add(id); mark(id, 'has read it', 'ok'); show(note, `${w.name} opened it. Signed by you.`); say(`${w.name} reads it.`, 'good');
      if (got.size === 4) { if (tried) done(); else say('One thing is left: give a picture to Owen. What does he see?'); if (!tried) put([{ ...list[0], b: undefined, id: 'last' }]); }
      else if (!tried) say(`${w.name} reads it. And Owen? Give him one too, and see.`, 'good');
    };
    const inner = drop; drop = async (thing, id) => { await inner(thing, id); if (got.size === 4 && tried && $('b-learn').hidden) { put([]); done(); } };
  },
  // 4. Only some
  async (now) => {
    const chosen = new Set(); put([]); IDS.forEach((id) => { keyOf(id); mark(id, 'not chosen'); }); mark('owen', '');
    const ask = () => { const box = show(PRIVATE, 'Your draft, on your own screen. Nobody else has seen it.', false); $('b-screen').replaceChildren(box, el('p', { className: 'b-row' }, el('button', { type: 'button', className: 'b-go', id: 'b-wall', onclick: wall }, chosen.size ? `Encrypt it and put it on the screen, for: ${[...chosen].map((id) => PEOPLE[id].name).join(', ')}` : 'Choose who has to know'))); $('b-wall').disabled = !chosen.size; };
    press = (id) => { if (id === 'owen') return say('Owen has no key, so it cannot be for him.'); if (chosen.has(id)) chosen.delete(id); else chosen.add(id); seats[id].b.setAttribute('aria-pressed', String(chosen.has(id))); mark(id, chosen.has(id) ? 'chosen' : 'not chosen', chosen.has(id) ? 'ok' : ''); ask(); };
    drop = async () => {}; ask(); say('Press the people who have to know now. Press again to remove a choice.');
    async function wall() {
      const wrong = [...chosen].filter((id) => !PRIVATE_FOR.includes(id)), missing = PRIVATE_FOR.filter((id) => !chosen.has(id));
      if (wrong.length) return slip(`Not ${PEOPLE[wrong[0]].name}: ${PRIVATE_WHY[wrong[0]]}`);
      if (missing.length) return slip(`Somebody is missing: ${missing.map((id) => PEOPLE[id].name).join(' and ')}, ${missing.map((id) => PEOPLE[id].role).join(', ')}.`);
      $('b-wall').disabled = true; press = () => {}; say('Encrypting it, one picture for each…');
      const pics = await Promise.all(PRIVATE_FOR.map((id, i) => people.sealFor(me, folk[id], PRIVATE, ['monarch', 'alpine'][i]))); if (now !== run) return;
      $('b-screen').replaceChildren(el('div', { className: 'b-wall' }, ...pics.map((p) => el('figure', {}, el('img', { src: URL.createObjectURL(p.file), alt: `An encrypted picture for the key ${p.tail}.` }), el('figcaption', {}, `For key …${p.tail}`))))); say('It is on the big screen. Everybody in the room tries to open it.');
      for (const id of IDS) { mark(id, 'tries…'); let ok = false; for (const p of pics) { try { await people.openWith(p.file, folk[id], me); ok = true; } catch { /* not for them */ } } if (now !== run) return; await pause(350); mark(id, ok ? 'has read it' : 'sees a picture', ok ? 'ok' : 'no'); }
      mark('owen', 'sees a picture', 'no'); IDS.forEach((id) => seats[id].b.removeAttribute('aria-pressed')); say('Five people looked at it. Two could read it.', 'good'); done();
    }
  },
  // 5. Decide
  async (now) => {
    IDS.forEach((id) => { keyOf(id); mark(id, 'has answered', 'ok'); }); mark('owen', 'brought the answers'); put([]); say('The answers are on their way…'); screenSays(el('p', { className: 'b-big' }, 'Four answers, for your key only.'));
    const list = await Promise.all(IDS.map(async (id, i) => ({ id, title: `From ${PEOPLE[id].name}`, note: `for your key …${me.tail}`, picture: (await people.sealFor(folk[id], me, ANSWERS[id], ['blossom', 'helix', 'balloon', 'liftoff'][i])).file }))); if (now !== run) return;
    put(list); let read = 0; say('Press an answer, or drag it to the screen, to open it with your key.');
    const openIt = async (thing) => { const t = things.get(thing); if (!t || t.b.disabled) return; t.b.disabled = true; say('Opening it with your key…'); try { const note = await people.openWith(t.picture, me, folk[thing]); if (now !== run) return; show(note, `From ${PEOPLE[thing].name}. The signature is theirs.`); mark(thing, 'read', 'ok'); read++; t.b.classList.add('b-read'); held = null; room.classList.remove('b-holding'); t.b.setAttribute('aria-pressed', 'false'); if (read === 4) { say('You have all four. Now spend the £250,000.', 'good'); const decide = el('button', { type: 'button', className: 'b-go', onclick: budget }, 'Decide'); $('b-screen').append(el('p', { className: 'b-row' }, decide)); decide.focus(); } else say(`${4 - read} more to open.`); } catch { t.b.disabled = false; say('It did not open. Please try again.', 'bad'); } };          // the button stands before the desk, so the keyboard is taken to it (#624)
    for (const [id, t] of things) t.b.addEventListener('click', () => openIt(id)); drop = (thing) => openIt(thing); press = (id) => { if (PEOPLE[id]) openIt(id); };
    function budget() {
      put([]); const boxes = OPTIONS.map((o) => { const i = el('input', { type: 'checkbox', value: o.id, onchange: sum }); return el('label', {}, i, el('span', {}, o.name), el('b', {}, `£${o.cost},000`)); }), total = el('p', { className: 'b-big', id: 'b-total' }), go = el('button', { type: 'button', className: 'b-go', onclick: decide }, 'Sign it, and send it to the board');
      const picked = () => OPTIONS.filter((o) => boxes[OPTIONS.indexOf(o)].querySelector('input').checked); $('b-screen').replaceChildren(el('div', { className: 'b-budget' }, el('h3', {}, 'Where does it go?'), ...boxes, total, go)); sum();
      function sum() { const c = picked().reduce((n, o) => n + o.cost, 0); total.textContent = `${c ? `£${c},000` : '£0'} of £${BUDGET},000`; total.classList.toggle('b-over', c > BUDGET); go.disabled = !c || c > BUDGET; }
      async function decide() {
        const mine = picked(), saves = mine.reduce((n, o) => n + o.saves, 0), best = 1014; if (saves < best) { return slip(`This avoids about £${Math.round(saves)},000 of loss a year. The same money can avoid about four times its cost. Look at the bars that you sent to Tom.`); }
        go.disabled = true; say('Signing it, and encrypting it for each of the four…'); const note = { schema: 'boardroom.decision/1', title: 'Decided', lead: 'Hardware keys, warehouse backups, and a second payment provider.', points: mine.map((o) => `${o.name}: £${o.cost},000`) };
        await Promise.all(IDS.map(async (id) => { const p = await people.sealFor(me, folk[id], note, 'saturn'); await people.openWith(p.file, folk[id], me); if (now === run) mark(id, 'has the decision', 'ok'); })); if (now !== run) return; stars[4] = slips === 0 ? 3 : slips <= 2 ? 2 : 1; end();
      }
    }
  },
];
const AT_LANG = /^\/[a-z]{2}(?=\/)/.exec(location.pathname)?.[0] ?? '';          // '/pt' on /pt/use-cases/brief-a-board/: the guide in the language of this page, whatever the browser's (#625)
function end() {
  dots(); say('The board has decided.', 'good'); const n = stars.reduce((a, b) => a + b, 0);
  $('b-screen').replaceChildren(el('div', { className: 'b-end' }, el('p', { className: 'b-big' }, `£250,000 spent, about £1 million a year less to lose.`), el('p', { className: 'b-stars' }, `${n} of 15 stars`), el('p', {}, 'If you worry about cybersecurity, begin with how you receive information. You can swap cards and write to each other for real, today. Send is a beta, so begin with something small.'),
    el('p', { className: 'b-row' }, el('a', { className: 'b-go', href: `${AT_LANG}/use-cases/write-to-each-other/` }, 'Swap cards with a real person'), el('a', { href: 'https://newsroom.sgit.ai/articles/if-i-were-a-ciso-today.html' }, 'Read: If I were a CISO today'))));
  done(LEVELS[4].learn); $('b-screen').scrollIntoView({ block: 'nearest' });
}
const made = {}; const sealed = (id) => (made[id] ??= people.sealFor(me, folk[id], BRIEFINGS[id], 'saturn'));

async function start(n) {
  level = n; slips = 0; room.dataset.on = ''; const now = ++run; hold(null); $('b-learn').hidden = true; for (const id of [...IDS, 'owen']) { seats[id].b.removeAttribute('aria-pressed'); mark(id, ''); }
  const l = LEVELS[n]; $('b-title').textContent = l.title; $('b-text').textContent = l.text; $('b-hint').textContent = l.hint; dots();
  try { await ready(); } catch (e) { console.error(e); loading = null; say('The game did not load. Press the number of a level to try again.', 'bad'); return screenSays(el('p', { className: 'b-big' }, 'The game did not load.')); }
  if (now === run) await PLAY[n](now);
}

// ------------------------------------------------------------------------------------------------ dragging and pressing
let busy = false;
const give = async (thing, target) => { if (busy || !things.has(thing)) return; busy = true; try { await drop(thing, target); } catch (e) { console.error(e); say('Something went wrong here. Press the number of the level to begin it again.', 'bad'); } finally { busy = false; hold(null); } };
for (const t of room.querySelectorAll('[data-target]')) {
  t.addEventListener('dragover', (e) => { e.preventDefault(); t.classList.add('b-over'); }); t.addEventListener('dragleave', () => t.classList.remove('b-over'));
  t.addEventListener('drop', (e) => { e.preventDefault(); t.classList.remove('b-over'); give(held ?? e.dataTransfer.getData('text/plain'), t.dataset.target); });
}
for (const id of [...IDS, 'owen']) seats[id].b.addEventListener('click', () => (held ? give(held, id) : press(id)));

// On a phone the desk stays at the bottom of the window, with the line that says what happened.
const narrow = matchMedia('(max-width:820px)'), line = $('b-says'), home = line.parentElement, settle = () => (narrow.matches ? $('b-desk').prepend(line) : home.append(line)); settle(); narrow.addEventListener('change', settle);

const load = async () => {
  screenSays(el('p', { className: 'b-big' }, 'The board is coming in…'), el('p', {}, 'Your browser makes real keys for six people. This takes a few seconds.'));
  people = await import('./people.mjs'); let n = 0; const make = async (name) => { const p = await people.makePerson(name); say(`Keys made: ${++n} of 6`); return p; };
  const all = await Promise.all(['New CISO', ...IDS.map((id) => PEOPLE[id].name), 'Tom'].map(make)); me = all[0]; IDS.forEach((id, i) => { folk[id] = all[i + 1]; }); stranger = all[5];
};
let loading = null; const ready = () => (loading ??= load());
screenSays(el('p', { className: 'b-big' }, 'You are the new head of security.'), el('p', {}, 'Four people on the board need to hear from you, and nobody else may read it.'), el('p', { className: 'b-row' }, el('button', { type: 'button', className: 'b-go', id: 'b-start', onclick: () => start(0) }, 'Start the game')));
dots();

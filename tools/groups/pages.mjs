// Writes the pages of "Who it is for" (issue 229) into website/pages/, as HTML in the look of the home page.
//   node tools/groups/pages.mjs           write them
//   node tools/groups/pages.mjs --check   fail when a page differs from what the data says
// The words are website/data/groups.json; the status of every feature is website/data/features.json, found by its id.
// Only a group with "live": true gets a page; the others stay as data until they can go live. The markup and the
// drawings are cl-1.send.ambassador's mock-up (Site__Agent__Outreach 53af860, 229/build.mjs and parts/), with its
// classes renamed: the home page's own as h-, the rest as g- (website/assets/product.css).
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, BRANDS, tree, brandCard, secretCard, reportCard, handOver, trayCard } from './draw.mjs';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..');
const rd = (...p) => readFileSync(join(root, ...p), 'utf8');
const { groups, features, contact } = JSON.parse(rd('website', 'data', 'groups.json'));
const status = Object.fromEntries(JSON.parse(rd('website', 'data', 'features.json')).sections.flatMap((s) => s.features).filter((f) => f.id).map((f) => [f.id, f.status]));
const hills = readFileSync(join(here, 'hills.svg'), 'utf8').trim();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const issue = (n) => `https://github.com/SovereignWebsite/Issues__Send/issues/${n}`;
const live = groups.filter((g) => g.live).sort((a, b) => a.order - b.order);
const SHARED = new Set(['sec', 'sec--soft', 'sec__head', 'btns', 'btn', 'btn--two', 'lead', 'note', 'hero', 'hero__w', 'stage', 'scene', 'wrap', 'steps', 'end', 'help', 'tag']);
const classes = (html) => html.replace(/ class="([^"]*)"/g, (m, c) => ` class="${c.split(/\s+/).filter(Boolean).map((k) => (SHARED.has(k) ? 'h-' : 'g-') + k).join(' ')}"`);
const local = (u) => u.replace(/^https:\/\/send\.sgit\.ai\//, '/');

function side(g) {
  const all = [...g.today, ...g.coming].map((id) => {
    const f = features[id]; if (!f) throw Error(`${g.id}: no feature "${id}" in groups.json`);
    const st = status[f.entry]; if (!st) throw Error(`${id}: no entry "${f.entry}" in features.json`);
    return { id, ...f, status: st };
  });
  return { now: all.filter((f) => f.status === 'shipped' || f.status === 'trial'), next: all.filter((f) => f.status !== 'shipped' && f.status !== 'trial') };
}
const item = (f) => `<li data-feature="${f.entry}" data-state="${f.status}"><b>${esc(f.title)}</b>${f.status === 'trial' ? '<span class="tag">trial: made-up secrets only</span>' : ''}<p>${esc(f.text)}</p>${f.status === 'shipped' || f.status === 'trial' ? (f.see ? `<a class="link" href="${local(f.see)}">See it<span class="vh">: ${esc(f.title)}</span></a>` : '') : (f.issue ? `<a class="link" href="${issue(f.issue)}">Follow the work<span class="vh"> on: ${esc(f.title)}</span></a>` : '')}</li>`;
const href = (g) => g.button.to === 'talk' ? (contact.talk || '#talk') : local(g.button.to);
const btn = (g) => `<a class="btn" href="${href(g)}">${esc(g.button.text)}</a>` + (href(g) === '#talk' ? `<p class="pre">${esc(contact.preview_note)}</p>` : '');
/** For a visitor who is on the wrong one of two pages that look alike. A page that is not live gets no link. */
const instead = (g) => { const o = g.instead && live.find((x) => x.id === g.instead.group); return o ? `<p class="note">${esc(g.instead.question)} <a href="${o.address}">${esc(g.instead.text)}</a></p>` : ''; };
const brandbox = (first) => `<div class="brandbox" data-brand="${first}">${brandCard().replace('>Marram<', `>${BRANDS[first].name}<`)}
<div class="try"><fieldset><legend>See it in another brand</legend>${['marram', 'ferncombe', 'send'].map((b) => `<label><input type="radio" name="brand" value="${b}"${b === first ? ' checked' : ''}> ${BRANDS[b].name}</label>`).join('')}</fieldset>
<label class="nm" for="co">Or type your company's name</label><input type="text" id="co" maxlength="18" autocomplete="off">
<p><b>Preview your colours here. We change the code by hand to set up your version.</b> What you type stays on this page. Marram and Ferncombe are made up.</p></div></div>`;
const HERO = {
  msps: () => brandbox('marram'), 'own-version': () => brandbox('ferncombe'),
  consultancies: reportCard, agents: handOver, professionals: trayCard,
  logins: () => `<div>${secretCard()}<div class="say">And say this on a call: <b>maple river candle orbit velvet stone</b></div></div>`,
};
const section = (block, title, lead, body) => `<section class="sec sec--soft"><div class="wrap"><div class="sec__head"><h2>${title}</h2><p class="lead">${lead}</p></div>${body}</div></section>`;
const EXTRA = {
  msps: () => `<section class="sec sec--soft" data-block="send-pair"><div class="wrap pair">${tree()}<div class="pair__w"><h2>You look after the customers. This goes with it</h2><p class="lead">You put it in place once. Each customer uses it with its own clients, and everybody sees your name.</p>
<h3>Who looks after it? You choose</h3><ul class="fork"><li><b>You do</b>You have the code, and you run it. You owe us nothing, not even a message.</li><li><b>We do it with you</b>We make the changes you ask for. We are still working out what "keeping it up to date" includes, so talk to us about what you need.</li></ul></div></div></section>`,
  logins: () => `<section class="sec sec--soft" data-block="send-chats"><div class="wrap"><div class="sec__head"><h2>The same chat, twice</h2><p class="lead">A made-up client, a made-up login. This is how it works on send.sgit.ai, as a trial. Look at what is still there three months later.</p></div><div class="chats">
<div class="chat"><h3>The password in the chat</h3><time datetime="2026-09-21">Monday, 21 September</time><p class="msg msg--me msg--open">Your new site is ready! Here is the login: <code>maren</code><code>Harbour-Blue-42</code></p><p class="msg">Lovely, thank you</p><time datetime="2026-12-21">Monday, 21 December</time><p class="after"><b>It is still there.</b> Anyone who opens this chat can read it: on a lost phone, on a shared computer, in a backup.</p></div>
<div class="chat"><h3>The password in a picture</h3><time datetime="2026-09-21">Monday, 21 September</time><div class="msg msg--me">${secretCard('')}Your new site is ready! Open this picture at send.sgit.ai. I will call you with the words.</div><p class="call"><b>On the phone</b>"maple river candle orbit velvet stone"</p><time datetime="2026-12-21">Monday, 21 December</time><p class="after"><b>A picture is still there.</b> Without the words, it does not show the login. After the end date, our page refuses to open it at all.</p></div>
</div><p class="checked"><b>One habit to keep:</b> ask your client to change the password after the first login. Then the old one is worth nothing, wherever it is.</p></div></section>`,
  consultancies: () => section('send-check', 'What we say, and where you can check it', 'Do not take our word for it. Here is where to look.', `<ul class="claims">${[
    ['The server never gets the key', 'It is in the part of the link after the #, or it goes by another road. The server stores what your browser locked.', 'What the server sees', 'https://send.sgit.ai/learn/security/'],
    ['The code on the page is pinned', 'The pages load one release of our code. Every file in it is listed with its hash.', 'The release', 'https://api.send.sgit.ai/'],
    ['We list what does not exist', 'Working, on trial, planned or missing: one public page, made from data.', 'The list', 'https://send.sgit.ai/about/reality/'],
  ].map(([a, b, c, u]) => `<li><b>${a}</b><p>${b}</p><a class="link" href="${u}">${c}</a></li>`).join('')}</ul>
<div class="limits"><h3>What we do not claim</h3><ul><li><b>Not reviewed.</b> Nobody outside the project has looked at how we use the encryption.</li><li><b>Not hidden from the server:</b> the size, the time, and how often a file was fetched.</li><li><b>Not stronger than your chat.</b> A link with the key in it is as private as the place where you put it.</li><li><b>Not finished.</b> It is a beta.</li></ul></div>`),
  agents: () => section('send-code', 'Three rules for an agent that sends', 'They come from the page that we wrote for agents.', `<ol class="claims">${[
    ['The access key is for sending', 'It comes from a secret store, and goes in a header. Never in a link, a log or a chat.'],
    ['The link opens the file', 'The key to the file is in the link. Treat the whole link as a secret, and do not keep it in a log.'],
    ['Set an end date, not one download', 'An agent may have to try twice. A limit of one download can shut out the right reader.'],
  ].map(([a, b]) => `<li><b>${a}</b><p>${b}</p></li>`).join('')}</ol>
<pre class="code" tabindex="0" aria-label="Example code for a page"><code>${esc(`import * as send from 'https://api.send.sgit.ai/v0.1.3/send/send-api.js'

const api = new send.SendTransfers({ endpoint: 'https://send.sgraph.ai', accessToken })
const r = await api.send({ bytes, filename: 'report.pdf',
                           expiresAt: Date.now() + 7 * 86400e3 })`)}</code></pre><p class="checked">From the <a href="https://send.sgit.ai/use/">examples on the site</a>, where there is one in Python too.</p>`),
  'own-version': () => section('send-yours', 'What is yours, and what stays the same', 'You change how it looks and what it says. The way it locks a file stays the one that everybody can check.', `<div class="mine"><div><h3>Yours</h3><ul><li>The name and the logo</li><li>The colours and the typeface</li><li>The words, and the pages</li><li>The address</li><li>The server, if you want your own</li></ul></div><div><h3>The same for everybody</h3><ul><li>Files are locked in the browser first</li><li>The server never gets the key</li><li>Whoever opens a file needs no account</li><li>The code is open, and yours to keep</li></ul></div></div>`),
  professionals: () => section('send-ask-us', 'Three things we would like to know', 'We have not asked anybody in your work yet. Your answers decide what we build.', `<ol class="claims">${[
    ['How do the papers reach you today?', 'Email, a portal, a chat, a paper folder at the door?'],
    ['What goes wrong most often?', 'The wrong file, the lost email, the client who cannot log in?'],
    ['Who else has to open them?', 'Only you, a colleague, or somebody outside your office?'],
  ].map(([a, b]) => `<li><b>${a}</b><p>${b}</p></li>`).join('')}</ol><p class="checked">Tell us how you work. Please leave out your clients' names and their papers.</p>`),
};
const SCRIPT = { msps: true, 'own-version': true };
const DEFS = '<svg width="0" height="0" class="h-defs" aria-hidden="true"><defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0D2A40"/><stop offset=".6" stop-color="#2A6F75"/><stop offset="1" stop-color="#EDB267"/></linearGradient></defs></svg>';
const end = hills.replace(/id="hills"/, 'id="hills2"').replace(/(id="|url\(#|href="#)(?!hills2")([\w-]+)/g, '$1$2-e');

function page(g) {
  const { now, next } = side(g);
  const pics = STEPS[g.id](g.case.map((s) => `A drawing: ${esc(s.picture[0].toLowerCase() + s.picture.slice(1))}.`));
  const front = `---\ntitle: ${g.name}\ndescription: ${g.lead}\nlook: product\n---\n`;
  const body = `<section class="stage hero">${hills}<div class="wrap">
<div class="hero__w"><p class="who-line">${esc(g.who)}</p><h1>${esc(g.title)}</h1><p class="lead">${esc(g.lead)}</p><div class="btns">${btn(g)}</div><p class="note beta">${esc(g.note)}</p>${instead(g)}</div>
${HERO[g.id]()}
</div></section>
<section class="sec" id="how"><div class="wrap"><div class="sec__head"><h2>${esc(g.case_title)}</h2><p class="lead">${esc(g.case_lead)}</p></div>
<ol class="steps">${g.case.map((s, i) => `<li>${pics[i]}<h3><span>${i + 1}</span>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('\n')}</ol></div></section>
${EXTRA[g.id]()}
<section class="sec" id="now"><div class="wrap"><div class="sec__head"><h2>What works today, and what is coming</h2><p class="lead">Every status here comes from <a href="/about/reality/">the list of what exists</a>.</p></div><div class="state">
<div class="now"><h3><svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="15" fill="#0B7570"/><path d="M8 15.5l5 5 9-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>Works today</h3><ul>${now.map(item).join('\n')}</ul></div>
<div><h3><svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="13" fill="none" stroke="#B87A10" stroke-width="3" stroke-dasharray="5 4"/></svg>Coming, not there yet</h3><ul>${next.map(item).join('\n')}</ul></div></div>
<p class="checked">We promise no dates.</p></div></section>
<section class="sec sec--soft" id="help"><div class="wrap help"><div class="sec__head"><h2>Questions you may have</h2></div><div>${g.questions.map(([q, a], i) => `<details${i ? '' : ' open'}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div></section>
<section class="stage end">${end}<div class="wrap"><h2>${esc(g.end.title)}</h2><p class="lead">${esc(g.end.lead)}</p><div class="btns">${btn(g)}</div>${href(g) === '#talk' ? `<div class="talk" id="talk"><p>${esc(contact.page_note).replace(/\[([^\]]+)\]\((https:[^)]+)\)/g, '<a href="$2">$1</a>')}</p>${g.talk_questions ? `<p><b>What we will ask you:</b></p><ol>${g.talk_questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ol>${g.talk_after ? `<p>${esc(g.talk_after)}</p>` : ''}` : ''}</div>` : ''}<p class="others">More: ${live.filter((o) => o !== g).map((o) => `<a href="${o.address}">${esc(o.name)}</a>`).concat('<a href="/for/">Who it is for</a>').join(' · ')}</p></div></section>${SCRIPT[g.id] ? '\n<script src="/assets/for/brand.js" defer></script>' : ''}`;
  return front + DEFS + '\n' + classes(body).replace(/ class="g-vh"/g, ' class="g-vh"') + '\n';
}
function index() {
  const front = `---\ntitle: Who it is for\ndescription: One page for each group that Send is made for: what it does for them today, what is coming, and one way to start.\nlook: product\n---\n`;
  const extra = { msps: tree, logins: () => secretCard('bigcard'), consultancies: reportCard, agents: handOver, 'own-version': brandCard, professionals: trayCard };
  const body = `<section class="sec"><div class="wrap"><div class="sec__head"><h1>Who it is for</h1><p class="lead">One page for each group. Each says what works today and what is coming, from <a href="/about/reality/">the list of what exists</a>.</p></div>
<ul class="cards">${live.map((g) => `<li><a href="${g.address}">${extra[g.id]()}<b>${esc(g.name)}</b><span>${esc(g.title)}</span></a></li>`).join('\n')}</ul></div></section>`;
  return front + DEFS + '\n' + classes(body) + '\n';
}
const want = { 'website/pages/for/index.html': index() };
for (const g of live) want[`website/pages${g.address}index.html`] = page(g);
const gone = groups.filter((g) => !g.live).map((g) => `website/pages${g.address}index.html`);
const check = process.argv.includes('--check'); let bad = 0;
for (const [f, s] of Object.entries(want)) {
  const p = join(root, f);
  if (check) { if (!existsSync(p) || readFileSync(p, 'utf8') !== s) { console.error(`not what the data says: ${f} (run node tools/groups/pages.mjs)`); bad++; } }
  else { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, s); }
}
for (const f of gone) if (existsSync(join(root, f))) { if (check) { console.error(`${f}: its group is not live`); bad++; } else rmSync(dirname(join(root, f)), { recursive: true }); }
console.log(`${Object.keys(want).length} pages ${check ? 'checked' : 'written'}`); process.exit(bad ? 1 : 0);

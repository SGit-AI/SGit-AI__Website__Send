// Writes the pages of /use-cases/ (issue 303) into website/pages/, as HTML in the look of the home page.
//   node tools/use-cases/pages.mjs           write them
//   node tools/use-cases/pages.mjs --check   fail when a page differs from what the data says, or shows what does not work
// The words are website/data/use-cases.json. The product on each page is not made here: a line such as <!-- part: secret -->
// is where tools/sitekit.py puts website/parts/secret.html, the same file as on /secret/. The attributes of the box around it
// set it up for the job; secret.mjs, send.js and ask.js say which there are.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { STEPS, SMALL, picture, invitation, message, filePicture, lockCard, envelope } from './draw.mjs';
const root = join(import.meta.dirname, '..', '..'), rd = (...p) => readFileSync(join(root, ...p), 'utf8');
const { groups, cases } = JSON.parse(rd('website', 'data', 'use-cases.json')), crumb = JSON.parse(rd('website', 'data', 'agents.json')).agents.find((a) => a.id === 'crumb');
const status = Object.fromEntries(JSON.parse(rd('website', 'data', 'features.json')).sections.flatMap((s) => s.features).filter((f) => f.id).map((f) => [f.id, f.status]));
const hills = rd('tools', 'groups', 'hills.svg').trim().replace('class="scene"', 'class="h-scene"');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DEFS = '<svg width="0" height="0" class="h-defs" aria-hidden="true"><defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0D2A40"/><stop offset=".6" stop-color="#2A6F75"/><stop offset="1" stop-color="#EDB267"/></linearGradient></defs></svg>';
const LOOK = 'look: product\n', CSS = '<link rel="stylesheet" href="/assets/use-cases.css">', address = (c) => c.page ? `/use-cases/${c.id}/` : c.href;
const small = (c) => SMALL[c.id]('').replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"');        // the words are beside it
const NO_SCRIPT = '<noscript><p class="sg-warn">This page needs JavaScript, because it encrypts in your browser. Switch it on and load the page again.</p></noscript>';

/** front: what the page may do. /secret/ and a page with its product may make no request at all; so may the others, because a secret does not come to us. */
const FREE = 'policy: []\napi: yes\n';
// Use the same form and reader as the card tool. The invitation supplies a translated example.
const PRODUCTS = {
  invitation: { wide: true, front: 'strict: yes\npictures: own\napi: yes\n', script: '/assets/tools/start.mjs',
    css: '<link rel="stylesheet" href="/assets/tools/tools.css"><link rel="stylesheet" href="/assets/tools/cards.css">',
    html: g => `<div class="t t--wide">
<div class="u-panel"><p>Keep a private door code off the card. <a href="/use-cases/for-one-person/">Send it just to one guest</a></p></div>
<div id="invitation-example" hidden><b>${esc(g.sample[0])}</b> <span>${esc(g.sample[1])}</span></div>
<details id="invitation-options" hidden><summary>Change how it looks</summary></details>
<!-- part: card-creator text=send-an-invitation -->
</div>` },
  secret: { front: 'boot: yes\nstrict: yes\npictures: own\napi: yes\n', css: '<link rel="stylesheet" href="/assets/secret/secret.css">', script: '/assets/secret/start.mjs', last: '/assets/secret/next.mjs',
    html: (g, id) => `<div class="job sealed" data-first="make" data-field="${esc(g.field ?? 'The password')}" data-decided="template days art kind">\n<!-- part: secret level=2 text=${id} -->\n</div>` },          // field: the label of the box, for the job of the page
  person: { front: FREE + 'pictures: own\n', script: '/assets/app/send.js', html: () => `<div class="job" data-what="secret" data-who="person" data-decided="what who">\n${NO_SCRIPT}\n<!-- part: send level=2 text=for-one-person -->\n</div>` },
  ask: { front: FREE, script: '/assets/app/ask.js', html: () => `<div class="job" data-page="/use-cases/for-one-person/" data-message="Please send me the password, so that only I can open it.">\n<h2>Your public key to ask with</h2>\n${NO_SCRIPT}\n<!-- part: key level=2 text=ask-for-a-secret -->\n</div>` },
  letter: { front: FREE + 'pictures: own\n', script: '/assets/app/letter-case.js', html: () => `<div class="job" id="letter-case">\n${NO_SCRIPT}\n<h2>Write a letter</h2>\n<p>Whoever has the picture can open it.</p>\n<p class="row-actions"><button type="button" class="btn" id="letter-new">Write a letter</button> <a class="btn secondary" id="letter-open" href="/open/">Open one</a> <button type="button" class="btn secondary" id="letter-start">For one person: swap keys first</button></p>\n<p>They get your key, you get theirs, then you write. You swap keys once with each person, and then only they can open what you write to them.</p>\n<p class="muted">The page asks you for a name, and makes a picture of your key to send.</p>\n</div>` },          // #576 P1, #601: the swap of the home page (swap.js), and a way to open a letter. #1127: first a letter that whoever has the picture opens (letter-open.mjs)
  agents: { front: FREE + 'pictures: own\n', script: '/assets/app/send.js', html: () => `<h2>Try it with a test agent</h2>
<p>Encrypt something made up for Crumb, then open it as Crumb.</p>
<div class="job" data-what="secret" data-who="person" data-to="${crumb.publicKey}" data-text="A made-up key: tulip-ladder-42" data-decided="what who to">\n${NO_SCRIPT}\n<!-- part: send level=2 text=between-agents -->\n</div>
<p class="u-second"><a href="/test-agents/">The test agents</a> have a prompt too, so that your own AI can play Crumb.</p>` },
};
/** A product that needs the width of the page: a game. It stands under the words, and not beside them. */
PRODUCTS.board = { wide: true, front: FREE + 'pictures: own\n', css: '<link rel="stylesheet" href="/assets/app/board/board.css">', script: '/assets/app/board/game.mjs', html: () => `${NO_SCRIPT}
<div id="board"><nav id="b-levels" aria-label="The levels"></nav>
<div class="b-grid"><div><section class="b-panel" aria-labelledby="b-title"><h2 id="b-title">The Boardroom</h2><p id="b-text">A game in five levels. Drag things, or press a thing and then the place where it goes.</p><p id="b-hint"></p><p id="b-says" role="status"></p></section><div id="b-learn" hidden></div></div>
<section id="b-screen" data-target="screen" aria-label="The big screen"></section></div>
<section id="b-table" aria-label="The people at the table"></section>
<section class="b-panel" id="b-desk" aria-labelledby="b-desk-title"><h2 id="b-desk-title">Your desk</h2><div id="b-tray"></div></section>
<p class="b-note">Thistlewood Retail, its people and the event of level 4 are invented. The figures come from <a href="https://newsroom.sgit.ai/articles/inside-the-thistlewood-twin.html">the Thistlewood twin</a>, a model of that company.</p></div>` };
// Use the form's values in a compact summary, before a file is chosen (#753).
const form = rd('website', 'parts', 'send.html');
function presets(id, title, zero) {
  const select = form.match(new RegExp('<select id="' + id + '"[^>]*>([^]*?)</select>'))?.[1] ?? '';
  const options = [...select.matchAll(/<option value="(\d+)"[^>]*>([^<]+)<\/option>/g)];
  if (!options.length || options.length !== select.split('<option').length - 1) throw new Error('Check the choices for ' + id);
  const values = options.map(m => m[1]).sort((a, b) => Number(a === '0') - Number(b === '0'));
  return `<br><b>${title}</b> ` + values.map((value, i) =>
    `<span data-${id}="${value}">${i ? ' · ' : ''}<span>${value === '0' ? zero : value}</span></span>`).join('');
}
const limits = presets('expires', 'Days:', 'no end date') + presets('downloads', 'Downloads:', 'unlimited');

/** A file, both ways: in a picture, and in the person's own Google Drive. So this page can reach the servers that /send/ can, and no other of the use cases can. size: which way for which size, said before the choice. who: who can open it first, 'open' unless the job says otherwise; with 'person' the job has decided it, and the field for their key comes right after the file. */
PRODUCTS.file = { front: 'policy: [server, vault-files, drive, drive-sign-out, drive-photo]\npictures: blob\n', script: '/assets/app/send.js', html: (g, id) => `<h2>${esc(g.box)}</h2>
<ul class="u-size">${g.sizes.map(([b, t, extra]) => {
    const audience = id === 'send-a-quote' ? ` data-quote-for="${esc(extra)}"${extra === 'open' ? '' : ' hidden'}` : ''
    return `<li${audience}><b>${esc(b)}</b> ${esc(t)}${extra === 'presets' ? limits : ''}</li>`
}).join('')}</ul>
<div class="job" data-who="${esc(g.who ?? 'open')}"${g.way ? ` data-way="${esc(g.way)}"` : ''} data-decided="file${g.who === 'person' ? ' who' : ''}">\n${NO_SCRIPT}\n<!-- part: send level=2 text=${id} -->\n</div>` };
const EXTRA = {
  'no-key': () => `<section class="h-sec"><div class="h-wrap"><div class="u-text u-gap"><h2>They have no key yet?</h2><p class="h-lead">They make one in their browser, once. Under "Ask them for their key", in the form above, is a message that you can copy and send. They answer with a picture, their public key, and you give it to the form.</p></div></div></section>`,
  'agent-asks': () => `<section class="h-sec" id="ai-agent"><div class="h-wrap"><div class="u-text u-gap"><h2>Give an AI agent an API key without putting it in the chat</h2><p class="h-lead">Here the agent asks, and you type.</p>
<ol><li><b>The agent makes its own key.</b> It opens this page in its own browser, and gives you its public key: a picture, or the same as text. <a href="/use-cases/between-agents/#steps">These are its steps.</a></li>
<li><b>You type the API key.</b> <a href="/use-cases/for-one-person/">On this page</a> you give the public key, and then the key. Your browser encrypts it, and gives you a picture.</li>
<li><b>You put that picture in the chat.</b> A script of the agent opens it and uses the key, and never prints it.</li></ol>
<p>The agent has to run a script that drives a browser, and that browser has to keep its data. An agent that only talks cannot do this.</p>
<p><b>The agent then has the key.</b> So make one just for this, that can do little, and that you can take back. Does the agent only have to log in? Then a password manager that fills it in is safer.</p></div></div></section>`,
  'agent-steps': () => `<section class="h-sec" id="steps"><div class="h-wrap"><div class="h-sec__head"><h2>The steps, for your agents</h2><p class="h-lead">Give both agents the address of this page. The <a href="/use-cases/between-agents/index.md">text version</a> has all that they need.</p></div>
<div class="u-text">
<!-- part: agent-steps -->
</div></div></section>`,
};
/** picture: 'file' for a file, 'card' for the one of /secret/, 'message' for the one of /send/, 'lock' for a public key, and answer: { picture, message } from the other person. */
const PIC = { invitation: [() => invitation(22, 18), 'A drawing of the invitation in the chat, with Saturn on the front.'], envelope: [() => envelope(0, 10), 'A drawing: the picture of a letter, an envelope with a stamp and a red seal, and a row of small coloured marks that are the encrypted letter.'], lock: [lockCard, 'A drawing: the picture of a public key, a light card with an open lock that smiles. Its body is made of small coloured marks.'], file: [filePicture, 'A drawing: the picture, with the words A file for you.'], card: [picture, 'A drawing: the picture, a dark card with the planet Saturn and the words A secret for you. Its ring is made of small coloured marks.'], message: [message, 'A drawing: the picture, a dark card with the planet Saturn and the words An encrypted message, for one person. Its ring is made of small coloured marks.'] };
const pic = (kind) => kind ? `<svg viewBox="0 0 200 232" role="img" aria-label="${PIC[kind][1]}">${PIC[kind][0]()}</svg>` : '';
const chat = ({ picture: kind, message, other, answer }) => {
  const say = (t) => esc(t).replace(/https:\/\/send\.sgit\.ai(\/[\w\/-]+)/g, (u, p) => `<a href="${p}">${u}</a>`).replace(/\n/g, '<br>');          // an address with a page in an example is a link (#601); the bare address stays text, so that no page sends a person to the home page
  return `<div class="g-chat"><h3>In the chat</h3><div class="g-msg g-msg--me u-link">${pic(kind)}${say(message)}</div>${answer ? `<div class="g-msg u-link">${pic(answer.picture)}${say(answer.message)}</div>` : ''}${other ? `<p class="g-call"><b>In another chat</b>"${esc(other)}"</p>` : ''}</div>`;
};

/** The size of page.seen, what the other person sees: a real one, made by quote.mjs. */
const SEEN = { width: 672, height: 825 };
/** A page with a "when" (issue 362) keeps that sentence near the top and gives its lead to its steps, so that the field of the product stays in the first screen of a phone (issue 620). */
// An answer may point to Open, the sent list or reuse the More choices link.
function answerLink(kind, more) {
  if (kind === undefined) return '';
  if (kind !== 'sent' && kind !== 'more' && kind !== 'open') throw new Error('Unknown answer link: ' + kind);
  const [url, label] = kind === 'open' ? ['/open/', 'Open the reply picture']
    : kind === 'sent' ? ['/sent/', 'What you sent'] : more;
  return ` <a href="${esc(url)}">${esc(label)}</a>`;
}

function page(c) {
  const g = c.page, product = PRODUCTS[g.product], next = cases.find((x) => x.id === g.next), pics = STEPS[c.id](g.steps.map((s) => esc(s[2])));
  const [href, title, text] = g.more;
  let n = 0;                                                    // every second part has the other ground
  return `---\ntitle: ${g.title}\ndescription: ${g.description}\n${LOOK}${product.front}head: ${CSS}${product.css ?? ''}\n---\n${DEFS}
<section class="h-stage u-top${product.wide ? ' u-wide' : ''}">${hills}<div class="h-wrap">
<div class="u-words"><h1>${esc(g.h1)}</h1>${g.when ? '' : `<p class="h-lead">${esc(g.lead)}</p>`}${g.or ? `<p class="u-or"><a href="${esc(g.or.href)}">${esc(g.or.text)}</a></p>` : ''}<p class="u-free">${esc(g.free).replace(/^Free\*/, STAR)}</p>${g.when ? `<p class="u-when">${esc(g.when)}</p>` : ''}</div>
<div class="u-side"><div class="${product.wide ? 'u-play' : 'u-panel'}" id="${g.product === 'invitation' ? 'invitation' : 'try'}">
${product.html(g, c.id)}
</div>
<p class="u-more">${esc(g.note)}</p></div>
</div></section>
<section class="h-sec" id="how"><div class="h-wrap"><div class="h-sec__head"><h2>${esc(g.steps_title)}</h2>${g.when ? `<p class="h-lead">${esc(g.lead)}</p>` : ''}</div>
<ol class="h-steps">${g.steps.map(([t, p], i) => `<li>${pics[i]}<h3><span>${i + 1}</span> ${esc(t)}</h3><p>${esc(p)}</p></li>`).join('\n')}</ol></div></section>
${g.extra ? EXTRA[g.extra]() : ''}
${g.chat ? `<section class="h-sec"><div class="h-wrap"><div class="h-sec__head"><h2>${esc(g.other_title)}</h2><p class="h-lead">${esc(g.other_lead)}</p></div>
<div class="u-other">${chat(g.chat)}
<ol class="u-does">${g.does.map(([t, p], i) => `<li><span aria-hidden="true">${i + 1}</span><div><b>${esc(t)}</b><p>${esc(p)}</p></div></li>`).join('\n')}</ol></div>${g.seen ? `<figure class="u-seen"><img src="${g.seen.image}" alt="${esc(g.seen.alt)}" width="${SEEN.width}" height="${SEEN.height}" loading="lazy"><figcaption>${esc(g.seen.says)}</figcaption></figure>` : ''}</div></section>` : ''}
<section class="h-sec" id="help"><div class="h-wrap h-help"><div class="h-sec__head"><h2>Questions</h2></div><div>${g.questions.map(([q, a, link], i) => `<details${i ? '' : ' open'}><summary>${esc(q)}</summary><p>${esc(a)}${answerLink(link, g.more)}</p></details>`).join('')}</div></div></section>
<section class="h-sec"><div class="h-wrap"><div class="h-sec__head"><h2>What next?</h2></div>
<a class="u-next" href="${address(next)}">${small(next)}<span><i>The next use case</i><b>${esc(next.name)}</b>${esc(next.text)}</span></a>
<ul class="g-claims u-ways"><li><b>More choices</b><p>${esc(text)}</p><a class="g-link" href="${href}">${esc(title)}</a></li><li><b>All use cases</b><p>What people do with Send, one page for each job.</p><a class="g-link" href="/use-cases/">See them all</a></li><li><b>What we can see</b><p>Who can open it, what a server gets, and what has been reviewed.</p><a class="g-link" href="/learn/security/">Read about security</a></li></ul></div></section>
<script type="module" src="${product.script}"></script>
${product.last ? `<script type="module" src="${product.last}"></script>\n` : ''}`.replace(/<section class="h-sec"/g, (s) => (n++ % 2 ? '<section class="h-sec h-sec--soft"' : s));
}
/** Everything here takes a little off the number at the top, and nobody has to pay (Issues__Send #82): "Free*" leads to what that means. */
const STAR = '<a href="/use/credit/">Free*</a>';
function index() {
  const item = (c) => `<li><a href="${address(c)}">${small(c)}<b>${esc(c.name)}</b><span>${esc(c.text)}</span><i>${c.free ? 'Free*' : 'With an access key'}</i></a></li>`;
  return `---\ntitle: Use cases\ndescription: What do you want to do? Send a password, ask somebody for one, send a file that one person can open, or let two AI agents share a secret. One page for each job.\n${LOOK}head: ${CSS}\n---\n${DEFS}
<section class="h-sec"><div class="h-wrap"><div class="h-sec__head"><h1>What do you want to do?</h1><p class="h-lead">Choose one, and do it in your browser. {{free:For a vault, for a larger file through our server, and for an agent that sends you need <a href="/use/pricing/#get-a-key">an access key</a>. Free, for {life}: one small file through our server, while there are free ones left. Everything else is free* too.||To send a file through our server you need <a href="/use/pricing/#get-a-key">an access key</a>. Everything else is free*.}}</p></div>
${groups.map((g) => `<div class="u-group"><h2 id="for-${g.id}">${esc(g.title)}</h2><ul class="u-cards">\n${cases.filter((c) => c.group === g.id).map(item).join('\n')}</ul>${g.id === 'file' ? '<p class="muted"><a href="/use/credit/">*Use it for free. If it is worth something to you, pay for it.</a></p>' : ''}</div>`).join('\n')}</div></section>\n`;
}

const want = { 'website/pages/use-cases/index.html': index() }, wrong = [], check = process.argv.includes('--check');
for (const c of cases) if (!/^[a-z0-9-]+$/.test(c.id)) throw new Error(`the id of a use case is an address, so only a-z, 0-9 and -: ${c.id}`);
for (const c of cases) if (c.page?.who && !['open', 'person', 'pair'].includes(c.page.who)) throw new Error(`${c.id}: "who" is open, person or pair, and not ${c.page.who}. A wrong word would leave the file open to whoever has it`);
for (const c of cases) {
  for (const id of c.entry) if (!['shipped', 'trial'].includes(status[id])) wrong.push(`website/data/use-cases.json: ${c.id} needs ${id}, and features.json says ${status[id]}`);
  if (c.page) want[`website/pages/use-cases/${c.id}/index.html`] = page(c);
}
for (const [f, s] of Object.entries(want)) {
  const p = join(root, f);
  if (!check) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, s); }
  else if (!existsSync(p) || readFileSync(p, 'utf8') !== s) wrong.push(`not what the data says: ${f} (run node tools/use-cases/pages.mjs)`);
}
for (const d of readdirSync(join(root, 'website/pages/use-cases'), { withFileTypes: true })) if (d.isDirectory() && !want[`website/pages/use-cases/${d.name}/index.html`]) wrong.push(`website/pages/use-cases/${d.name}: no such case in the data`);
for (const w of wrong) console.error(w);
console.log(`${Object.keys(want).length} pages ${check ? 'checked' : 'written'}`); process.exit(wrong.length ? 1 : 0);

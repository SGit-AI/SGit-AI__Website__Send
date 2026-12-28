// story.mjs: the story of /use-cases/brief-a-board/. Who is in the room, and every word that they read. No code here: a new scenario is a new file like this one.
// Thistlewood Retail and everybody in it are invented. The figures of the company come from the Thistlewood twin of the newsroom:
// https://newsroom.sgit.ai/articles/inside-the-thistlewood-twin.html
export const PEOPLE = {
  margaret: { name: 'Margaret', role: 'Chair of the board', colour: '#f2b84b', hair: '#e8e8ee', wants: 'I have ten minutes. Give me the decision first, and then one reason.' },
  tom: { name: 'Tom', role: 'Finance director', colour: '#5fb0ff', hair: '#5b3a24', wants: 'What does it cost, and what do we lose if we do nothing? In figures.' },
  amara: { name: 'Amara', role: 'Chairs audit and risk, a lawyer', colour: '#c792ff', hair: '#1c1416', wants: 'What are our duties, who holds each risk, and until when?' },
  rui: { name: 'Rui', role: 'Runs shops and warehouse, from Lisbon', colour: '#58d6a8', hair: '#33261d', wants: 'Prefiro ler em português. E o que muda para as lojas e o armazém?', wantsEn: 'I prefer to read in Portuguese. And what changes for the shops and the warehouse?' },
};
export const OWEN = { name: 'Owen', role: 'Company secretary, carries the papers', colour: '#9aa7b8', hair: '#8a5a2b', wants: 'I hand out the board papers. I do not need to read them.' };

// The same facts, said for four people.
export const BRIEFINGS = {
  margaret: { card: 'The decision, in one line', schema: 'boardroom.briefing/1', title: 'One decision, ten minutes', lead: 'Put £250,000 into three things. It takes about £1 million a year off what we expect to lose.',
    points: ['Today we expect to lose about £3.5 million a year to incidents. After this, about £2.5 million.', 'AI is already here: 40 of our 100 accounts are AI agents, and most can do more than anybody approved.'], ask: 'Say yes or no to the three, at this meeting.' },
  tom: { card: 'The money, in three bars', schema: 'boardroom.briefing/1', title: 'What £250,000 buys', lead: 'Each bar is the loss that we avoid in a year, beside what it costs.',
    bars: [['Hardware keys, 100 more staff', 100, 378], ['Warehouse backups, tested', 70, 338], ['A second payment provider', 80, 298]], points: ['Together: £250,000 out, and about £1 million a year less to lose.'], ask: 'Check my sums before the meeting.' },
  amara: { card: 'Duties, holders and dates', schema: 'boardroom.briefing/1', title: 'Who holds which risk', lead: 'Every risk is already accepted. The question is by whom, and until when.',
    points: ['Nine of our risks are accepted until a date. Each has a holder with a name.', 'Under NIS2, in the EU, the management body approves the security measures and can be held liable. If that covers us is a question for counsel.', 'Of our 40 AI agents, one of each kind holds only what was approved.'], ask: 'Which risks does your committee want to see every month?' },
  rui: { card: 'Em português: as lojas e o armazém', schema: 'boardroom.briefing/1', lang: 'pt-PT', title: 'As lojas e o armazém', lead: 'Se o sistema do armazém parar nos dias de maior venda, perdemos cerca de 2,3 milhões de libras.',
    points: ['Cópias de segurança que ninguém consegue apagar: 70 mil libras.', 'Um segundo serviço de pagamentos, para as caixas nunca pararem.'], ask: 'Preciso de um dia com a sua equipa para testar a reposição.',
    en: 'If the warehouse system stops on the busiest days, we lose about £2.3 million. Backups that nobody can delete: £70,000. A second payment provider, so that the tills never stop. I need one day with your team to test the restore.' },
};

// Level 4. This event is invented for the game.
export const PRIVATE = { schema: 'boardroom.briefing/1', title: 'For the two of you only', lead: 'Our refund agent paid out more than customers had paid. We have stopped it.',
  points: ['The finance team switched it on, and approved its limits.', 'We do not know yet if it is a mistake or a fraud.', 'Until we do, please talk about it with nobody but each other and me.'], ask: 'Can we speak today, the three of us?' };
export const PRIVATE_FOR = ['margaret', 'amara'];
export const PRIVATE_WHY = {
  tom: 'His own team approved the limits, so he is told after the first facts are clear, and by the chair.',
  rui: 'He does not need it to do his work, and each reader more is a risk more.',
};

// Level 5. What comes back, each encrypted for you.
export const ANSWERS = {
  margaret: { schema: 'boardroom.answer/1', title: 'Yes, on one condition', lead: 'Spend all of it, and not a pound more. Tell me in one line what we get.' },
  tom: { schema: 'boardroom.answer/1', title: 'Your sums are right', lead: 'I checked. Do not buy the longer logs with this: £140,000 to save about £4,500 a year.' },
  amara: { schema: 'boardroom.answer/1', title: 'A name for each', lead: 'I support whatever you choose, if each risk that stays open has a holder and a date.' },
  rui: { schema: 'boardroom.answer/1', lang: 'pt-PT', title: 'Contem comigo', lead: 'O armazém primeiro. A equipa está livre na segunda semana de janeiro.', en: 'The warehouse first. The team is free in the second week of January.' },
};
// cost and loss avoided in a year, in thousands of pounds: the twin's own figures.
export const BUDGET = 250;
export const OPTIONS = [
  { id: 'keys', name: 'Hardware keys for 100 more staff', cost: 100, saves: 378 },
  { id: 'logs', name: 'Keep the logs longer than 400 days', cost: 140, saves: 4.5 },
  { id: 'backup', name: 'Warehouse backups that nobody can delete, tested', cost: 70, saves: 338 },
  { id: 'aware', name: 'The awareness programme', cost: 180, saves: 26 },
  { id: 'pay', name: 'A second payment provider', cost: 80, saves: 298 },
];

export const LEVELS = [
  { name: 'Swap keys', title: 'Before you say anything: swap keys', text: 'You are the new head of security (the CISO) at Thistlewood Retail. Four people on the board need to hear from you. Their key cards are on your desk. Give each card to its owner.', hint: 'Two cards say "Tom". One of them is not from Tom.', learn: 'A name on a card proves nothing. The number that you compare on a call does.' },
  { name: 'Brief them', title: 'One truth, four people', text: 'Your strategy is the same for everybody. How each one wants to hear it is not. Press a person to hear what they want, and give each the briefing that fits.', hint: 'Every briefing is signed by you, and encrypted for that person only.', learn: 'Nobody got a different truth. Each one got it in the form, and the language, in which they can decide.' },
  { name: 'Hand it over', title: 'Let somebody else carry it', text: 'Owen hands out the board papers. First give him one of the pictures, and see what he can read. Then bring each picture to the person whose key it needs.', hint: 'The end of the key is under each picture, and under each person.', learn: 'Whoever carries the papers does not have to be able to read them. That is true for a person, a chat, a mail service and a cloud.' },
  { name: 'Only some', title: 'Not for the whole room', text: 'At 7 in the morning something happens: the refund agent, which the finance team set up, paid out too much. Choose who has to know now. Then put it on the big screen, in front of everybody.', hint: 'Who can act on it, and who could be part of it?', learn: 'A picture for one person can be on the wall for everybody. What is secret is the message, and not the picture.' },
  { name: 'Decide', title: 'The answers come back', text: 'Each of them answered, encrypted for your key. Open the four answers, and then spend the £250,000.', hint: 'Read what Tom says about the logs.', learn: 'Nobody outside the room saw the briefing, the answers or the decision. Not even whoever carried them.' },
];

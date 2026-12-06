/**
 * Guards for the customer auto-responder.
 *
 * These cover the two places a wrong answer costs money or trust:
 *  - intent matching, so "how much is delivery" never lands on the hours answer;
 *  - the FACTS block handed to the AI, which is the only thing it may quote.
 *
 * Anything that needs a live order goes through replyTo() and is verified against
 * the real bot instead; a unit test with a fake order proves nothing about SQLite.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildFacts,
  classify,
  detectLanguage,
  expandKhmer,
  itemsReply,
  matchItems,
  MEDIA_REPLY,
  pricesAreGrounded,
  replyTo,
  scriptIsClean,
  type ItemRow,
  withinOneEdit,
  withTranscript,
} from './support';

test('classify picks the order code out of noisy text', () => {
  assert.deepEqual(classify('where is my SC-ETT7MW ??'), {
    intent: 'order',
    orderCode: 'SC-ETT7MW',
  });
  // Lower case and wrapped in punctuation must still resolve.
  assert.equal(classify('status sc-ett7mw please').orderCode, 'SC-ETT7MW');
  // The current shape is BRANCH-YYMMDD-NNN; older receipts still resolve.
  assert.equal(classify('where is BKK1-261206-007').orderCode, 'BKK1-261206-007');
  assert.equal(classify('order tlk-261206-0422 ?').orderCode, 'TLK-261206-0422');
  assert.equal(classify('my order TLK-261206-0422 is late').orderCode, 'TLK-261206-0422');
});

test('classify separates the intents that are easy to confuse', () => {
  assert.equal(classify('what time do you open?').intent, 'hours');
  assert.equal(classify('how much is delivery').intent, 'delivery');
  assert.equal(classify('where is your shop').intent, 'branches');
  assert.equal(classify('can I see the menu').intent, 'menu');
  assert.equal(classify('I want to talk to a human').intent, 'human');
  assert.equal(classify('thanks!').intent, 'thanks');
  assert.equal(classify('hello').intent, 'greeting');
  assert.equal(classify('do you have parking').intent, 'unknown');
});

test('classify understands the Khmer keywords customers actually use', () => {
  assert.equal(classify('សួស្តី').intent, 'greeting');
  assert.equal(classify('ម៉ោងបើកទ្វារ').intent, 'hours');
  assert.equal(classify('សាខានៅឯណា').intent, 'branches');
});

const stores = [
  {
    id: 'bkk1',
    name: 'BKK1',
    address: '#39, St 352',
    phone: '012 345 678',
    openMinutes: 660,
    closeMinutes: 1320,
    lastOrderMinutes: 1290,
  },
];

const categories = [
  { name: 'Rolls', items: [{ name: 'Snak Roll', priceCents: 1090 }] },
  { name: 'Drinks', items: [] },
];

test('a branch chat answers for its own shop, not the whole network', async () => {
  // A question asked in BKK1's group is about BKK1. Listing every branch makes
  // the customer work out which one they are standing in.
  const reply = await replyTo('what time do you open?', {
    branch: { ...stores[0] },
    now: new Date('2026-11-09T04:00:00Z'),
  });
  assert.match(reply.text, /BKK1/);
  assert.match(reply.text, /open now/i);
  // The answer is one branch long: no second branch line under it.
  assert.equal(reply.text.split('\n').filter((line) => /—\s/.test(line)).length, 1);
});

test('buildFacts reports the branch as open inside trading hours', () => {
  // 04:00 UTC is 11:00 in Phnom Penh — the minute the store opens.
  const facts = buildFacts(stores, categories, new Date('2026-11-09T04:00:00Z'));
  assert.match(facts, /BKK1: #39, St 352, phone 012 345 678/);
  assert.match(facts, /open now until 22:00/);
  assert.match(facts, /last order 21:30/);
});

test('buildFacts reports the branch as closed outside trading hours', () => {
  // 20:00 UTC is 03:00 in Phnom Penh — the middle of the night.
  const facts = buildFacts(stores, categories, new Date('2026-11-09T20:00:00Z'));
  assert.match(facts, /closed now, opens 11:00/);
});

test('buildFacts lists every item with its exact price', () => {
  const facts = buildFacts(stores, categories, new Date('2026-11-09T04:00:00Z'));
  assert.match(facts, /DELIVERY: \$2\.00 within Phnom Penh/);
  // Item names must be verbatim so the model cannot merge two of them.
  assert.match(facts, /Rolls: Snak Roll \$10\.90/);
  // An empty category must say so rather than claiming a price of zero.
  assert.match(facts, /Drinks: \(nothing available right now\)/);
});

/**
 * The FACTS block was ~1,800 prompt tokens on every call, most of it menu items
 * the question had nothing to do with. Asking for a question-scoped block keeps
 * the branches and the fee and drops the irrelevant menu.
 */
test('a question-scoped FACTS block sends only the categories it mentions', () => {
  const full = buildFacts(stores, categories, new Date('2026-11-09T04:00:00Z'));
  const scoped = buildFacts(stores, categories, new Date('2026-11-09T04:00:00Z'), {
    question: 'how much is a snak roll',
  });

  assert.match(scoped, /Rolls: Snak Roll \$10\.90/);
  assert.doesNotMatch(scoped, /Drinks:/);
  // The non-menu facts are never trimmed — they are tiny and always useful.
  assert.match(scoped, /BKK1: #39, St 352/);
  assert.match(scoped, /DELIVERY: \$2\.00 within Phnom Penh/);
  // Every category is still named, so the model can point at the right one.
  assert.match(scoped, /ALL CATEGORIES \(item count\): Rolls \(1\), Drinks \(0\)/);
});

test('scoping shrinks a realistic menu by more than half', () => {
  // Two categories prove nothing about size, so measure on a menu shaped like
  // the real one: sixteen categories of eight dishes each.
  const realistic = Array.from({ length: 16 }, (_, category) => ({
    name: `Category${category}`,
    items: Array.from({ length: 8 }, (_, index) => ({
      name: `Dish${category}_${index} Salmon`,
      priceCents: 300 + index,
    })),
  }));
  const full = buildFacts(stores, realistic, new Date('2026-11-09T04:00:00Z'));
  const scoped = buildFacts(stores, realistic, new Date('2026-11-09T04:00:00Z'), {
    question: 'do you have salmon',
  });
  assert.ok(
    scoped.length < full.length * 0.5,
    `scoped ${scoped.length} chars vs full ${full.length}`,
  );
});

test('a question mentioning no dish sends no item list at all', () => {
  const scoped = buildFacts(stores, categories, new Date('2026-11-09T04:00:00Z'), {
    question: 'do you have parking',
  });
  assert.match(scoped, /No category matched this question/);
  assert.doesNotMatch(scoped, /Snak Roll/);
  assert.match(scoped, /ALL CATEGORIES/);
});

test('a category is capped so the prompt cannot grow with the menu', () => {
  const huge = [
    {
      name: 'Sushi Cake',
      items: Array.from({ length: 23 }, (_, index) => ({
        name: `Sushi Cake ${String(index + 1).padStart(2, '0')}`,
        priceCents: 150 + index,
      })),
    },
  ];
  const scoped = buildFacts(stores, huge, new Date('2026-11-09T04:00:00Z'), {
    question: 'sushi cake price',
  });
  // 23 items, 12 listed, the rest pointed at the app.
  assert.match(scoped, /\(\+11 more, price in the app\)/);
  const listed = scoped.split('\n').find((line) => line.startsWith('- Sushi Cake: ')) ?? '';
  assert.equal(listed.match(/\$/g)?.length, 12);
});

test('trimming makes the price guard stricter, not looser', () => {
  // A price from a category that was not sent must still be rejected: the guard
  // validates against exactly what the model was given.
  const scoped = buildFacts(stores, categories, new Date('2026-11-09T04:00:00Z'), {
    question: 'do you have parking',
  });
  assert.equal(pricesAreGrounded('The Snak Roll is $10.90.', scoped), false);
});

test('classify sends dietary questions to the written answer, not the model', () => {  // The menu has no dietary labels, so a model answering these invents facts
  // about ingredients. They must be routed away from the AI entirely.
  assert.equal(classify('do you have vegetarian options?').intent, 'dietary');
  assert.equal(classify('is anything vegan').intent, 'dietary');
  assert.equal(classify('is your chicken halal?').intent, 'dietary');
  assert.equal(classify('I have a gluten allergy').intent, 'dietary');
  assert.equal(classify('មានអាហារបួសទេ').intent, 'dietary');
});

test('pricesAreGrounded rejects the price the live bot invented', () => {
  const facts = buildFacts(stores, categories, new Date('2026-11-09T04:00:00Z'));

  // This is the exact sentence the first live answer produced: California rolls
  // do not cost $3.00-$3.50 in this menu, and that range never came from FACTS.
  assert.equal(
    pricesAreGrounded('Prices for our California Rolls range from $3.00 to $3.50.', facts),
    false,
  );
});

test('pricesAreGrounded accepts an answer that only quotes real prices', () => {
  const facts = buildFacts(stores, categories, new Date('2026-11-09T04:00:00Z'));
  assert.equal(pricesAreGrounded('The Snak Roll is $10.90 and delivery is $2.00.', facts), true);
  // No prices at all is fine — it cannot be wrong about a number.
  assert.equal(pricesAreGrounded('A staff member will reply to you shortly.', facts), true);
});

test('detectLanguage follows the customer, not the restaurant', () => {
  assert.equal(detectLanguage('what time do you open?'), 'en');
  assert.equal(detectLanguage('តើហាងបើកម៉ោងប៉ុន្មាន?'), 'km');
  // Mixed text counts as Khmer: a Cambodian typing Khmer wants a Khmer answer.
  assert.equal(detectLanguage('open ម៉ោងប៉ុន្មាន'), 'km');
});

test('a Khmer greeting is answered in Khmer, an English one in English', async () => {
  // Both paths are pure (no database, no network), so they cannot flake.
  const khmer = await replyTo('សួស្តី');
  assert.match(khmer.text, /សួស្តី/);
  assert.doesNotMatch(khmer.text, /Welcome to/);

  const english = await replyTo('hello');
  assert.match(english.text, /Welcome to/);
  assert.doesNotMatch(english.text, /សួស្តី/);
});

test('scriptIsClean rejects Khmer containing Lao or Thai characters', () => {
  // Observed live: the model wrote ណິហ្គិរី (Lao vowel/consonant inside Khmer).
  assert.equal(scriptIsClean('ណິហ្គិរី', 'km'), false);
  assert.equal(scriptIsClean('យើងមានមុខម្ហូបត្រីសាម៉ុន', 'km'), true);
  // English answers are unaffected by the check.
  assert.equal(scriptIsClean('Salmon nigiri is $2.50', 'en'), true);
});

test('the media notice is written in both languages and stays clean Khmer', () => {
  assert.match(MEDIA_REPLY, /type your question/i);
  assert.match(MEDIA_REPLY, /វាយសំណួរ/);
  assert.equal(scriptIsClean(MEDIA_REPLY, 'km'), true);
  // It must not promise to listen later or invent a feature.
  assert.doesNotMatch(MEDIA_REPLY, /\$|price|open until/i);
});

/**
 * Dish questions are the most common thing in the inbox, and the model is the
 * expensive way to answer them. matchItems() is the cheap path: it reads the row
 * and can only ever print a price the app actually charges.
 */
const menu: ItemRow[] = [
  { name: 'Maki Cheese', priceCents: 290 },
  { name: 'Maki Avocado', priceCents: 250 },
  { name: 'Maki Avocado Salmon', priceCents: 490 },
  { name: 'Assorted Tuna & Salmon', priceCents: 690 },
  { name: 'The Snak Roll', priceCents: 1090 },
  { name: 'Vegetable', priceCents: 300 },
];

test('a message naming one dish resolves to that dish and its real price', () => {
  assert.deepEqual(matchItems('how much is the maki cheese?', menu), [
    { name: 'Maki Cheese', priceCents: 290 },
  ]);
  // Case, punctuation and word order must not matter.
  assert.deepEqual(
    matchItems('MAKI CHEESE, how much??', menu).map((item) => item.name),
    ['Maki Cheese'],
  );
  // A name that is a single word still matches.
  assert.deepEqual(matchItems('price of vegetable', menu).map((item) => item.name), ['Vegetable']);
});

test('a vaguer dish never joins the one that was named outright', () => {
  // "Fresh Cheese" also contains "cheese"; asking for the Maki Cheese must not
  // return it. Observed live against the real menu on the first attempt.
  const withCheese = [...menu, { name: 'Fresh Cheese', priceCents: 690 }];
  assert.deepEqual(matchItems('how much is the maki cheese', withCheese).map((i) => i.name), [
    'Maki Cheese',
  ]);
});

/**
 * Voice notes arrive with one word slightly wrong, so a single edit has to still
 * find the dish — but two edits is a guess, and a guess about a dish is a guess
 * about a price.
 */
test('withinOneEdit measures words, not substrings', () => {
  assert.equal(withinOneEdit('maki', 'make'), true);
  assert.equal(withinOneEdit('salmon', 'samon'), true);
  assert.equal(withinOneEdit('salmon', 'salmon'), true);
  assert.equal(withinOneEdit('salmon', 'salmons'), true);
  assert.equal(withinOneEdit('chess', 'cheese'), false);
  assert.equal(withinOneEdit('maki', 'makisx'), false);
});

test('one mis-heard word still finds the dish, and only that dish', () => {
  const withCheese = [...menu, { name: 'Fresh Cheese', priceCents: 690 }];
  // "make up" for "maki" is one edit. Before the scoring rule this returned
  // both Maki Cheese and Fresh Cheese, because "maki" is a generic token and the
  // two names then differed only by a word the customer never said.
  assert.deepEqual(matchItems('how much is the make up cheese', withCheese).map((i) => i.name), [
    'Maki Cheese',
  ]);
});

test('a near miss on the distinctive word alone is enough', () => {
  // "sashimi" is generic, so "samon" is the only word that identifies the dish.
  const only = [{ name: 'Sashimi Salmon', priceCents: 400 }];
  assert.deepEqual(matchItems('how much is the samon sashimi', only).map((i) => i.name), [
    'Sashimi Salmon',
  ]);
});

test('two edits is a guess, so the dish is left to the model', () => {
  // "chess" -> "cheese" is two edits. Returning nothing is safe: the caller
  // falls through to the AI, which can still answer.
  assert.deepEqual(matchItems('how mach is the maki chess', menu), []);
});
/**
 * Khmer is written without spaces, so "តើមានត្រីសាម៉ុងទេ" is one token and can never
 * fuzzy-match the English "Salmon". Measured live: that question reached the AI
 * until these terms were translated first.
 */
test('a Khmer dish word is translated to the menu vocabulary', () => {
  assert.match(expandKhmer('តើមានត្រីសាម៉ុងទេ'), /salmon/);
  // Speech-to-text produced សាម៉ុង for សាម៉ុន, so both spellings are listed.
  assert.match(expandKhmer('តើមានត្រីសាម៉ុនទេ'), /salmon/);
  // English is left exactly as it was.
  assert.equal(expandKhmer('do you have salmon'), 'do you have salmon');
  // Khmer with nothing to translate is passed through untouched, so classify()
  // still sees the original words.
  const hours = 'តើហាងបើកម៉ោងប៉ុន្មាន';
  assert.equal(expandKhmer(hours), hours);
});

test('a Khmer salmon question finds the salmon dishes', () => {
  const salmon = [
    { name: 'Fresh Salmon', priceCents: 690 },
    { name: 'Sashimi Salmon', priceCents: 700 },
    { name: 'Maki Cheese', priceCents: 290 },
  ];
  const names = matchItems('តើមានត្រីសាម៉ុងទេ', salmon).map((item) => item.name);
  assert.deepEqual(names.sort(), ['Fresh Salmon', 'Sashimi Salmon']);
});
test('the longer dish name wins over the shorter name it contains', () => {
  // "maki avocado" is inside "maki avocado salmon"; only the longer one is meant.
  assert.deepEqual(
    matchItems('how much is maki avocado salmon', menu).map((item) => item.name),
    ['Maki Avocado Salmon'],
  );
});

test('naming two dishes lists exactly those two', () => {
  // The live menu says "The Snak Roll"; customers write "snak roll". A certain
  // match must not suppress a fuzzy one in the same message.
  const names = matchItems('price for maki cheese and snak roll', menu).map((item) => item.name);
  assert.deepEqual(names.sort(), ['Maki Cheese', 'The Snak Roll']);
});

test('a question that names no dish resolves to nothing', () => {
  // Nothing here may be guessed: the caller falls through to the model, which
  // still sees the whole menu, so "no match" is the safe answer.
  assert.deepEqual(matchItems('do you have parking', menu), []);
  assert.deepEqual(matchItems('what time do you open', menu), []);
  assert.deepEqual(matchItems('   ', menu), []);
});

test('a few real matches are useful, too many are noise', () => {
  const few = [
    { name: 'Maki Salmon', priceCents: 350 },
    { name: 'Sashimi Salmon', priceCents: 400 },
  ];
  assert.equal(matchItems('do you have salmon', few).length, 2);

  // Seven items share only the word "salmon", so a list would be a wall of text.
  // Above the limit the question is treated as generic and left to the model.
  const many = Array.from({ length: 7 }, (_, index) => ({
    name: `Salmon Roll ${index}`,
    priceCents: 300,
  }));
  assert.deepEqual(matchItems('do you have salmon', many), []);
});

test('a voice answer carries what the bot heard', () => {
  // Without this a mis-heard word is invisible: the customer sees a confident
  // answer to a question they did not ask.
  const echoed = withTranscript('Maki Cheese — $2.50', 'how much is the maki cheese');
  assert.match(echoed, /Maki Cheese — \$2\.50/);
  assert.match(echoed, /🎤 how much is the maki cheese/);
  // Nothing extra appears when there is no transcript (a typed question).
  assert.equal(withTranscript('Maki Cheese — $2.50'), 'Maki Cheese — $2.50');
  assert.equal(withTranscript('Maki Cheese — $2.50', '   '), 'Maki Cheese — $2.50');
  // The transcript is customer-controlled text going into an HTML message.
  assert.match(withTranscript('ok', 'a <b>&'), /a &lt;b&gt;&amp;/);
});

test('itemsReply prints the row price and escapes the ampersand Telegram chokes on', () => {
  const one = itemsReply([{ name: 'Maki Cheese', priceCents: 290 }], 'en');
  assert.match(one.text, /Maki Cheese — \$2\.90/);

  const amp = itemsReply([{ name: 'Assorted Tuna & Salmon', priceCents: 690 }], 'en');
  assert.match(amp.text, /Assorted Tuna &amp; Salmon — \$6\.90/);
  assert.doesNotMatch(amp.text, / & /);

  const many = itemsReply(menu.slice(0, 3), 'en');
  assert.match(many.text, /We have these:/);
  assert.equal(many.text.match(/^- /gm)?.length, 3);

  // The Khmer version must stay in Khmer script — the same guard the AI answers use.
  const khmer = itemsReply([{ name: 'Maki Cheese', priceCents: 290 }], 'km');
  assert.equal(scriptIsClean(khmer.text, 'km'), true);
  assert.match(khmer.text, /Menu/);
});

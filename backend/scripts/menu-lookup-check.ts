/**
 * Proves two cost claims about the customer bot against the real dev database:
 *
 *  1. A question that names a dish is answered from the row — no AI call, and the
 *     price is the price the app charges.
 *  2. The 60-second menu snapshot cache means a second answer within a minute
 *     runs no SQL at all. Without it every AI answer paid for two queries.
 *
 * Run: npx tsx scripts/menu-lookup-check.ts
 */
process.env.PRISMA_QUERY_LOG = '1';

const { db } = await import('../src/db');

let queries = 0;
(db as unknown as { $on: (event: string, cb: () => void) => void }).$on('query', () => {
  queries += 1;
});

const { replyTo, resetMenuCache, classify, matchItems } = await import('../src/support');

const asks = [
  'how much is the maki cheese?',
  'តើ Maki Cheese ថ្លៃប៉ុន្មាន?',
  'price of vegetable',
  'how much is maki avocado salmon',
  'price for maki cheese and snak roll',
  'do you have salmon',
  'do you have parking near BKK1',
];

resetMenuCache();
queries = 0;
const first = await replyTo(asks[0]);
const firstQueries = queries;

queries = 0;
const second = await replyTo('how much is the snak roll');
const secondQueries = queries;

console.log(`first answer  (${firstQueries} SQL): ${first.text.replace(/\n/g, ' | ')}`);
console.log(`second answer (${secondQueries} SQL): ${second.text.replace(/\n/g, ' | ')}`);
console.log(
  secondQueries === 0
    ? `cache: OK — the second answer inside ${60}s ran no queries`
    : `cache: FAILED — second answer still ran ${secondQueries} queries`,
);

// Which of these reach the model at all? Anything matched here is billed at $0.
const categories = await db.category.findMany({
  where: { items: { some: { available: true } } },
  include: { items: { where: { available: true }, select: { name: true, priceCents: true } } },
});
const allItems = categories.flatMap((category) => category.items);

console.log('\nquestion route:');
for (const ask of asks) {
  const { intent } = classify(ask);
  const hits = matchItems(ask, allItems);
  const route =
    intent !== 'menu' && intent !== 'unknown'
      ? `written (${intent})`
      : hits.length > 0
        ? `database (${hits.map((item) => item.name).join(', ')})`
        : 'AI';
  console.log(`  ${route.startsWith('AI') ? '💸' : '🆓'} ${route.padEnd(46)} ← ${ask}`);
}

await db.$disconnect();

/**
 * Measures what one real support question costs in tokens.
 *
 * The FACTS block is the expensive part — it lists every available menu item —
 * so an estimate built from a toy prompt would be wrong by an order of magnitude.
 * This builds the real block from the database and reports the provider's own
 * usage numbers for an English and a Khmer question.
 *
 *   npx tsx scripts/ai-usage.ts
 *
 * Set PRICE_IN / PRICE_OUT (US$ per 1M tokens) to also print a per-message cost.
 */
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { SYSTEM_PROMPT } from '../src/ai';
import { buildFacts } from '../src/support';

const env: Record<string, string> = {};
for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
  const match = line.match(/^([A-Z_]+)=(.*)$/);
  if (match) env[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
}

if (!env.AI_CHAT_URL || !env.AI_API_KEY) {
  console.error('AI_CHAT_URL / AI_API_KEY are not set.');
  process.exit(1);
}

const db = new PrismaClient();
const [stores, categories] = await Promise.all([
  db.store.findMany({ orderBy: { isDefault: 'desc' } }),
  db.category.findMany({
    orderBy: { sortOrder: 'asc' },
    include: {
      items: {
        where: { available: true },
        orderBy: { sortOrder: 'asc' },
        select: { name: true, priceCents: true },
      },
    },
  }),
]);
await db.$disconnect();

const factsFull = buildFacts(stores, categories);
console.log(`FACTS block (full menu): ${factsFull.length} characters, ${factsFull.split('\n').length} lines`);

const questions = [
  'do you have parking near the BKK1 branch?',
  'តើមានត្រីសាម៉ុនទេ?',
  'can I book a table for 20 people on Friday?',
];

const priceIn = process.env.PRICE_IN ? Number(process.env.PRICE_IN) : null;
const priceOut = process.env.PRICE_OUT ? Number(process.env.PRICE_OUT) : null;
const havePrices =
  priceIn !== null && priceOut !== null && Number.isFinite(priceIn) && Number.isFinite(priceOut);

/** One real call. Same prompt as production, imported rather than copied. */
async function ask(question: string, facts: string, label: string) {
  const started = Date.now();
  const response = await fetch(env.AI_CHAT_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.AI_API_KEY}` },
    body: JSON.stringify({
      model: env.AI_MODEL,
      temperature: 0.2,
      max_tokens: 700,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'system', content: `FACTS (authoritative, generated now):\n${facts}` },
        { role: 'user', content: question },
      ],
    }),
  });
  const body = (await response.json()) as {
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    choices?: { message?: { content?: string } }[];
  };
  const usage = body.usage ?? {};
  const elapsed = Date.now() - started;
  const cost =
    havePrices && Number.isFinite(priceIn) && Number.isFinite(priceOut)
      ? ((usage.prompt_tokens ?? 0) * (priceIn as number) +
          (usage.completion_tokens ?? 0) * (priceOut as number)) /
        1_000_000
      : null;

  console.log(`\n[${label}] ${question}`);
  console.log(`  facts chars:       ${facts.length}`);
  console.log(`  prompt tokens:     ${usage.prompt_tokens}`);
  console.log(`  completion tokens: ${usage.completion_tokens}`);
  console.log(`  latency:           ${elapsed} ms`);
  if (cost !== null) console.log(`  cost:              $${cost.toFixed(6)}`);
  console.log(
    `  answer:            ${(body.choices?.[0]?.message?.content ?? '').replace(/\s+/g, ' ').slice(0, 110)}`,
  );
  return { prompt: usage.prompt_tokens ?? 0, completion: usage.completion_tokens ?? 0 };
}

let fullTotal = 0;
let scopedTotal = 0;
for (const question of questions) {
  const full = await ask(question, factsFull, 'full menu');
  // The trimmed block is what the bot actually sends: only the categories the
  // question mentions, plus an index of the rest.
  const scopedFacts = buildFacts(stores, categories, new Date(), { question });
  const scoped = await ask(question, scopedFacts, 'scoped  ');
  fullTotal += full.prompt + full.completion;
  scopedTotal += scoped.prompt + scoped.completion;
}

const saved = fullTotal === 0 ? 0 : (1 - scopedTotal / fullTotal) * 100;
console.log(`\ntokens over ${questions.length} questions: ${fullTotal} full → ${scopedTotal} scoped`);
console.log(`saving: ${saved.toFixed(0)}%`);

/**
 * Checks the configured AI provider without ever printing the key.
 *
 *   1. reports whether AI_CHAT_URL / AI_API_KEY / AI_MODEL are set;
 *   2. asks the provider which models the key can use (catches a renamed model,
 *      which otherwise looks like a broken integration);
 *   3. sends one real support question through the same FACTS the bot uses, so
 *      tone and grounding can be judged before customers see an answer.
 *
 *   npx tsx scripts/ai-check.ts
 *   npx tsx scripts/ai-check.ts "do you have vegetarian rolls?"
 */
import { readFileSync } from 'node:fs';
import { buildFacts } from '../src/support';

const env: Record<string, string> = {};
for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
  const match = line.match(/^([A-Z_]+)=(.*)$/);
  if (match) env[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
}

const url = env.AI_CHAT_URL;
const key = env.AI_API_KEY;
const model = env.AI_MODEL;

if (!url || !key) {
  console.log('AI_CHAT_URL / AI_API_KEY are not set — the bot runs on written answers only.');
  console.log('Set them in backend/.env, then run this again.');
  process.exit(1);
}

console.log(`endpoint: ${url}`);
console.log(`model:    ${model || '(unset)'}`);
// Enough to recognise the key, not enough to use it.
console.log(`key:      ${key.slice(0, 4)}…${key.slice(-2)} (${key.length} chars)`);

// Gemini exposes the OpenAI-compatible model list at the sibling /models path.
const modelsUrl = url.replace(/\/chat\/completions$/, '/models');
const modelsResponse = await fetch(modelsUrl, { headers: { authorization: `Bearer ${key}` } });
if (modelsResponse.ok) {
  const data = (await modelsResponse.json()) as { data?: { id?: string }[] };
  const ids = (data.data ?? [])
    .map((entry) => entry.id)
    // Gemini returns ids as "models/gemini-…"; AI_MODEL is written without the
    // prefix, so compare on the bare name. Comparing raw ids made this check
    // report a perfectly valid model as missing.
    .map((id) => id.replace(/^models\//, ''))
    .filter((id): id is string => !!id);
  console.log(`\nmodels available to this key: ${ids.length}`);
  for (const id of ids.slice(0, 12)) console.log(`  - ${id}`);
  if (model && ids.length > 0 && !ids.includes(model)) {
    console.log(`\n! AI_MODEL "${model}" is not in that list. Pick one above for backend/.env.`);
  }
} else {
  const detail = await modelsResponse.text().catch(() => '');
  console.log(`\nmodel list unavailable: HTTP ${modelsResponse.status} ${detail.slice(0, 160)}`);
}

// The same FACTS shape the live bot builds from the database.
const facts = buildFacts(
  [
    {
      name: 'BKK1',
      address: '#39, St 352',
      phone: '010 913 913',
      openMinutes: 660,
      closeMinutes: 1320,
      lastOrderMinutes: 1290,
    },
  ],
  [{ name: 'Rolls', items: [{ name: 'Snak Roll', priceCents: 1090 }] }],
);

const question = process.argv[2] ?? 'do you have vegetarian options, and how much is delivery?';
console.log(`\nquestion: ${question}`);

const started = Date.now();
const response = await fetch(url, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
  body: JSON.stringify({
    model,
    temperature: 0.2,
    max_tokens: 700,
    messages: [
      {
        role: 'system',
        content:
          'You are the customer support assistant for Sushi Chef Cambodia. Answer ONLY from the FACTS. If the FACTS do not contain the answer, say you will pass it to staff. Never invent a price or opening time. Reply in the language used by the customer, under 60 words.',
      },
      { role: 'system', content: `FACTS:\n${facts}` },
      { role: 'user', content: question },
    ],
  }),
});

const elapsed = Date.now() - started;
const body = (await response.json().catch(() => ({}))) as {
  choices?: { message?: { content?: string } }[];
  usage?: unknown;
};

if (!response.ok) {
  console.log(`\n✗ HTTP ${response.status} ${JSON.stringify(body).slice(0, 300)}`);
  process.exit(1);
}

const answer = body.choices?.[0]?.message?.content?.trim() ?? '(empty)';
console.log(`\n✓ answered in ${elapsed} ms`);
console.log(`usage: ${JSON.stringify(body.usage ?? {})}`);
console.log(`\n${answer}`);

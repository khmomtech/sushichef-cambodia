/**
 * Bake-off: two speech-to-text providers on the same clip.
 *
 * The point is not word-error-rate. A customer's voice note only has to be good
 * enough for `classify()` and `matchItems()` to route it correctly — a transcript
 * with two spelling mistakes that still lands on "Maki Cheese — $2.50" is a good
 * transcript. So the winner is measured by what the bot would DO with it, and
 * the text is printed only to explain a bad route.
 *
 *   npx tsx scripts/stt-compare.ts <audio-file> [--lang km|en]
 *
 * Whisper runs when AI_STT_URL/AI_STT_KEY are set (through the production
 * transcribe() so the comparison measures the code that actually ships).
 * Google runs when GOOGLE_STT_KEY is set — the Cloud Speech v1 endpoint takes a
 * plain API key, no service-account dance.
 */
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';

const env: Record<string, string> = {};
try {
  for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) env[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
  }
} catch {
  console.error('No backend/.env found.');
  process.exit(1);
}
for (const [key, value] of Object.entries(env)) {
  if (process.env[key] === undefined) process.env[key] = value;
}

const { transcribe, sttEnabled, sttBackend } = await import('../src/stt');
const { classify, matchItems } = await import('../src/support');
const { db } = await import('../src/db');

const audioPath = process.argv[2]?.startsWith('--') ? undefined : process.argv[2];
const langArg = process.argv.indexOf('--lang');
const lang = langArg > 0 ? process.argv[langArg + 1] : undefined;
const texts = process.argv
  .map((arg, index) => (arg === '--text' ? process.argv[index + 1] : undefined))
  .filter((value): value is string => typeof value === 'string');

const audio = audioPath ? new Uint8Array(readFileSync(audioPath)) : null;
const mimeByExt: Record<string, string> = {
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/m4a',
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
};
const mime = audioPath ? (mimeByExt[extname(audioPath).toLowerCase()] ?? 'audio/ogg') : '';

if (audioPath) {
  console.log(`clip: ${basename(audioPath)} — ${audio!.length} bytes, ${mime}`);
  console.log(
    `backend: ${sttBackend() ?? 'none'} — google key ${process.env.GOOGLE_STT_KEY ? 'set' : 'unset'}\n`,
  );
}

/** Google Cloud Speech v1: accepts an API key, which is why it is used here. */
async function viaGoogle(input: Uint8Array): Promise<string | null> {
  const key = process.env.GOOGLE_STT_KEY;
  if (!key) return null;
  const body = {
    config: {
      languageCode: lang === 'km' ? 'km-KH' : 'en-US',
      enableAutomaticPunctuation: true,
      model: process.env.GOOGLE_STT_MODEL?.trim() || 'latest_long',
    },
    // base64 in one shot; a voice note is far below the 10 MB inline limit.
    audio: { content: Buffer.from(input).toString('base64') },
  };
  const response = await fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${key}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as {
    results?: { alternatives?: { transcript?: string }[] }[];
    error?: { message?: string };
  };
  if (!response.ok) {
    console.warn(`[google] ${response.status} ${data.error?.message ?? ''}`.slice(0, 300));
    return null;
  }
  const text = data.results?.[0]?.alternatives?.[0]?.transcript?.trim();
  return text && text.length > 0 ? text : null;
}

// The real menu, so the route preview matches what the bot would do.
const categories = await db.category.findMany({
  where: { items: { some: { available: true } } },
  include: { items: { where: { available: true }, select: { name: true, priceCents: true } } },
});
const items = categories.flatMap((category) => category.items);
await db.$disconnect();

/** What the bot would answer, which is the only thing a customer sees. */
function routeFor(text: string): string {
  const { intent } = classify(text);
  const hits = matchItems(text, items);
  if (intent !== 'menu' && intent !== 'unknown') return `written (${intent})`;
  if (hits.length > 0) return `database (${hits.map((item) => item.name).join(', ')})`;
  return 'AI';
}

async function run(name: string, work: () => Promise<string | null>) {
  const started = Date.now();
  try {
    const text = await work();
    const elapsed = Date.now() - started;
    if (!text) {
      console.log(`[${name}] — no transcript (${elapsed} ms)\n`);
      return;
    }
    console.log(`[${name}] ${elapsed} ms → ${routeFor(text)}`);
    console.log(`  "${text.replace(/\s+/g, ' ').slice(0, 160)}"\n`);
  } catch (error) {
    console.log(`[${name}] failed: ${error instanceof Error ? error.message : error}\n`);
  }
}

if (audio) {
  await run('whisper', () => transcribe(audio, `clip${extname(audioPath!)}`, mime));
  await run('google ', () => viaGoogle(audio));

  if (!sttEnabled() && !process.env.GOOGLE_STT_KEY) {
    console.log('Neither provider is configured — set AI_STT_URL/AI_STT_KEY or GOOGLE_STT_KEY.\n');
  }
}

// `--text` scores a transcript you already have (or a guess at what a provider
// will produce) without spending a call: the question is whether it routes.
for (const text of texts) {
  console.log(`[route ] → ${routeFor(text)}`);
  console.log(`  "${text.replace(/\s+/g, ' ').slice(0, 160)}"\n`);
}

if (!audio && texts.length === 0) {
  console.error('usage: npx tsx scripts/stt-compare.ts <audio-file> | --text "<transcript>"');
  process.exit(1);
}

// Verifies the Telegram staff bot without ever printing the token.
//
//   node scripts/telegram-check.mjs
//
// Reads TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_IDS from .env, calls getMe, and says
// what still needs setting up.
import { readFileSync } from 'node:fs';

function loadEnv() {
  try {
    for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
      const match = line.match(/^([A-Z_]+)=(.*)$/);
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
    }
  } catch {
    // No .env is fine; the variables may come from the shell.
  }
}

loadEnv();

const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
const chats = (process.env.TELEGRAM_CHAT_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean);

if (!token) {
  console.log('✗ TELEGRAM_BOT_TOKEN is empty.');
  console.log('  Open @BotFather in Telegram → your bot → API Token, then paste it after');
  console.log('  TELEGRAM_BOT_TOKEN= in backend/.env');
  process.exit(1);
}

if (!/^\d{8,12}:[A-Za-z0-9_-]{30,}$/.test(token)) {
  console.log('✗ TELEGRAM_BOT_TOKEN does not look like a bot token (expected 123456789:AA...).');
  process.exit(1);
}

const mask = (t) => `${t.slice(0, 6)}…${t.slice(-4)}`;
console.log(`token: ${mask(token)} (bot id ${token.split(':')[0]})`);

const response = await fetch(`https://api.telegram.org/bot${token}/getMe`);
const body = await response.json();

if (!body.ok) {
  console.log(`✗ Telegram rejected the token: ${body.description ?? response.status}`);
  process.exit(1);
}

console.log(`✓ bot reachable: @${body.result.username} (${body.result.first_name})`);
console.log(
  chats.length === 0
    ? '! TELEGRAM_CHAT_IDS is empty — the bot will not move orders from any chat.'
    : `✓ staff chats allowed: ${chats.join(', ')}`,
);

// Telegram only reveals a chat id once someone talks to the bot, so surface any
// chats it has already seen. getUpdates without an offset does not consume them.
const updates = await (await fetch(`https://api.telegram.org/bot${token}/getUpdates`)).json();
const seen = new Map();
for (const update of updates.result ?? []) {
  const chat = update.message?.chat ?? update.my_chat_member?.chat ?? update.callback_query?.message?.chat;
  if (chat) seen.set(chat.id, `${chat.type}: ${chat.title ?? chat.first_name ?? ''}${chat.username ? ` @${chat.username}` : ''}`);
}

if (seen.size === 0) {
  // While `npm run dev` is running its poller confirms updates, so an empty queue
  // does not prove nobody has messaged the bot — it only means nothing is pending.
  console.log(
    `\nNo pending updates. If the dev server is running its poller, read the chat id from the\n` +
      `server log instead: [telegram] message from chat <id>\n` +
      `Otherwise open t.me/${body.result.username} and send /whoami, or add the bot to your group.`,
  );
} else {
  console.log('\nChats with pending updates (use the id for TELEGRAM_CHAT_IDS):');
  for (const [id, label] of seen) console.log(`  ${id}  ${label}`);
}

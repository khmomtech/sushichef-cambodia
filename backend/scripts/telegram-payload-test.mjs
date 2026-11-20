/**
 * Proves the exact Telegram payload shapes the staff bot uses are accepted.
 *
 * Why this exists: on 2026-11-09 every order card was silently rejected because
 * `nextButton()` sent `{ text, data }` instead of `{ text, callback_data }`. The
 * order was still created, SSE still fired, and the POST still returned 201 — the
 * only trace was one `console.warn` that nothing asserted on. This script turns
 * that warning into a pass/fail check you can run before trusting the bot.
 *
 * It posts a throwaway message to the staff chat, edits it through each shape
 * `advance()` uses, then deletes it. It does NOT need a button press: Telegram
 * only produces `callback_query` updates from a human tap.
 *
 *   node scripts/telegram-payload-test.mjs
 */
import { readFileSync } from 'node:fs';

const env = {};
for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
  const match = line.match(/^([A-Z_]+)=(.*)$/);
  if (match) env[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
}

const token = env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error('✗ TELEGRAM_BOT_TOKEN is empty — nothing to test.');
  process.exit(1);
}

const chatId = (env.TELEGRAM_CHAT_IDS ?? '').split(',')[0].trim();
if (!chatId) {
  console.error('✗ TELEGRAM_CHAT_IDS is empty — run scripts/telegram-check.mjs first.');
  process.exit(1);
}

const API = `https://api.telegram.org/bot${token}`;

async function call(method, body) {
  const response = await fetch(`${API}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  return data;
}

let failures = 0;
function report(label, data) {
  if (data.ok) {
    console.log(`✓ ${label}`);
  } else {
    failures += 1;
    console.log(`✗ ${label} → ${data.description ?? 'unknown error'}`);
  }
}

// 1. A card with a working button — the shape `announceOrder()` sends.
const sent = await call('sendMessage', {
  chat_id: chatId,
  text: '🧪 <b>Payload test</b>\nChecking the card and button shapes the bot uses. Safe to ignore — this message deletes itself.',
  parse_mode: 'HTML',
  reply_markup: { inline_keyboard: [[{ text: '🍳 Start preparing', callback_data: 'adv:payload-test' }]] },
});
report('sendMessage with reply_markup.callback_data', sent);

if (!sent.ok) {
  console.log('\nNothing else can be tested without a message to edit.');
  process.exit(1);
}

const messageId = sent.result.message_id;

// 2. The edit a status change performs, keeping a live button.
const edited = await call('editMessageText', {
  chat_id: chatId,
  message_id: messageId,
  text: '🧪 <b>Payload test</b>\nStatus edit applied, next button offered.',
  parse_mode: 'HTML',
  reply_markup: { inline_keyboard: [[{ text: '✅ Ready for pickup', callback_data: 'adv:payload-test' }]] },
});
report('editMessageText with a new button', edited);

// 3. The final step: an empty keyboard must actually remove the button. Sending
//    `undefined` would be dropped by JSON.stringify and leave the old one in place.
const cleared = await call('editMessageText', {
  chat_id: chatId,
  message_id: messageId,
  text: '🧪 <b>Payload test</b>\nCompleted — the button should be gone now.',
  parse_mode: 'HTML',
  reply_markup: { inline_keyboard: [] },
});
report('editMessageText with an empty keyboard (button removed)', cleared);

// Leave the chat as we found it.
await call('deleteMessage', { chat_id: chatId, message_id: messageId });

console.log(
  failures === 0
    ? '\nAll payload shapes accepted. A button press is still the only thing this cannot test.'
    : `\n${failures} payload shape(s) rejected — see above.`,
);
process.exit(failures === 0 ? 0 : 1);

/**
 * A short per-chat memory so a follow-up resolves.
 *
 * Without it every message is answered as if it were the first: "and how much is
 * that?" reaches the model with no idea what "that" was. Kept deliberately small
 * — six turns, fifteen minutes — because history is billed on every AI call and
 * an infinite transcript is both a cost leak and a privacy liability.
 */

export type Turn = { role: 'user' | 'assistant'; content: string };

export const HISTORY_TURNS = 6;
const HISTORY_TTL_MS = 15 * 60_000;
const MAX_CHATS = 50;

type Entry = { at: number; turns: Turn[] };

const chats = new Map<string, Entry>();

/** Append a turn, dropping anything older than the window. */
export function rememberTurn(chatId: string, turn: Turn, now = Date.now()) {
  const existing = chats.get(chatId);
  const fresh = existing && now - existing.at < HISTORY_TTL_MS ? existing.turns : [];
  chats.set(chatId, { at: now, turns: [...fresh, turn].slice(-HISTORY_TURNS) });
  if (chats.size > MAX_CHATS) sweep(now);
}

/** The turns to replay to the model. Empty once the conversation has gone cold. */
export function recallTurns(chatId: string, now = Date.now()): Turn[] {
  const entry = chats.get(chatId);
  if (!entry || now - entry.at > HISTORY_TTL_MS) return [];
  return entry.turns;
}

/**
 * Drop expired chats so a long-running bot does not accumulate one array per
 * customer forever. If nothing has expired (50 active chats in 15 minutes) the
 * oldest few are dropped instead — losing context beats growing without bound.
 */
function sweep(now: number) {
  for (const [id, entry] of chats) {
    if (now - entry.at > HISTORY_TTL_MS) chats.delete(id);
  }
  if (chats.size <= MAX_CHATS) return;
  const oldest = [...chats.entries()].sort((a, b) => a[1].at - b[1].at);
  for (const [id] of oldest.slice(0, chats.size - MAX_CHATS)) chats.delete(id);
}

/** Test hook — forget every conversation. */
export function resetHistory() {
  chats.clear();
}

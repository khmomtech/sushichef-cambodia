/**
 * Guards for the per-chat memory.
 *
 * The interesting cases are the ones that leak: a conversation that never goes
 * cold, and a bot that keeps one array per customer forever.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HISTORY_TURNS, recallTurns, rememberTurn, resetHistory } from './chatHistory';

const USER = { role: 'user' as const, content: 'how much is the maki cheese' };
const BOT = { role: 'assistant' as const, content: 'Maki Cheese — $2.50' };

test('a follow-up can see the turns before it', () => {
  resetHistory();
  rememberTurn('1', USER);
  rememberTurn('1', BOT);
  assert.deepEqual(recallTurns('1').map((turn) => turn.role), ['user', 'assistant']);
});

test('chats do not see each other', () => {
  resetHistory();
  rememberTurn('1', USER);
  assert.deepEqual(recallTurns('2'), []);
});

test('only the last few turns are kept, oldest dropped first', () => {
  resetHistory();
  for (let index = 0; index < HISTORY_TURNS + 4; index += 1) {
    rememberTurn('1', { role: 'user', content: `turn ${index}` });
  }
  const turns = recallTurns('1');
  assert.equal(turns.length, HISTORY_TURNS);
  assert.equal(turns.at(-1)?.content, `turn ${HISTORY_TURNS + 3}`);
  // The earliest turns are gone, so the prompt cannot grow without bound.
  assert.ok(!turns.some((turn) => turn.content === 'turn 0'));
});

test('a conversation that goes cold is forgotten', () => {
  resetHistory();
  const start = 1_000_000;
  rememberTurn('1', USER, start);
  // Inside the window: still there.
  assert.equal(recallTurns('1', start + 60_000).length, 1);
  // Outside it: answering from stale context is worse than answering fresh.
  assert.deepEqual(recallTurns('1', start + 16 * 60_000), []);
});

test('a cold turn does not resurrect the old conversation', () => {
  resetHistory();
  const start = 1_000_000;
  rememberTurn('1', USER, start);
  rememberTurn('1', BOT, start + 20 * 60_000);
  // The first turn expired, so only the new one is replayed.
  assert.deepEqual(recallTurns('1', start + 20 * 60_000).map((turn) => turn.content), [
    BOT.content,
  ]);
});

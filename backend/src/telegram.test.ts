/**
 * Telegram routing tests.
 *
 * The bot used to post every branch's order into every staff chat, so each
 * kitchen read all four branches' tickets. These are the rules that decide who
 * hears about what, kept pure so they can be checked without a bot token.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chatsForBranch } from './telegram';

const OWNERS = ['-5453708789', '246575332'];

test('a branch with a group is announced to that group and the owners', () => {
  assert.deepEqual(chatsForBranch('-5404553874', OWNERS), ['-5404553874', ...OWNERS]);
});

test('a branch without a group falls back to the owners', () => {
  // Nothing may go unannounced because a group has not been created yet.
  assert.deepEqual(chatsForBranch(null, OWNERS), OWNERS);
  assert.deepEqual(chatsForBranch(undefined, OWNERS), OWNERS);
  assert.deepEqual(chatsForBranch('   ', OWNERS), OWNERS);
});

test('the branch group is not announced to twice when it is also an owner chat', () => {
  // The owner's own group can be both; two identical cards in one chat is noise.
  assert.deepEqual(chatsForBranch('-5453708789', OWNERS), OWNERS);
});

test('a branch is announced even when no owners are configured', () => {
  assert.deepEqual(chatsForBranch('-5404553874', []), ['-5404553874']);
  assert.deepEqual(chatsForBranch(null, []), []);
});

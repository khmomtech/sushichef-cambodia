/**
 * The admin login handle must not depend on how the number is typed.
 *
 * A branch manager who writes his own number as +855 10 913 913 and one who
 * writes 010 913 913 are the same person; before this they were two different
 * rows as far as sign-in was concerned, which read as "wrong password".
 *
 * Runs against the real normaliser, no database needed:
 *   cd backend && npx tsx --test src/adminPhone.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalisePhone } from './adminAuth';

test('every way of writing a Cambodian mobile lands on the same handle', () => {
  const forms = [
    '010 913 913',
    '010913913',
    '+855 10 913 913',
    '+85510913913',
    '855 10 913 913',
    '010-913-913',
    '(010) 913 913',
  ];
  for (const form of forms) {
    assert.equal(normalisePhone(form), '010913913', form);
  }
});

test('a name or junk around the number does not create a second account', () => {
  assert.equal(normalisePhone('Tel: 093 680 690'), '093680690');
});

test('an already-normalised number is left alone', () => {
  assert.equal(normalisePhone('016264343'), '016264343');
});

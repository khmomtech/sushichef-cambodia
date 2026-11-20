import assert from 'node:assert/strict';
import test from 'node:test';
import { formatMinutes, minutesSinceMidnight, storeStatus } from './hours';

const BKK1 = { openMinutes: 660, closeMinutes: 1320, lastOrderMinutes: 1290 }; // 11:00–22:00, last 21:30

/** Builds a Date whose Cambodia wall-clock time is the given HH:MM (UTC+7, no DST). */
function phnomPenh(hours: number, minutes: number) {
  return new Date(Date.UTC(2026, 10, 9, hours - 7, minutes, 0));
}

test('midnight reads as 00:00, not 24:00', () => {
  assert.equal(minutesSinceMidnight(phnomPenh(0, 0)), 0);
  assert.equal(minutesSinceMidnight(phnomPenh(23, 59)), 1439);
  assert.equal(minutesSinceMidnight(phnomPenh(11, 0)), 660);
});

test('reads the wall clock in Phnom Penh, not UTC', () => {
  // 05:00Z is 12:00 in Cambodia — a UTC reading would call this before opening.
  assert.equal(minutesSinceMidnight(new Date('2026-11-09T05:00:00Z')), 720);
  // 19:00Z is 02:00 the next day in Cambodia.
  assert.equal(minutesSinceMidnight(new Date('2026-11-09T19:00:00Z')), 120);
});

test('orders are accepted between opening and the last-order cut-off', () => {
  assert.equal(storeStatus(BKK1, phnomPenh(11, 0)).acceptingOrders, true);
  assert.equal(storeStatus(BKK1, phnomPenh(18, 30)).acceptingOrders, true);
  assert.equal(storeStatus(BKK1, phnomPenh(21, 29)).acceptingOrders, true);
});

test('a minute before opening is closed', () => {
  const status = storeStatus(BKK1, phnomPenh(10, 59));
  assert.equal(status.acceptingOrders, false);
  assert.equal(status.open, false);
  assert.equal(status.reason, 'closed');
  assert.equal(status.opensAt, '11:00');
});

test('past the last-order cut-off the branch is open but no longer selling', () => {
  const status = storeStatus(BKK1, phnomPenh(21, 30));
  assert.equal(status.open, true);
  assert.equal(status.acceptingOrders, false);
  assert.equal(status.reason, 'last_order_passed');
});

test('at closing time the branch is closed', () => {
  const status = storeStatus(BKK1, phnomPenh(22, 0));
  assert.equal(status.acceptingOrders, false);
  assert.equal(status.reason, 'closed');
  assert.equal(status.closesAt, '22:00');
});

test('the 02:28 order that was accepted in the review reads as closed', () => {
  const status = storeStatus(BKK1, phnomPenh(2, 28));
  assert.equal(status.acceptingOrders, false);
  assert.equal(status.reason, 'closed');
});

test('overnight branches stay open into the small hours', () => {
  const late = { openMinutes: 1080, closeMinutes: 120, lastOrderMinutes: 120 }; // 18:00–02:00
  assert.equal(storeStatus(late, phnomPenh(23, 0)).acceptingOrders, true);
  assert.equal(storeStatus(late, phnomPenh(1, 0)).acceptingOrders, true);
  assert.equal(storeStatus(late, phnomPenh(2, 0)).acceptingOrders, false);
  assert.equal(storeStatus(late, phnomPenh(12, 0)).acceptingOrders, false);
});

test('formatMinutes wraps instead of throwing', () => {
  assert.equal(formatMinutes(660), '11:00');
  assert.equal(formatMinutes(1290), '21:30');
  assert.equal(formatMinutes(1440), '00:00');
  assert.equal(formatMinutes(-30), '23:30');
});

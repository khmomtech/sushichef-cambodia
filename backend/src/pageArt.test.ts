import assert from 'node:assert/strict';
import test from 'node:test';
import { ART_INTENSITIES, ART_MOTIFS, ART_PAGES, ART_PLACEMENTS, artWindowLabel, endOfDay, isArtLive, liveArtWhere, normaliseWindow, pageKeyFor, parsePlacements, serialisePlacements } from './pageArt';

const at = (iso: string) => new Date(iso);
const open = { enabled: true, page: 'all', startsAt: null, endsAt: null };

test('a route maps to the page a decoration can be scoped to', () => {
  assert.equal(pageKeyFor('/'), 'home');
  assert.equal(pageKeyFor('/menu'), 'menu');
  assert.equal(pageKeyFor('/menu?category=rolls'), 'menu');
  assert.equal(pageKeyFor('/cart'), 'cart');
  assert.equal(pageKeyFor('/checkout'), 'checkout');
  assert.equal(pageKeyFor('/about'), 'about');
  assert.equal(pageKeyFor('/contact'), 'contact');
  // /account is the same screen as /orders.
  assert.equal(pageKeyFor('/orders'), 'orders');
  assert.equal(pageKeyFor('/account'), 'orders');
  // An unknown route renders the homepage, so its art should too.
  assert.equal(pageKeyFor('/nope'), 'home');
});

test('an always-on decoration shows on every page', () => {
  assert.equal(isArtLive(open, 'home'), true);
  assert.equal(isArtLive(open, 'checkout'), true);
});

test('a scoped decoration only shows on its own page', () => {
  const menuOnly = { ...open, page: 'menu' };
  assert.equal(isArtLive(menuOnly, 'menu'), true);
  assert.equal(isArtLive(menuOnly, 'home'), false);
});

test('a disabled decoration never shows', () => {
  assert.equal(isArtLive({ ...open, enabled: false }, 'home'), false);
});

test('the date window is inclusive at both ends', () => {
  const art = { ...open, startsAt: at('2026-04-14T00:00:00Z'), endsAt: at('2026-04-16T23:59:59Z') };
  assert.equal(isArtLive(art, 'home', at('2026-04-13T23:59:59Z')), false, 'day before');
  assert.equal(isArtLive(art, 'home', at('2026-04-14T00:00:00Z')), true, 'opens exactly on start');
  assert.equal(isArtLive(art, 'home', at('2026-04-16T23:59:59Z')), true, 'closes exactly on end');
  assert.equal(isArtLive(art, 'home', at('2026-04-17T00:00:00Z')), false, 'day after');
});

test('an end date with no time covers the whole day', () => {
  // The panel sends a plain date; 00:00 would hide the art for its final day.
  const end = endOfDay(at('2026-04-14T00:00:00'));
  assert.equal(end.getHours(), 23);
  assert.equal(end.getMinutes(), 59);
  const art = { ...open, startsAt: null, endsAt: end };
  assert.equal(isArtLive(art, 'home', at('2026-04-14T18:00:00')), true);
});

test('a window that ends before it starts is rejected', () => {
  const result = normaliseWindow({ startsAt: at('2026-04-16T00:00:00'), endsAt: at('2026-04-14T00:00:00') });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error, 'window_ends_before_start');
});

test('normaliseWindow keeps a same-day window valid', () => {
  const result = normaliseWindow({ startsAt: at('2026-04-14T09:00:00'), endsAt: at('2026-04-14T10:00:00') });
  assert.equal(result.ok, true);
  if (result.ok) {
    // Same-day windows are not rejected: the end is pushed to the end of the day.
    assert.equal(result.value.endsAt?.getHours(), 23);
  }
});

test('the query filter mirrors the in-memory check', () => {
  const now = at('2026-11-09T12:00:00Z');
  const where = liveArtWhere('menu', now);
  assert.equal(where.enabled, true);
  assert.deepEqual(where.page, { in: ['menu', 'all'] });
  assert.equal(where.AND.length, 2);
});

test('the panel label says what a window means', () => {
  assert.equal(artWindowLabel({ startsAt: null, endsAt: null }), 'Always on');
  assert.match(artWindowLabel({ startsAt: at('2026-04-14T00:00:00'), endsAt: null }), /^From 1[45] Apr 2026$/);
  assert.match(artWindowLabel({ startsAt: null, endsAt: at('2025-01-01T00:00:00') }, at('2026-11-09T00:00:00Z')), /^Ended/);
});

test('the curated lists are the only values the panel offers', () => {
  assert.deepEqual([...ART_MOTIFS], ['sakura', 'lanterns', 'fireworks', 'confetti', 'gift', 'sparkle', 'boat', 'angkor', 'monument']);
  assert.equal((ART_PAGES as readonly string[]).includes('admin'), false, 'the panel itself is never decorated');
  assert.equal((ART_PLACEMENTS as readonly string[]).includes('center'), false, 'art never covers the middle of the page');
  // Header and footer are placements too, not separate features.
  assert.equal(ART_PLACEMENTS.includes('logo'), true);
  assert.equal(ART_PLACEMENTS.includes('footer'), true);
  assert.deepEqual([...ART_INTENSITIES], ['subtle', 'medium', 'bold']);
});

test('one event can be drawn in several places', () => {
  // "corners,logo,footer" is the Water Festival row: same boat in each host.
  assert.deepEqual(parsePlacements('corners,logo,footer'), ['corners', 'logo', 'footer']);
  assert.deepEqual(parsePlacements(' corners , footer '), ['corners', 'footer']);
  // Unknown keys from an older build are dropped rather than rendered nowhere.
  assert.deepEqual(parsePlacements('corners,sideways'), ['corners']);
  assert.deepEqual(parsePlacements(''), []);
});

test('a placement selection round-trips without duplicates', () => {
  assert.equal(serialisePlacements(['footer', 'corners', 'footer']), 'footer,corners');
  assert.equal(serialisePlacements(['logo']), 'logo');
  assert.deepEqual(parsePlacements(serialisePlacements(['top', 'edges'])), ['top', 'edges']);
});

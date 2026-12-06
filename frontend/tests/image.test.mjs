import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitWithin,cropRect} from '../.test-build/image.js';

// A 4032×3024 phone photo is the case this exists for: it must land inside the
// 2000px box without distorting the aspect ratio.
test('a phone photo is scaled to the long edge, keeping its aspect ratio', () => {
  const size = fitWithin(4032, 3024, 2000);
  assert.equal(size.width, 2000);
  assert.equal(size.height, 1500);
  assert.equal(size.width / size.height, 4032 / 3024);
});

test('a portrait photo is scaled on its long edge too', () => {
  assert.deepEqual(fitWithin(1080, 4000, 2000), {width: 540, height: 2000});
});

test('a photo already inside the box is left alone', () => {
  assert.deepEqual(fitWithin(1440, 900, 2000), {width: 1440, height: 900});
});

test('images are never scaled up', () => {
  assert.deepEqual(fitWithin(120, 80, 2000), {width: 120, height: 80});
});

test('a sliver never rounds down to a zero-height image', () => {
  const size = fitWithin(20000, 1, 2000);
  assert.equal(size.width, 2000);
  assert.equal(size.height, 1);
});

test('a square photo lands exactly on the box', () => {
  assert.deepEqual(fitWithin(3000, 3000, 2000), {width: 2000, height: 2000});
});

// ---------- cropRect ----------
// The hero frame is 16:9; a landscape photo keeps its full width and loses
// bands top and bottom, centred by default.

test('a 16:9 hero takes the full width of a landscape photo and centres it', () => {
  const rect = cropRect(4000, 3000, 16 / 9);
  assert.equal(rect.width, 4000);
  assert.equal(rect.height, 2250);
  assert.equal(rect.x, 0);
  assert.equal(rect.y, 375); // (3000 - 2250) / 2
});

test('a portrait photo is cropped to a band rather than stretched', () => {
  const rect = cropRect(1080, 4000, 16 / 9);
  assert.equal(rect.width, 1080);
  assert.equal(Math.round(rect.height), 608);
  assert.ok(rect.y > 0 && rect.y + rect.height < 4000);
});

test('a photo already at the frame ratio is not cropped at all', () => {
  const rect = cropRect(1920, 1080, 16 / 9);
  assert.deepEqual(rect, {x: 0, y: 0, width: 1920, height: 1080});
});

test('zooming in halves the window around the same centre', () => {
  const wide = cropRect(1920, 1080, 16 / 9, 1);
  const tight = cropRect(1920, 1080, 16 / 9, 2);
  assert.equal(tight.width, wide.width / 2);
  assert.equal(tight.x, wide.x + wide.width / 4);
  assert.equal(tight.y, wide.y + wide.height / 4);
});

test('panning never exposes the edge of the picture', () => {
  const far = cropRect(4000, 3000, 16 / 9, 2, 1, 0);
  assert.ok(far.x >= 0 && far.y >= 0);
  assert.ok(far.x + far.width <= 4000);
  assert.ok(far.y + far.height <= 3000);
  assert.equal(far.x, 4000 - far.width);
  assert.equal(far.y, 0);
});

test('the crop always keeps the frame ratio', () => {
  for (const aspect of [16 / 9, 4 / 3, 2, 0.75]) {
    for (const zoom of [1, 1.5, 3]) {
      const rect = cropRect(3000, 2000, aspect, zoom, 0.3, 0.8);
      assert.ok(Math.abs(rect.width / rect.height - aspect) < 1e-9, `aspect drifted at ${aspect}/${zoom}`);
    }
  }
});

test('zoom below 1 cannot enlarge past the picture', () => {
  const rect = cropRect(1600, 900, 16 / 9, 0.2);
  assert.deepEqual(rect, {x: 0, y: 0, width: 1600, height: 900});
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitWithin} from '../.test-build/image.js';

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

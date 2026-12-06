import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitWithin} from '../.test-build/image.js';
import {localizedName,localizedDescription,localized,STRINGS} from '../.test-build/strings.js';

const dish={name:'Salmon Nigiri',description:'Salmon over rice',nameKm:'សាល់ម៉ុននីហ្គីរី',descriptionKm:'ត្រីសាល់ម៉ុនលើបាយ'};

test('english is served to an english reader even when Khmer exists', () => {
  assert.equal(localizedName(dish, 'en'), 'Salmon Nigiri');
  assert.equal(localizedDescription(dish, 'en'), 'Salmon over rice');
});

test('Khmer is served to a Khmer reader', () => {
  assert.equal(localizedName(dish, 'km'), 'សាល់ម៉ុននីហ្គីរី');
  assert.equal(localizedDescription(dish, 'km'), 'ត្រីសាល់ម៉ុនលើបាយ');
});

test('a dish with no Khmer copy falls back to English', () => {
  assert.equal(localizedName({name: 'Maki Tuna', nameKm: null}, 'km'), 'Maki Tuna');
  assert.equal(localizedDescription({name: 'Maki Tuna', description: 'Tuna roll'}, 'km'), 'Tuna roll');
});

// The kitchen will leave blanks while translating; a whitespace-only value must
// never blank out the row on the Khmer site.
test('a blank Khmer value counts as untranslated', () => {
  assert.equal(localizedName({name: 'Eda mame', nameKm: '   '}, 'km'), 'Eda mame');
  assert.equal(localizedName({name: 'Edamame', nameKm: ''}, 'km'), 'Edamame');
  assert.equal(localizedDescription({name: 'Edamame', description: 'One bowl', descriptionKm: '  '}, 'km'), 'One bowl');
});

test('the name and the description fall back independently', () => {
  const half={name: 'Bento', nameKm: 'បេនតូ', description: 'One set', descriptionKm: null};
  assert.equal(localizedName(half, 'km'), 'បេនតូ');
  assert.equal(localizedDescription(half, 'km'), 'One set');
});

test('a dish with nothing at all still renders its name', () => {
  assert.equal(localizedName({name: 'Gyoza'}, 'km'), 'Gyoza');
  assert.equal(localizedDescription({name: 'Gyoza'}, 'km'), '');
});

// Hero copy and branch tiles use the generic helper, not the dish-shaped one.
test('any field can localise, and falls back on its own', () => {
  assert.equal(localized('km', 'Order now', 'កុម្ម៉ង់ឥឡូវ'), 'កុម្ម៉ង់ឥឡូវ');
  assert.equal(localized('km', 'Order now', null), 'Order now');
  assert.equal(localized('km', 'Order now', '  '), 'Order now');
  assert.equal(localized('en', 'Order now', 'កុម្ម៉ង់ឥឡូវ'), 'Order now');
});

// The dictionaries are two hand-maintained objects; this is what stops a key
// from existing in one language only and rendering as `undefined` on screen.
test('both languages define the same keys', () => {
  assert.deepEqual(Object.keys(STRINGS.km).sort(), Object.keys(STRINGS.en).sort());
});

// A translation that drops `{count}` renders a sentence with no number in it.
test('placeholders survive translation', () => {
  const placeholders = (value) => (value.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(STRINGS.en)) {
    assert.deepEqual(placeholders(STRINGS.km[key]), placeholders(STRINGS.en[key]), key);
  }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STRINGS,LANGS,localizedName,localizedDescription} from '../.test-build/strings.js';

/**
 * The failure these guard against is the quiet one: a key added to English and
 * forgotten in Khmer renders the *English* string (the provider falls back on
 * purpose), so nothing looks broken and nobody notices the site is half
 * translated. A key-parity assertion turns that into a red test instead.
 */

test('every language defines exactly the same keys',()=>{
  const english=Object.keys(STRINGS.en).sort();
  for(const lang of LANGS){
    assert.deepEqual(Object.keys(STRINGS[lang]).sort(),english,`${lang} keys drifted from en`);
  }
});

test('no value is empty or left as a placeholder',()=>{
  for(const lang of LANGS){
    for(const [key,value] of Object.entries(STRINGS[lang])){
      assert.equal(typeof value,'string',`${lang}.${key} is not a string`);
      assert.ok(value.trim().length>0,`${lang}.${key} is empty`);
      assert.ok(!/TODO|FIXME|Lorem ipsum/i.test(value),`${lang}.${key} looks unfinished: ${value}`);
    }
  }
});

test('Khmer copy is actually in Khmer script',()=>{
  // Transliterating into Latin, or pasting the English through, both leave a
  // value with no Khmer codepoint. One is a stub, the other is a lie.
  const khmer=/[\u1780-\u17FF]/;
  for(const [key,value] of Object.entries(STRINGS.km)){
    assert.ok(khmer.test(value),`km.${key} has no Khmer characters: ${value}`);
  }
});

test('brand names and the language labels are not translated',()=>{
  // Proper nouns stay as they are: "Sushi Chef", order codes and the outlets'
  // own names are Latin everywhere, and the menu lookup depends on that.
  for(const lang of LANGS){
    assert.ok(!/ស៊ូស៊ី ឈែហ្វ/.test(STRINGS[lang].footerTagline),`${lang} transliterated the brand`);
  }
});

/**
 * Menu content: the kitchen may translate a dish or never touch it, so the
 * fallback is the feature. A blank Khmer column must read as "not translated",
 * never as "this dish has no name".
 */
test('a dish shows its Khmer name when the kitchen typed one',()=>{
  const dish={name:'The Snak Roll',description:'Rice bowl, salmon',nameKm:'ស្នេករ៉ូល',descriptionKm:'បាយ សាល់ម៉ុន'};
  assert.equal(localizedName(dish,'km'),'ស្នេករ៉ូល');
  assert.equal(localizedDescription(dish,'km'),'បាយ សាល់ម៉ុន');
  assert.equal(localizedName(dish,'en'),'The Snak Roll');
  assert.equal(localizedDescription(dish,'en'),'Rice bowl, salmon');
});

test('an untranslated or blank dish falls back to English rather than blanking',()=>{
  assert.equal(localizedName({name:'Two Style'},'km'),'Two Style');
  assert.equal(localizedName({name:'Two Style',nameKm:'   '},'km'),'Two Style');
  assert.equal(localizedName({name:'Two Style',nameKm:null},'km'),'Two Style');
  assert.equal(localizedDescription({name:'x',description:'Roll',descriptionKm:''},'km'),'Roll');
  assert.equal(localizedDescription({name:'x',description:'Roll',descriptionKm:'  '},'km'),'Roll');
});

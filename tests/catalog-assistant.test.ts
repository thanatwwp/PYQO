import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {catalogReply} from '../lib/catalog-assistant.ts';

test('the tokenless Sepolia assistant returns a relevant catalog cart',()=>{
  const charger=catalogReply('Compare chargers','sepolia');
  assert.match(charger.answer,/USB-C charging cable.*1 test USDC/);
  assert.deepEqual(charger.items,[{id:'cable-b',quantity:1}]);
  const twoStores=catalogReply('Find a two-store cart','sepolia');
  assert.match(twoStores.answer,/North Store.*Peak Store.*3 test USDC/);
  assert.deepEqual(twoStores.items,[{id:'buds-a',quantity:1},{id:'cable-b',quantity:1}]);
});

test('unsupported products and unaffordable carts do not produce unrelated proposals',()=>{
  const keyboard=catalogReply('I want a keyboard that cost 55 dollars','sepolia');
  assert.match(keyboard.answer,/couldn't find a match/);
  assert.deepEqual(keyboard.items,[]);
  assert.deepEqual(catalogReply('Compare chargers under 0.50 USDC','sepolia').items,[]);
  assert.deepEqual(catalogReply('Find a two-store cart under 1.99 USDC','sepolia').items,[]);
});

test('the 142.02 USDC demo cart also works without a token',()=>{
  const demo=catalogReply('Find a USB-C charger and hand balm under 150 USDC','demo');
  assert.match(demo.answer,/142\.02 USDC including the demo fee/);
  assert.deepEqual(demo.items,[{id:'balm',quantity:1},{id:'adapter',quantity:1}]);
  assert.deepEqual(catalogReply('Find a USB-C charger and hand balm under 142 USDC','demo').items,[]);
});

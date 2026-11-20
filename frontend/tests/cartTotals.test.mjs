import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cartTotals} from '../.test-build/cartTotals.js';
test('preserves the existing sample order amounts',()=>{assert.deepEqual(cartTotals([{price:5.5,quantity:2},{price:6.5,quantity:1},{price:8,quantity:1}]),{subtotal:25.5,deliveryFee:2,tax:2.04,total:29.54})});
test('quantity changes recalculate subtotal and eight percent tax',()=>{const result=cartTotals([{price:5.5,quantity:3}]);assert.equal(result.subtotal,16.5);assert.equal(result.tax,1.32);assert.equal(result.total,19.82)});
test('removing all items preserves the original calculation contract',()=>{assert.deepEqual(cartTotals([]),{subtotal:0,deliveryFee:2,tax:0,total:2})});
// Pickup is collected at the branch, so it carries no fee — the server agrees
// (backend/src/money.ts). The estimate used to be $2 high on pickup.
test('pickup carries no delivery fee',()=>{assert.deepEqual(cartTotals([{price:5.5,quantity:3}],'PICKUP'),{subtotal:16.5,deliveryFee:0,tax:1.32,total:17.82})});
test('an empty pickup cart totals zero',()=>{assert.deepEqual(cartTotals([],'PICKUP'),{subtotal:0,deliveryFee:0,tax:0,total:0})});

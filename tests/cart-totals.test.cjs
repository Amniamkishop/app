/* eslint-disable @typescript-eslint/no-require-imports -- Node test loader. */
require('./register-ts.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { cartTotals, moneyUnits, formatCartMoney } = require('../lib/cart-totals.ts');
const item = (quantity, prices, extra = {}) => ({ id: 'test', name: 'Test', images: [], stock_quantity: 20, quantity, product_prices: prices, ...extra });
const price = (currency_code, value, sale_price = null) => ({ currency_code, price: value, sale_price });

test('totals use discounted prices and exact decimals, not floating point sums', () => {
  const result = cartTotals([item(3, [price('MDL', '0.20', '0.10')]), item(1, [price('MDL', '0.20')])]);
  assert.deepEqual(result.totals, [['MDL', moneyUnits('0.50')]]);
  assert.equal(result.count, 4);
  assert.equal(formatCartMoney(result.totals[0][1]), '0,5');
});
test('each item contributes only its selected currency; default prefers MDL', () => {
  const prices = [price('USD', '2'), price('MDL', '35')];
  assert.deepEqual(cartTotals([item(2, prices), item(3, prices, { currency_code: 'USD' })]).totals, [['MDL', moneyUnits('70')], ['USD', moneyUnits('6')]]);
});
test('legacy quantities, stock limits, missing prices and empty basket', () => {
  const result = cartTotals([item(undefined, [price('EUR', '1')]), item(99, [price('EUR', '1')], { stock_quantity: 2 }), item(1, [])]);
  assert.equal(result.count, 4);
  assert.equal(result.unpriced, 1);
  assert.deepEqual(result.totals, [['EUR', moneyUnits('3')]]);
  assert.deepEqual(cartTotals([]), { totals: [], count: 0, unpriced: 0 });
});
test('crypto precision and invalid money values', () => {
  assert.equal(formatCartMoney(moneyUnits('0.00000001') * BigInt(3)), '0,00000003');
  assert.equal(moneyUnits(0.00000001), BigInt(1));
  for (const value of ['oops', '-1', 'NaN', '0.000000001']) assert.equal(moneyUnits(value), null);
});

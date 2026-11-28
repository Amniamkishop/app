/* eslint-disable @typescript-eslint/no-require-imports -- Node test loader. */
require('./register-ts.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const db = require('../lib/supabase/server.ts');
const { getCatalogPage, parseCatalogCursor } = require('../lib/catalog-server.ts');
const { GET } = require('../app/api/products/route.ts');
const { getCatalogProduct } = require('../lib/catalog-server.ts');

test('product details validates id, requires visible stock and returns all photos and full text', async () => {
  db.createSupabaseAdminClient = () => { throw new Error('Must not query invalid ids'); };
  assert.equal(await getCatalogProduct('invalid'), null);
  const id = randomUUID();
  const product = { id, name: 'Product', description: 'Full description '.repeat(100), images: ['https://example.com/1.webp', 'https://example.com/2.webp'], stock_quantity: 3, product_prices: [] };
  let result = product;
  let failure = null;
  db.createSupabaseAdminClient = () => ({ from(table) {
    assert.equal(table, 'products');
    const filters = {};
    return {
      select() { return this; },
      eq(key, value) { filters[key] = value; return this; },
      gt(key, value) { assert.equal(key, 'stock_quantity'); assert.equal(value, 0); return this; },
      async maybeSingle() { assert.deepEqual(filters, { id, is_visible: true }); return { data: result, error: failure }; },
    };
  } });
  assert.deepEqual(await getCatalogProduct(id), product);
  result = null;
  assert.equal(await getCatalogProduct(id), null);
  failure = { message: 'Database error' };
  await assert.rejects(getCatalogProduct(id));
});

test('catalog validates cursors before database access', async () => {
  db.createSupabaseAdminClient = () => { throw new Error('Database must not be called'); };
  for (const cursor of ['', 'bad', 'x'.repeat(513), Buffer.from(JSON.stringify({ id: randomUUID(), sort_order: '0),is_visible.eq.false', created_at: new Date().toISOString() })).toString('base64url')]) {
    assert.throws(() => parseCatalogCursor(cursor));
    assert.equal((await GET(new Request(`http://localhost/api/products?cursor=${cursor}`))).status, 400);
  }
});

test('catalog limits results, filters visibility, preserves precise cursor and ends pagination', async () => {
  let rows = Array.from({ length: 11 }, (_, i) => ({ id: randomUUID(), name: `Product ${i}`, images: ['https://example.com/cover.webp', 'https://example.com/extra.webp'], stock_quantity: 1, sort_order: 0, created_at: '2026-11-29T12:00:00.123456+00:00', product_prices: [] }));
  let filter;
  db.createSupabaseAdminClient = () => ({ from(table) {
    assert.equal(table, 'products');
    return {
      select(columns) { assert.ok(columns.includes('description')); return this; },
      eq(key, value) { assert.equal(key, 'is_visible'); assert.equal(value, true); return this; },
      gt(key, value) { assert.equal(key, 'stock_quantity'); assert.equal(value, 0); return this; },
      order() { return this; }, limit(n) { assert.equal(n, 11); return this; },
      or(value) { filter = value; return this; },
      then(resolve) { return Promise.resolve({ data: rows, error: null }).then(resolve); },
    };
  } });
  const first = await getCatalogPage(null);
  assert.equal(first.products.length, 10);
  assert.equal(first.products[0].images.length, 1);
  assert.equal(first.products[0].sort_order, undefined);
  assert.equal(parseCatalogCursor(first.nextCursor).id, rows[9].id);
  assert.equal(parseCatalogCursor(first.nextCursor).created_at, rows[9].created_at);
  rows = [rows[10]];
  const last = await getCatalogPage(first.nextCursor);
  assert.equal(last.products.length, 1);
  assert.equal(last.nextCursor, null);
  assert.ok(filter.includes('created_at.eq.2026-11-29T12:00:00.123456+00:00'));
  rows = [];
  assert.deepEqual(await getCatalogPage(null), { products: [], nextCursor: null });
});

test('catalog API hides internal errors', async () => {
  db.createSupabaseAdminClient = () => { throw new Error('private detail'); };
  const response = await GET(new Request('http://localhost/api/products'));
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes('private detail'));
});

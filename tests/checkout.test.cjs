/* eslint-disable @typescript-eslint/no-require-imports -- Node test loader. */
require('./register-ts.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { NextRequest } = require('next/server');
const { parseCheckout, priceCheckout, splitOrderMessage } = require('../lib/checkout.ts');
const db = require('../lib/supabase/server.ts');
const users = require('../lib/auth/users.ts');
const { submitCheckout, sendOrderToAdmin } = require('../lib/checkout-server.ts');
const { POST } = require('../app/api/orders/route.ts');
const product = { id: randomUUID(), name: 'Phone <test>', images: [], stock_quantity: 3, product_prices: [{ currency_code: 'MDL', price: '20', sale_price: '10' }] };
const input = () => ({ request_id: randomUUID(), name: 'Test Buyer', phone: '+37360123456', address: 'Test city, Main street 1', items: [{ id: product.id, quantity: 2, currency_code: 'MDL', unit_price: '10' }] });

test('checkout validates identity fields and cart, checks server prices and stock', () => {
  const valid = input();
  assert.equal(priceCheckout(parseCheckout(valid), [product]).totals[0].amount, '20');
  for (const patch of [{ phone: '123' }, { address: '' }, { name: 'x\nFake order' }, { items: [] }, { items: [valid.items[0], valid.items[0]] }, { items: [{ ...valid.items[0], quantity: -1 }] }, { user_id: randomUUID() }]) assert.throws(() => parseCheckout({ ...valid, ...patch }));
  assert.throws(() => priceCheckout(valid, []));
  assert.throws(() => priceCheckout(valid, [{ ...product, stock_quantity: 1 }]));
  assert.throws(() => priceCheckout({ ...valid, items: [{ ...valid.items[0], unit_price: '0.01' }] }, [product]));
  const chunks = splitOrderMessage(Array.from({ length: 50 }, () => 'A'.repeat(200)).join('\n'));
  assert.ok(chunks.length > 1 && chunks.every((chunk) => chunk.length <= 3500));
});

test('Telegram delivery distinguishes rejected, partial and uncertain responses', async () => {
  const original = global.fetch;
  try {
    const snapshot = { messages: ['Test'], contactUrl: 'tg://user?id=123' };
    global.fetch = async () => Response.json({ ok: false }, { status: 403 });
    assert.equal(await sendOrderToAdmin('test-token', '1', snapshot), 'failed');
    global.fetch = async () => { throw new Error('timeout'); };
    assert.equal(await sendOrderToAdmin('test-token', '1', snapshot), 'uncertain');
    let calls = 0;
    global.fetch = async () => ++calls === 1 ? Response.json({ ok: true }) : Response.json({ ok: false }, { status: 403 });
    assert.equal(await sendOrderToAdmin('test-token', '1', { ...snapshot, messages: ['Part 1', 'Part 2'] }), 'uncertain');
  } finally { global.fetch = original; }
});

test('orders authenticate, use admin recipients only, persist and do not resend accepted requests', async () => {
  process.env.SESSION_SECRET = 'test-session-secret-at-least-32-characters';
  process.env.TELEGRAM_BOT_TOKEN = 'test-token';
  const { createSession, SESSION_COOKIE } = require('../lib/auth/session.ts');
  const buyer = { id: randomUUID(), telegram_id: 12345, username: 'buyer_test' };
  users.getSessionUser = async () => buyer;
  const session = await createSession(buyer.id);
  const orders = [];
  let deliveries = 0;
  db.createSupabaseAdminClient = () => ({ from(table) {
    const filters = {}; let action = 'read'; let payload; let head = false;
    return {
      select(_columns, options) { head = options?.head ?? false; return this; },
      eq(key, value) { filters[key] = value; return this; }, gt() { return this; }, gte() { return this; }, in() { return this; },
      insert(value) { action = 'insert'; payload = value; return this; },
      update(value) { action = 'update'; payload = value; return this; },
      maybeSingle() { return this.run(true); },
      then(resolve, reject) { return this.run(false).then(resolve, reject); },
      async run(single) {
        if (table === 'users') { assert.deepEqual(filters, { role: 'admin', is_blocked: false }); return { data: [{ telegram_id: 888 }], error: null }; }
        if (table === 'products') { assert.equal(filters.is_visible, true); return { data: [product], error: null }; }
        assert.equal(table, 'shop_orders');
        if (head) return { count: 0, error: null };
        if (action === 'insert') { if (orders.some((order) => order.id === payload.id)) return { error: { code: '23505' } }; orders.push({ ...payload }); return { error: null }; }
        const row = orders.find((order) => Object.entries(filters).every(([key, value]) => order[key] === value));
        if (action === 'update' && row) Object.assign(row, payload);
        return { data: single ? row ?? null : [], error: null };
      },
    };
  } });
  const original = global.fetch;
  try {
    global.fetch = async (_url, options) => {
      deliveries++;
      const body = JSON.parse(options.body);
      assert.equal(body.chat_id, '888');
      assert.ok(body.text.includes('Телефон: +37360123456'));
      assert.ok(body.text.includes('20 MDL'));
      assert.equal(body.reply_markup.inline_keyboard[0][0].url, 'https://t.me/buyer_test');
      return Response.json({ ok: true });
    };
    const payload = input();
    const request = (body, auth = true, header = true) => new NextRequest('http://localhost/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(header ? { 'X-Checkout': '1' } : {}), ...(auth ? { Cookie: `${SESSION_COOKIE}=${session}` } : {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) });
    assert.equal((await POST(request(payload, false))).status, 401);
    assert.equal((await POST(request(payload, true, false))).status, 403);
    assert.equal((await POST(request('x'.repeat(33000)))).status, 413);
    const accepted = await POST(request(payload));
    assert.equal(accepted.status, 200);
    assert.equal((await accepted.json()).order_id, payload.request_id);
    assert.equal(orders[0].status, 'sent');
    assert.equal((await POST(request(payload))).status, 200);
    assert.equal(deliveries, 1);
    assert.equal((await POST(request({ ...payload, address: 'Different street 9' }))).status, 409);
    await assert.rejects(submitCheckout(parseCheckout(payload), { ...buyer, id: randomUUID() }));
    orders[0].status = 'uncertain';
    assert.equal((await POST(request(payload))).status, 409);
    assert.equal(deliveries, 1);
    users.getSessionUser = async () => null;
    assert.equal((await POST(request(input()))).status, 401);
  } finally { global.fetch = original; }
});

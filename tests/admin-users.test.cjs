/* eslint-disable @typescript-eslint/no-require-imports -- Node test loader. */
require('./register-ts.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const admin = require('../lib/auth/admin.ts');
const supabase = require('../lib/supabase/server.ts');
const { getAdminUsers } = require('../lib/admin/users.ts');

test('admin list: role priority, newest first, stable ties, all batches and access gate', async () => {
  let allowed = true;
  let fail = false;
  let queries = 0;
  const rows = [
    { id: 'a', role: 'user', created_at: '2026-11-28T10:00:00Z' },
    { id: 'b', role: 'admin', created_at: '2026-01-01T10:00:00Z' },
    { id: 'c', role: 'admin', created_at: '2026-11-28T10:00:00Z' },
    { id: 'd', role: 'user', created_at: '2026-11-28T10:00:00Z', is_blocked: true },
    { id: 'e', role: 'user', created_at: '2026-01-01T10:00:00Z' },
  ];
  admin.requireAdmin = async () => { if (!allowed) throw new Error('Forbidden'); };
  supabase.createSupabaseAdminClient = () => ({ from(table) {
    queries++;
    assert.equal(table, 'users');
    return {
      select(columns) { assert.ok(!columns.includes('phone')); return this; },
      order(column) { assert.equal(column, 'id'); return this; },
      async range(start) {
        // Simulate a server page cap lower than the requested batch size.
        return { data: rows.slice(start, start + 2), count: rows.length, error: fail ? {} : null };
      },
    };
  } });
  assert.deepEqual((await getAdminUsers()).map(({ id }) => id), ['c', 'b', 'a', 'd', 'e']);
  assert.equal(queries, 3);
  allowed = false;
  await assert.rejects(getAdminUsers(), /Forbidden/);
  assert.equal(queries, 3);
  allowed = true; fail = true;
  await assert.rejects(getAdminUsers(), /Could not load/);
});

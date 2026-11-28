/* eslint-disable @typescript-eslint/no-require-imports -- Test-only CommonJS TypeScript loader. */
require("./register-ts.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { randomUUID } = require("node:crypto");
const { createSession } = require("../lib/auth/session.ts");
process.env.SESSION_SECRET = "test-only-session-secret-at-least-32-characters";

test("admin pages check the signed session and current database role", async () => {
  let token;
  let record;
  let reads = 0;
  let databaseFailed = false;
  const original = Module.prototype.require;
  Module.prototype.require = function (name) {
    if (name === "next/headers") return { cookies: async () => ({ get: () => token ? { value: token } : undefined }) };
    return original.call(this, name);
  };
  const users = require("../lib/auth/users.ts");
  users.getSessionUser = async (id) => {
    reads++;
    if (databaseFailed) throw new Error("Database unavailable");
    return record?.id === id ? record : null;
  };
  const { requireAdmin } = require("../lib/auth/admin.ts");
  const layout = require("../app/admin/layout.tsx").default;
  const page = require("../app/admin/page.tsx").default;
  Module.prototype.require = original;

  const redirected = error => error.digest?.startsWith("NEXT_REDIRECT;") && error.digest.includes(";/;");
  const checkPage = () => {
    const child = page().props.children;
    return child.type(child.props);
  };
  const checkLayout = () => {
    const child = layout({ children: "protected content" }).props.children;
    return child.type(child.props);
  };

  await assert.rejects(requireAdmin(), redirected);
  assert.equal(reads, 0);
  token = "tampered-cookie";
  await assert.rejects(checkPage(), redirected);
  assert.equal(reads, 0);

  const id = randomUUID();
  token = await createSession(id);
  record = { id, role: "user", is_blocked: false };
  await assert.rejects(checkPage(), redirected);
  await assert.rejects(checkLayout(), redirected);

  record.role = "admin";
  assert.equal((await requireAdmin()).id, id);
  assert.ok(await checkPage());
  assert.ok(await checkLayout());

  record.role = "user"; // Role changes apply with the same session cookie.
  await assert.rejects(checkPage(), redirected);
  record.role = "admin";
  record.is_blocked = true;
  await assert.rejects(checkPage(), redirected);
  record = null;
  await assert.rejects(checkPage(), redirected);

  databaseFailed = true;
  await assert.rejects(checkPage(), /Database unavailable/);
});

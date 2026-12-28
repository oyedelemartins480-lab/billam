// Database test suite: runs the migration against a real Postgres (embedded, no Docker)
// with minimal Supabase stubs, then exercises RLS and every lifecycle function.
// Usage: npm run test:db
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";

// Every migration, in file-name order, exactly as a fresh project would get them.
const migrationsDir = new URL("../migrations/", import.meta.url).pathname;
const migrations = fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
const PORT = 54329 + Math.floor(Math.random() * 500);
// initdb creates this folder itself.
const dataDir = `/tmp/billam-pg-${Date.now()}`;
const db = new EmbeddedPostgres({ databaseDir: dataDir, user: "postgres", password: "pw", port: PORT, persistent: false });
await db.initialise();
await db.start();

const c = new pg.Client({ host: "localhost", port: PORT, user: "postgres", password: "pw", database: "postgres" });
await c.connect();

const stubs = `
create schema extensions; create extension pgcrypto schema extensions;
set search_path to "$user", public, extensions;
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('test.role', true), '') $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
grant usage on schema public, auth, storage, extensions to anon, authenticated, service_role;
`;
await c.query(stubs);
for (const f of migrations) await c.query(fs.readFileSync(migrationsDir + f, "utf8"));
await c.query(`grant all on all tables in schema public to authenticated, service_role;
  grant select on all tables in schema public to anon;
  grant usage, select on all sequences in schema public to authenticated, service_role;`);

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
await c.query(`insert into auth.users values ($1), ($2)`, [A, B]);

async function as(uid, role, fn) {
  await c.query("begin");
  await c.query(`select set_config('test.uid', $1, true), set_config('test.role', $2, true)`, [uid ?? "", role]);
  await c.query(`set local role ${role}`);
  try {
    const r = await fn();
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
}
const q = async (sql, params) => (await c.query(sql, params)).rows;

let passed = 0;
const ok = (name) => { passed++; console.log("  ✓", name); };

// Setup: A and B each create a business.
const bizA = await as(A, "authenticated", () => q(`insert into businesses (owner_id, name, reminders_enabled) values ($1, 'Ada Fabrics', true) returning id`, [A]));
await as(B, "authenticated", () => q(`insert into businesses (owner_id, name) values ($1, 'Tunde Logistics')`, [B]));
ok("each owner creates a business");

await assert.rejects(as(A, "authenticated", () => q(`insert into businesses (owner_id, name) values ($1, 'Fake')`, [B])));
ok("cannot create a business for another user");

const [client] = await as(A, "authenticated", () => q(`insert into clients (business_id, name, email) values ($1, 'Chioma Stores', 'c@example.com') returning id`, [bizA[0].id]));

async function draft(total) {
  return as(A, "authenticated", async () => {
    const [inv] = await q(`insert into invoices (business_id, client_id, total_kobo, subtotal_kobo, due_date) values ($1, $2, $3, $3, current_date + 7) returning id, public_id`, [bizA[0].id, client.id, total]);
    await q(`insert into invoice_items (invoice_id, position, description, quantity, unit_price_kobo, line_total_kobo) values ($1, 0, 'Ankara fabric', 1, $2, $2)`, [inv.id, total]);
    return inv;
  });
}
const inv1 = await draft(1_000_000);
const inv2 = await draft(500_000);

const seenByB = await as(B, "authenticated", () => q(`select id from invoices`));
assert.equal(seenByB.length, 0);
const itemsByB = await as(B, "authenticated", () => q(`select id from invoice_items`));
assert.equal(itemsByB.length, 0);
ok("RLS: another business sees no invoices or items");

await assert.rejects(as(B, "authenticated", () => q(`select send_invoice($1)`, [inv1.id])), /not found/);
ok("another business cannot send my invoice");

const pubDraft = await as(null, "anon", () => q(`select get_public_invoice($1) as j`, [inv1.public_id]));
assert.equal(pubDraft[0].j, null);
ok("drafts are not visible publicly");

const [s1] = await as(A, "authenticated", () => q(`select (send_invoice($1)).*`, [inv1.id]));
const [s2] = await as(A, "authenticated", () => q(`select (send_invoice($1)).*`, [inv2.id]));
assert.equal(s1.number, "INV-0001");
assert.equal(s2.number, "INV-0002");
assert.equal(s1.status, "sent");
ok("send assigns sequential numbers INV-0001, INV-0002");

const [again] = await as(A, "authenticated", () => q(`select (send_invoice($1)).*`, [inv1.id]));
assert.equal(again.number, "INV-0001");
ok("sending twice is a no-op");

const rem = await as(A, "authenticated", () => q(`select scheduled_for from reminders where invoice_id = $1`, [inv1.id]));
assert.equal(rem.length, 4);
ok("send schedules 4 reminders");

await assert.rejects(as(A, "authenticated", () => q(`update invoices set total_kobo = 1 where id = $1`, [inv1.id])), /can no longer be edited/);
await assert.rejects(as(A, "authenticated", () => q(`insert into invoice_items (invoice_id, position, description, quantity, unit_price_kobo, line_total_kobo) values ($1, 1, 'x', 1, 1, 1)`, [inv1.id])), /cannot change/);
await assert.rejects(as(A, "authenticated", () => q(`update invoices set status = 'paid' , amount_paid_kobo = 0, status = 'draft' where id = $1`, [inv1.id])));
ok("sent invoices and their lines are frozen");

const pub = await as(null, "anon", () => q(`select get_public_invoice($1) as j`, [inv1.public_id]));
assert.equal(pub[0].j.invoice.number, "INV-0001");
assert.equal(pub[0].j.items.length, 1);
assert.equal(pub[0].j.business.name, "Ada Fabrics");
assert.equal(pub[0].j.business.owner_id, undefined);
ok("customer view returns safe fields only");

const anonRows = await as(null, "anon", () => q(`select id from invoices`));
assert.equal(anonRows.length, 0);
ok("anonymous users cannot list invoices");

await as(A, "authenticated", () => q(`select mark_invoice_viewed($1)`, [inv1.public_id]));
let [st] = await q(`select status from invoices where id = $1`, [inv1.id]);
assert.equal(st.status, "sent");
await as(null, "anon", () => q(`select mark_invoice_viewed($1)`, [inv1.public_id]));
[st] = await q(`select status, viewed_at from invoices where id = $1`, [inv1.id]);
assert.equal(st.status, "viewed");
ok("owner views are ignored; customer view marks viewed");

await assert.rejects(as(null, "anon", () => q(`select record_payment($1, 100, 'cash')`, [inv1.id])));
await assert.rejects(as(B, "authenticated", () => q(`select record_payment($1, 100, 'cash')`, [inv1.id])), /not found/);
ok("strangers cannot record payments");

await as(A, "authenticated", () => q(`select record_payment($1, 400000, 'transfer')`, [inv1.id]));
[st] = await q(`select status, amount_paid_kobo from invoices where id = $1`, [inv1.id]);
assert.equal(st.status, "partial");
await as(null, "service_role", () => q(`select record_payment($1, 600000, 'paystack', 'ref_123')`, [inv1.id]));
await as(null, "service_role", () => q(`select record_payment($1, 600000, 'paystack', 'ref_123')`, [inv1.id]));
[st] = await q(`select status, amount_paid_kobo, paid_at from invoices where id = $1`, [inv1.id]);
assert.equal(st.status, "paid");
assert.equal(Number(st.amount_paid_kobo), 1_000_000);
assert.ok(st.paid_at);
const pending = await q(`select count(*)::int n from reminders where invoice_id = $1 and status = 'pending'`, [inv1.id]);
assert.equal(pending[0].n, 0);
ok("partial then full payment; webhook retry is idempotent; reminders cancelled");

const receipt = await q(`select receipt_public_id from payments where provider_ref = 'ref_123'`);
const rec = await as(null, "anon", () => q(`select get_public_receipt($1) as j`, [receipt[0].receipt_public_id]));
assert.equal(rec[0].j.invoice.number, "INV-0001");
ok("public receipt resolves");

await assert.rejects(as(A, "authenticated", () => q(`select void_invoice($1)`, [inv1.id])), /with payments/);
await as(A, "authenticated", () => q(`select void_invoice($1)`, [inv2.id]));
[st] = await q(`select status from invoices where id = $1`, [inv2.id]);
assert.equal(st.status, "void");
ok("void blocked when paid, allowed otherwise");

const inv3 = await draft(300_000);
await as(A, "authenticated", () => q(`select (send_invoice($1)).*`, [inv3.id]));
await q(`alter table invoices disable trigger invoices_guard`);
await q(`update invoices set issue_date = current_date - 20, due_date = current_date - 2 where id = $1`, [inv3.id]);
await q(`alter table invoices enable trigger invoices_guard`);
await assert.rejects(as(A, "authenticated", () => q(`select flag_overdue_invoices()`)));
const [{ flag_overdue_invoices: n }] = await as(null, "service_role", () => q(`select flag_overdue_invoices()`));
assert.equal(n, 1);
[st] = await q(`select status from invoices where id = $1`, [inv3.id]);
assert.equal(st.status, "overdue");
ok("overdue job flags past-due invoices and is service-role only");

const [num] = await q(`select number from invoices where id = $1`, [inv3.id]);
assert.equal(num.number, "INV-0003");
const p = await as(A, "authenticated", () => q(`select (record_payment($1, 100000, 'cash')).id`, [inv3.id]));
await as(A, "authenticated", () => q(`select delete_manual_payment($1)`, [p[0].id]));
[st] = await q(`select status, amount_paid_kobo from invoices where id = $1`, [inv3.id]);
assert.equal(st.status, "overdue");
assert.equal(Number(st.amount_paid_kobo), 0);
ok("undoing a manual payment restores the right status");

const drafts = await draft(1000);
await as(A, "authenticated", () => q(`select void_invoice($1)`, [drafts.id]));
const gone = await q(`select id from invoices where id = $1`, [drafts.id]);
assert.equal(gone.length, 0);
ok("voiding a draft deletes it");

await as(A, "authenticated", () => q(`insert into invoice_events (invoice_id, type) values ($1, 'reminded')`, [inv3.id]));
await assert.rejects(as(A, "authenticated", () => q(`insert into invoice_events (invoice_id, type) values ($1, 'paid')`, [inv3.id])));
await assert.rejects(as(B, "authenticated", () => q(`insert into invoice_events (invoice_id, type) values ($1, 'reminded')`, [inv3.id])));
ok("owners can log reminders only; nobody can forge payment events");

const [clientB] = await as(B, "authenticated", () => q(`insert into clients (business_id, name) select id, 'Secret client' from businesses where owner_id = $1 returning id`, [B]));
await assert.rejects(
  as(A, "authenticated", () => q(`insert into invoices (business_id, client_id) values ($1, $2)`, [bizA[0].id, clientB.id])),
  /Client not found/,
);
ok("an invoice cannot reference another business's client");

const tpl = await as(A, "authenticated", () => q(`insert into invoices (business_id, template) values ($1, 'corporate') returning template`, [bizA[0].id]));
assert.equal(tpl[0].template, "corporate");
await assert.rejects(as(A, "authenticated", () => q(`insert into invoices (business_id, template) values ($1, 'neon-pink')`, [bizA[0].id])));
ok("new templates are accepted; unknown templates are refused");

const ids = await q(`select public_id from invoices`);
assert.ok(ids.every((r) => /^[2-9a-zA-Z]{12}$/.test(r.public_id)));
ok("public ids are 12 url-safe characters");

console.log(`\n${passed} database checks passed`);
await c.end();
await db.stop();

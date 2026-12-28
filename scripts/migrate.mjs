// Applies supabase/migrations/*.sql to the database before each build.
//
// Runs on Vercel, where the Supabase integration provides POSTGRES_URL_NON_POOLING.
// Locally and in CI (no database URL) it does nothing, so builds still work.
// Each file runs once, in name order, inside a transaction, and is recorded in
// public.billam_migrations. An advisory lock stops two builds migrating at once.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
if (!url) {
  console.log("[migrate] no database URL set, skipping");
  process.exit(0);
}

// Supabase's pooler presents a certificate Node doesn't know; encrypt without verifying the chain.
// (sslmode=disable is respected for local test databases.)
const noSsl = /[?&]sslmode=disable\b/.test(url);
const connectionString = url.replace(/([?&])sslmode=[^&]*&?/, "$1").replace(/[?&]$/, "");
const client = new pg.Client({ connectionString, ssl: noSsl ? false : { rejectUnauthorized: false } });

const dir = path.join(process.cwd(), "supabase", "migrations");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

await client.connect();
try {
  await client.query("select pg_advisory_lock(727001)");
  await client.query("create table if not exists public.billam_migrations (name text primary key, applied_at timestamptz not null default now())");
  await client.query("alter table public.billam_migrations enable row level security"); // not readable through the API
  const { rows } = await client.query("select name from public.billam_migrations");
  const done = new Set(rows.map((r) => r.name));

  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    console.log(`[migrate] applying ${file}`);
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into public.billam_migrations (name) values ($1)", [file]);
      await client.query("commit");
    } catch (e) {
      await client.query("rollback");
      throw new Error(`${file}: ${e.message}`);
    }
  }
  console.log(`[migrate] up to date (${files.length} migrations)`);
} finally {
  await client.query("select pg_advisory_unlock(727001)").catch(() => {});
  await client.end();
}

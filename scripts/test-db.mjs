/**
 * Runs every migration and every test in supabase/tests in a database of its own (PGlite, inside
 * Node). A test is SQL that ends in rows of `step, ok`. Anything not ok, or any error, fails.
 * Part of `npm run check`. Usage: node scripts/test-db.mjs [test names]
 */
import { readdirSync, readFileSync } from 'node:fs';

import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

const at = new URL('../supabase/', import.meta.url);
const read = (path) => readFileSync(new URL(path, at), 'utf8');
const files = (dir) =>
  readdirSync(new URL(dir, at))
    .filter((f) => f.endsWith('.sql'))
    .sort();

// What Supabase has before our migrations.
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema extensions; create schema auth; grant usage on schema auth to public;
  create schema cron; create schema net; create schema storage;
  create table cron.job_run_details (end_time timestamptz);
  insert into cron.job_run_details values (now() - interval '8 days');
  create table cron.job (jobid bigint generated always as identity, jobname text, command text);
  create function cron.schedule(a text, b text, c text) returns int language sql as
    'insert into cron.job (jobname, command) values (a, c); select 1';
  create function cron.alter_job(job_id bigint, command text) returns void language sql as
    'update cron.job set command = $2 where jobid = $1';
  create schema vault; create table vault.secrets (id uuid default gen_random_uuid(), name text, secret text);
  create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
  create function vault.create_secret(a text, b text) returns uuid language sql as
    'insert into vault.secrets (name, secret) values (b, a) returning id';
  create function vault.update_secret(a uuid, b text) returns void language sql as
    'update vault.secrets set secret = b where id = a';
  create function net.http_post(url text, body jsonb, timeout_milliseconds int default 5000) returns bigint language sql as 'select 1::bigint';
  create table auth.users (id uuid primary key default gen_random_uuid(), email text,
    raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz default now(),
    last_sign_in_at timestamptz);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public bool,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text,
    owner uuid, owner_id text, created_at timestamptz default now());
  grant usage on schema storage to public; grant insert, select on storage.objects to authenticated;
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql as
    $$ select string_to_array(name, '/') $$;`;
// Three people, and a paid recipe of the first's.
const PEOPLE = `
  insert into auth.users (email) values ('a@x.co'), ('b@x.co'), ('c@x.co');
  insert into public.recipes (creator_id, title, duration, access, video_ready_at)
    select id, 'R', 30, 'paid', now() from public.profiles order by created_at, id limit 1;
  insert into public.chapters (recipe_id, position, start, text)
    select id, n, n * 5, 't' from public.recipes, generate_series(0, 2) n;`;

const db = new PGlite({ extensions: { pg_trgm } });
await db.exec(SUPABASE);
for (const f of files('migrations/')) {
  // These two aren't in PGlite: stood in for above.
  const sql = read(`migrations/${f}`).replace(/create extension[^;]*pg_(net|cron)[^;]*;/g, '');
  await db.exec(sql).catch((e) => {
    throw new Error(`Migration ${f}: ${e.message}`);
  });
}
await db.exec(PEOPLE);

const only = process.argv.slice(2);
let [passed, failed] = [0, 0];
for (const f of files('tests/').filter((t) => !only.length || only.some((o) => t.startsWith(o)))) {
  try {
    const rows = (await db.exec(read(`tests/${f}`)))
      .flatMap((r) => r.rows)
      .filter((r) => 'ok' in r);
    if (!rows.length) throw new Error('It has no results');
    for (const r of rows) {
      if (r.ok === true) passed++;
      else {
        failed++;
        console.error(`✗ ${f}: ${r.step}`);
      }
    }
  } catch (e) {
    failed++;
    console.error(`✗ ${f}: ${e.message}`);
    await db.exec('rollback').catch(() => undefined);
  }
}
console.log(`Database: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

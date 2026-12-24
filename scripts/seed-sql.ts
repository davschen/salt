/**
 * Prints SQL that seeds the demo content (src/data/sample.ts) into Supabase, marked demo = true.
 * Ids are md5(sample id)::uuid, so re-running replaces the same rows. Remove all demo content with:
 *   delete from public.profiles where demo;   (cascades to their recipes, cooks and comments)
 * Usage: npx -y tsx scripts/seed-sql.ts > /tmp/seed.sql
 */
import { existsSync, readFileSync } from 'node:fs';

import { SAMPLE_COMMENTS, SAMPLE_COOKS, SAMPLE_CREATORS, SAMPLE_RECIPES } from '../src/data/sample';

// Only the paid chicken is kept online (owner, 2026-12-23); the app's sample version has them all.
const RECIPES = SAMPLE_RECIPES.filter((r) => r.title === 'Crispy fried chicken cutlet');
const CREATORS = SAMPLE_CREATORS.filter((c) => RECIPES.some((r) => r.creator.id === c.id));

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const id = (s: string) => `md5(${q(s)})::uuid`;
const ago = (iso: string) =>
  `now() - interval '${Math.round((Date.now() - Date.parse(iso)) / 60000)} minutes'`;
const person = (name: string) => id(`person:${name}`);

// The demo videos on Mux (written once they were uploaded), so re-seeding keeps them.
const MEDIA = new URL('./demo-media.json', import.meta.url);
const media: Record<string, { asset: string; playback: string }> = existsSync(MEDIA)
  ? JSON.parse(readFileSync(MEDIA, 'utf8'))
  : {};

const out: string[] = ['begin;', 'delete from public.profiles where demo;'];

for (const c of CREATORS) {
  out.push(
    `insert into public.profiles (id, name, bio, price_cents, subscribers_count, demo) values (${id(c.id)}, ${q(c.name)}, ${q(c.bio)}, ${c.price * 100}, ${c.subscribers}, true);`,
  );
}
const people = new Set<string>();
for (const list of RECIPES.flatMap((r) => [
  SAMPLE_COOKS[r.id] ?? [],
  SAMPLE_COMMENTS[r.id] ?? [],
])) {
  // A creator who answers has a page already.
  for (const p of list) if (!CREATORS.some((c) => c.name === p.name)) people.add(p.name);
}
for (const name of people) {
  out.push(
    `insert into public.profiles (id, name, demo) values (${person(name)}, ${q(name)}, true);`,
  );
}

for (const r of RECIPES) {
  out.push(
    `insert into public.recipes (id, creator_id, title, description, access, pick, serves, intro, credit, duration, demo, posted_at, likes_count) values (${id(r.id)}, ${id(r.creator.id)}, ${q(r.title)}, ${q(r.description)}, ${q(r.access)}, ${r.pick}, ${r.serves}, ${r.intro}, ${r.credit ? q(r.credit) : 'null'}, ${r.media.duration}, true, ${ago(r.postedAt)}, ${r.likes});`,
  );
  const video = media[r.id];
  if (video) {
    out.push(
      `update public.recipes set mux_asset_id = ${q(video.asset)}, mux_playback_id = ${q(video.playback)} where id = ${id(r.id)};`,
    );
  }
  r.chapters.forEach((ch, i) => {
    out.push(
      `insert into public.chapters (recipe_id, position, start, text, ingredients, timing) values (${id(r.id)}, ${i}, ${ch.start}, ${q(ch.text)}, ${q(JSON.stringify(ch.ingredients))}::jsonb, ${ch.timing ? `${q(JSON.stringify(ch.timing))}::jsonb` : 'null'});`,
    );
  });
  for (const c of SAMPLE_COOKS[r.id] ?? []) {
    out.push(
      `insert into public.cooks (recipe_id, user_id, photo, cooked_at) values (${id(r.id)}, ${person(c.name)}, ${c.photo}, ${ago(c.cookedAt)}) on conflict do nothing;`,
    );
  }
  for (const c of SAMPLE_COMMENTS[r.id] ?? []) {
    out.push(
      `insert into public.comments (id, recipe_id, user_id, text, created_at, reply_to, at) values (${id(`comment:${c.id}`)}, ${id(r.id)}, ${c.userId ? id(c.userId) : person(c.name)}, ${q(c.text)}, ${ago(c.at)}, ${c.replyTo ? id(`comment:${c.replyTo}`) : 'null'}, ${c.moment ?? 'null'});`,
    );
  }
}
out.push('commit;');
console.log(out.join('\n'));

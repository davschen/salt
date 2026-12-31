// Part of the deploy: puts the website's own files (web/site) in the public bucket `site`, before the functions that name them.
// One that's there already stays: its name changes with it. Prints no key. Needs PROJECT_REF, SUPABASE_ACCESS_TOKEN.
import { readdirSync, readFileSync } from 'node:fs';

const { PROJECT_REF, SUPABASE_ACCESS_TOKEN } = process.env;
const TYPES = { mp4: 'video/mp4', png: 'image/png', js: 'text/javascript' };
const dir = new URL('../web/site/', import.meta.url);
const at = `https://${PROJECT_REF}.supabase.co/storage/v1/object`;

const files = readdirSync(dir).filter((name) => TYPES[name.split('.').pop()]);
const missing = [];
for (const name of files)
  if (!(await fetch(`${at}/public/site/${name}`, { method: 'HEAD' })).ok) missing.push(name);

if (missing.length) {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${PROJECT_REF}/api-keys?reveal=true`,
    { headers: { Authorization: `Bearer ${SUPABASE_ACCESS_TOKEN}` } },
  );
  if (!res.ok) throw new Error(`Supabase answered ${res.status}`);
  const key = (await res.json()).find((k) => k.type === 'secret')?.api_key;
  if (!key) throw new Error('No secret key to put files with');
  for (const name of missing) {
    const put = await fetch(`${at}/site/${name}`, {
      method: 'POST',
      headers: {
        ...{ apikey: key, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' },
        'content-type': TYPES[name.split('.').pop()],
      },
      body: readFileSync(new URL(name, dir)),
    });
    if (!put.ok) throw new Error(`${name}: ${put.status} ${(await put.text()).slice(0, 200)}`);
    console.log(`The website: ${name} is there`);
  }
}
console.log(`The website's ${files.length} files are there`);

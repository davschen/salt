// What's missing before salt goes to Apple. The planner runs it: node scripts/ready.mjs
// It reads the repo; what only the database knows comes from the query it ends with (Supabase connector).
import { existsSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const missing = [];
const need = (ok, what) => ok || missing.push(what);

const open = /OPEN: string\[\] = \[(.*?)\]/s.exec(
  read('supabase/functions/_shared/text-page.ts'),
)[1];
for (const [page, file] of [
  ['privacy', 'docs/legal/privacy.md'],
  ['terms', 'docs/legal/terms.md'],
  ['help', 'docs/store/help.md'],
]) {
  const text = read(file);
  const left = [...new Set(text.match(/\\\[[^\]]+\\\]|\[[A-Z][A-Z ]+\]/g) ?? [])];
  need(!left.length, `${file}: ${left.join(', ')} to fill in`);
  need(!/draft|@David Chen/i.test(text), `${file} still calls itself a draft`);
  need(open.includes(`'${page}'`), `cookwithsalt.com/${page} is closed`);
}
need(
  existsSync(new URL('../store.config.json', import.meta.url)),
  'store.config.json: the store page isn’t made yet',
);
need(
  !/DeepSeek/.test(read('docs/legal/privacy.md')),
  'The AI still runs at DeepSeek (docs/legal/privacy.md)',
);

console.log(missing.length ? missing.map((m) => `- ${m}`).join('\n') : 'Nothing in the repo.');
console.log(`
In the database:   select * from private.not_ready();
In Supabase:       REVIEW_EMAIL, REVIEW_CODE (6 digits) and REVIEW_UNTIL are set, SALT_COPY is real, and STRIPE_SECRET_KEY starts with rk_live or sk_live
In GitHub:         ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 are set (the testflight workflow says so)`);
process.exitCode = missing.length ? 1 : 0;

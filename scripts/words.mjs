// Puts the texts of cookwithsalt.com/privacy, /terms and /help where the `page` server function can read them.
// The deploy runs it, so the documents in docs/ are the only place to change a word. Usage: node scripts/words.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const at = (path) => new URL(`../${path}`, import.meta.url);
const texts = {
  privacy: readFileSync(at('docs/legal/privacy.md'), 'utf8'),
  terms: readFileSync(at('docs/legal/terms.md'), 'utf8'),
  help: readFileSync(at('docs/store/help.md'), 'utf8'),
};
writeFileSync(
  at('supabase/functions/_shared/words.ts'),
  `// Made by scripts/words.mjs from docs/: change the words there.\n// prettier-ignore\nexport const WORDS: Record<string, string> = ${JSON.stringify(texts, null, 2)};\n`,
);

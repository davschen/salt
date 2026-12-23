// Scores putting a pasted recipe's ingredients on the steps (place_cases.ts), as it was (shared
// words, or where read-recipe put each one) and as it is (_shared/place.ts). Run by split-test.
import { askAI, streamLines } from '../../supabase/functions/_shared/ai.ts';
import { placeIngredients } from '../../supabase/functions/_shared/place.ts';
import {
  PROMPT,
  recipeReader,
  wrap,
  type Ingredient,
} from '../../supabase/functions/_shared/read-recipe.ts';
import { CASES, type Case } from './place_cases.ts';

const ROUNDS = 5;
type Step = { text: string; ingredients: Ingredient[] };
const listOf = (text: string): Ingredient[] =>
  text.split(', ').flatMap((s) => {
    const [, qty, unit, name, guess] =
      s.match(/^(?:([\d.]+) )?(?:(tsp|tbsp|cup|g|ml|clove|can|stick) )?(.*?)(~)?$/) ?? [];
    if (!name) return [];
    return [
      {
        qty: qty ? Number(qty) : null,
        unit: unit ?? '',
        name,
        ...(guess && { guess: true as const }),
      },
    ];
  });

async function read(raw: string) {
  const reader = recipeReader(raw);
  const steps: Step[] = [];
  let leftover: Ingredient[] = [];
  for await (const said of streamLines({
    ...{ system: PROMPT, parts: [wrap(raw)], maxTokens: 6000, timeout: 60_000 },
  })) {
    const l = reader.line(said);
    if (l?.type === 'step') steps.push({ text: l.text, ingredients: l.ingredients });
    if (l?.type === 'leftover') leftover = l.ingredients;
  }
  return { steps, leftover };
}

/** How the app did it before: any shared word of three letters, first step first. */
function byWords(salt: Step[], all: Ingredient[]) {
  const words = (name: string): string[] => name.toLowerCase().match(/\p{L}{3,}/gu) ?? [];
  const rest = [...all];
  const take = (fits: (i: Ingredient) => boolean) => {
    const some = rest.filter(fits);
    some.forEach((i) => rest.splice(rest.indexOf(i), 1));
    return some;
  };
  const alike = (a: Ingredient, b: Ingredient) =>
    words(a.name).some((w) => words(b.name).includes(w));
  const seen = salt.map((s) => take((i) => s.ingredients.some((had) => alike(i, had))));
  return salt.map((s, k) => ({
    text: s.text,
    ingredients: [...seen[k], ...take((i) => words(i.name).some((w) => words(s.text).includes(w)))],
  }));
}

function score({ truth }: Case, steps: Step[]) {
  const wrong: string[] = [];
  let [right, amounts, divided] = [0, 0, 0];
  for (const [what, ...where] of truth) {
    const name = new RegExp(what, 'i');
    const real = where.map(([w]) => steps.findIndex((s) => new RegExp(w, 'i').test(s.text)));
    const found = steps.flatMap((s, i) => (s.ingredients.some((g) => name.test(g.name)) ? i : []));
    const ok = found.length === real.length && real.every((i) => found.includes(i));
    if (ok) right++;
    else wrong.push(`${what}: ${found.map((i) => i + 1)} not ${real.map((i) => i + 1)}`);
    if (where.length < 2) continue;
    divided++;
    const got = real.map((i) => steps[i]?.ingredients.find((g) => name.test(g.name))?.qty);
    const same = where.every(([, q], i) =>
      q === '~' ? got[i] : q === null ? got[i] === null : Math.abs((got[i] ?? -9) - q!) < 0.01,
    );
    if (ok && same) amounts++;
    else wrong.push(`${what}: amounts ${got} not ${where.map(([, q]) => q)}`);
  }
  return { right, all: truth.length, amounts, divided, wrong };
}

type Row = ReturnType<typeof score> & { way: string; own: boolean; name: string; ms: number };
const rows: Row[] = [];
const jobs = CASES.flatMap((c) => Array.from({ length: ROUNDS }, () => c));
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let c = jobs.shift(); c; c = jobs.shift()) {
      const put = (way: string, steps: Step[], ms = 0) =>
        rows.push({ way, own: Boolean(c!.own), name: c!.name, ms, ...score(c!, steps) });
      try {
        const { steps, leftover } = await read(c.raw);
        const all = [...steps.flatMap((s) => s.ingredients), ...leftover];
        if (!all.length) {
          console.log('NOTHING READ', c.name);
          continue;
        }
        const salt = c.salt.map((s) => ({ text: s.text, ingredients: listOf(s.in) }));
        put('before', c.own ? steps : byWords(salt, all));
        const cues = c.said ? [{ start: 0, end: 60, text: c.said }] : [];
        const base = c.own ? steps.map((s) => ({ text: s.text, ingredients: [] })) : salt;
        const ways = {
          now: askAI,
          think: (q: Parameters<typeof askAI>[0]) => askAI({ ...q, think: true, maxTokens: 12000 }),
        };
        for (const [way, ask] of Object.entries(ways)) {
          const began = Date.now();
          const placed = await placeIngredients(
            { recipe: c.raw, ingredients: all, steps: base, seen: c.own ? salt : [], cues },
            async (q) => {
              const said = await ask(q);
              if (way === 'now' && /two sugars|three times \(own|chicken/.test(c!.name))
                console.log(
                  c!.name,
                  all.map((i, n) => `${n + 1} ${i.qty} ${i.unit} ${i.name}`).join(', '),
                  said.replace(/\s+/g, ' '),
                );
              return said;
            },
          );
          if (!placed) console.log('NO ANSWER', way, c.name);
          put(
            way,
            base.map((s, i) => ({ text: s.text, ingredients: placed?.steps[i] ?? [] })),
            Date.now() - began,
          );
        }
      } catch (e) {
        console.log('FAILED', c.name, (e as Error).message);
      }
    }
  }),
);
for (const own of [false, true])
  for (const way of ['before', 'now', 'think']) {
    const mine = rows.filter((r) => r.own === own && r.way === way);
    const sum = (of: (r: Row) => number) => mine.reduce((n, r) => n + of(r), 0);
    const [right, all] = [sum((r) => r.right), sum((r) => r.all)];
    const ms = mine.map((r) => r.ms).sort((a, b) => a - b);
    console.log(
      `${own ? 'full recipe' : 'list only  '} ${way.padEnd(7)} right step ${right}/${all} ${Math.round((100 * right) / all)}% | divided right ${sum((r) => r.amounts)}/${sum((r) => r.divided)} | ms ${ms[ms.length >> 1]}, slowest ${ms.at(-1)}`,
    );
  }
for (const c of CASES)
  for (const way of ['now', 'think']) {
    const wrong = rows.filter((r) => r.name === c.name && r.way === way).flatMap((r) => r.wrong);
    const count = [...new Set(wrong)].map((w) => `${w} (${wrong.filter((x) => x === w).length})`);
    if (count.length) console.log(`${c.name}, ${way}: ${count.join('; ')}`);
  }

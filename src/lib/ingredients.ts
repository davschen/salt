import type { Ingredient } from '@/data';

/** The units salt keeps, each with the other ways people write it. */
const SPELLINGS: Record<string, string> = {
  tsp: 'teaspoon teaspoons tsps',
  tbsp: 'tablespoon tablespoons tbsps tbs',
  cup: 'cups',
  g: 'gram grams gr',
  kg: 'kilo kilos kilogram kilograms kgs',
  ml: 'milliliter milliliters millilitre millilitres',
  l: 'liter liters litre litres',
  oz: 'ounce ounces',
  lb: 'lbs pound pounds',
  clove: 'cloves',
  can: 'cans tin tins',
  slice: 'slices',
  sprig: 'sprigs',
  head: 'heads',
  stick: 'sticks',
  handful: 'handfuls',
  bunch: 'bunches',
  pinch: 'pinches',
  dash: 'dashes',
};
const UNITS = new Map(
  Object.entries(SPELLINGS).flatMap(([unit, others]) =>
    [unit, ...others.split(' ')].map((word) => [word, unit] as const),
  ),
);

/** "Tablespoons" → "tbsp"; '' when it isn't a unit salt knows. */
const unitOf = (word = '') => UNITS.get(word.toLowerCase().replace(/\.$/, '')) ?? '';

/** A unit as it reads after an amount: "2 cups", "½ cup", "3 pinches", "200 g". */
export function unitLabel(unit: string, qty: number): string {
  const one = unitOf(unit) || unit;
  if (qty <= 1) return one;
  if (/^(cup|clove|can|slice|sprig|head|stick|handful)$/.test(one)) return `${one}s`;
  return /^(bunch|pinch|dash)$/.test(one) ? `${one}es` : one;
}

const FRACTIONS: Record<string, number> = {
  '¼': 0.25,
  '⅓': 1 / 3,
  '½': 0.5,
  '⅔': 2 / 3,
  '¾': 0.75,
};
const WORDS = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');

/** An amount as written: "1½", "1 1/2", "3/4", "2", "1,5". */
const AMOUNT = '(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*[.,]?\\d+(?:\\s*[¼⅓½⅔¾])?|[¼⅓½⅔¾])';
const LEADING = new RegExp(`^(${AMOUNT})(\\s*)([a-zA-Z]+\\.?)?(.*)$`);
const TRAILING = new RegExp(`^(.+?)[,:x×\\-–\\s]+(${AMOUNT})\\s*([a-zA-Z]+\\.?)?$`);
const RANGE = new RegExp(`^${AMOUNT}\\s*(?:-|–|to|or)\\s*(?=${AMOUNT}(?:\\s|[a-zA-Z]))`, 'i');

/** "1½" → 1.5; null when there's no amount in it (or it's 0). */
function parseQty(text: string): number | null {
  let sum = 0;
  const rest = text
    .trim()
    .replace(',', '.')
    .replace(/[¼⅓½⅔¾]/, (glyph) => {
      sum += FRACTIONS[glyph];
      return '';
    })
    .replace(/(\d+)\/(\d+)/, (_, a, b) => {
      sum += Number(b) ? Number(a) / Number(b) : 0;
      return '';
    });
  return sum + (parseFloat(rest) || 0) || null;
}

/** Amounts written as words, dashes and ranges, into digits: "half a lemon" → "½ lemon". */
const plain = (line: string) =>
  line
    .trim()
    .replace(/^[-•*]\s*/, '')
    .replace(/\s+/g, ' ')
    .replace(/^half (?:an? |of )*/i, '½ ')
    .replace(/^an? (?!few|little|bit|couple|touch)/i, '1 ')
    .replace(/^([a-z]+) /i, (all, word: string) => {
      const n = WORDS.indexOf(word.toLowerCase());
      return n < 0 ? all : `${n + 1} `;
    })
    .replace(/^(\d+)-(\d+\/\d+)/, '$1 $2')
    // "2-3 cloves": the larger, so there's enough on the grocery list.
    .replace(RANGE, '');

/**
 * One line as a creator types it into an amount, a unit and a name: "1 1/2 cups flour",
 * "200g rice", "eel, 4", "garlic 3 cloves", "a pinch of salt". Lines without an amount ("Salt to
 * taste") keep qty null: as needed. The name is '' when the line is only an amount.
 */
export function parseIngredient(line: string): Ingredient {
  let name = plain(line);
  let qty: number | null = null;
  let unit = '';
  const lead = name.match(LEADING);
  if (lead) {
    const [, amount, space, word = '', rest] = lead;
    unit = unitOf(word);
    // An amount stands apart ("2 eggs") or touches its unit ("200g"); "7-up" is a name.
    if (unit || space || !(word || rest)) {
      qty = parseQty(amount);
      name = unit ? rest : word + rest;
      // "2 cloves": the thing itself, not a unit of nothing.
      if (unit && !rest.trim()) [name, unit] = space ? [word, ''] : ['', unit];
    }
  } else {
    const trail = name.match(TRAILING);
    if (trail && (!trail[3] || unitOf(trail[3]))) {
      qty = parseQty(trail[2]);
      unit = unitOf(trail[3]);
      name = trail[1];
    }
  }
  name = name
    .trim()
    .replace(/^of\s+/i, '')
    .replace(/[,\s]*\b(to taste|as needed)$/i, '')
    .replace(/[,;:\s]+$/, '');
  return { qty, unit: qty === null ? '' : unit, name };
}

/** Several lines (one ingredient each) into a list, skipping blanks. */
export const parseIngredients = (text: string) =>
  text
    .split('\n')
    .map(parseIngredient)
    .filter((i) => i.name);

/** Things nobody counts, with the units they come in: "2 pasta" needs one of these. */
const BULK: [RegExp, string[]][] = [
  [
    /\b(pasta|spaghetti|penne|noodles?|flour|oats|lentils?|couscous|quinoa|breadcrumbs?)\b/i,
    ['g', 'cup', 'oz'],
  ],
  [/\b(rice(?! (cake|paper))|sugar(?! snap))\b/i, ['g', 'cup', 'oz']],
  [/\b(milk|cream|water|stock|broth|wine)\b/i, ['ml', 'cup', 'l']],
  [/\b(oil|vinegar|soy sauce|honey|syrup)\b/i, ['tbsp', 'tsp', 'ml']],
  [/\b(butter|cheese|parmesan|mince|shrimp|prawns?)\b/i, ['g', 'oz', 'lb']],
  [/\b(beef|pork)\b(?!.*(chop|patt|rib|sausage|steak|loin))/i, ['g', 'oz', 'lb']],
  [/\b(salt|cumin|paprika|spice|cinnamon)\b/i, ['tsp', 'pinch', 'g']],
  [/^(?!.*(bell|chil|sweet|red|green|yellow)).*\bpepper\b/i, ['tsp', 'pinch', 'g']],
];

/** A bare number on something nobody counts ("2 pasta"): the units to offer, else null. */
export const unitsFor = (i: Ingredient): string[] | null =>
  i.qty !== null && !i.unit ? (BULK.find(([what]) => what.test(i.name))?.[1] ?? null) : null;

/** 1.5 → "1½", 0.33 → "⅓", 2 → "2", 1.2 → "1.2". Snaps to kitchen fractions. */
export function formatQty(n: number): string {
  const whole = Math.floor(n + 0.02);
  const rest = n - whole;
  if (Math.abs(rest) < 0.04) return String(whole);
  for (const [glyph, value] of Object.entries(FRACTIONS)) {
    if (Math.abs(rest - value) < 0.04) return `${whole || ''}${glyph}`;
  }
  return String(Math.round(n * 10) / 10);
}

/** Weighed and measured amounts are read off a scale: "0.3 g", "12.5 g", never "⅓ g". */
const METRIC = /^(g|kg|ml|l)$/;
const amountOf = (qty: number, unit: string) =>
  METRIC.test(unitOf(unit) || unit)
    ? String(Number(qty.toFixed(qty < 10 ? 2 : 1)))
    : formatQty(qty);

/** The amount column for an ingredient at a serving size: "1½ tsp", "6", "" for no amount. */
export const amount = (i: Ingredient, factor = 1) =>
  i.qty === null
    ? ''
    : [amountOf(i.qty * factor, i.unit), unitLabel(i.unit, i.qty * factor)]
        .filter(Boolean)
        .join(' ');

/** Back to a line for retyping: the inverse of parseIngredient. */
export const ingredientLine = (i: Ingredient) => [amount(i), i.name].filter(Boolean).join(' ');

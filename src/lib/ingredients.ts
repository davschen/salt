import type { Ingredient } from '@/data';

/** Units recognised at the start of an ingredient line, after the quantity. */
const UNITS = new Set([
  'tsp',
  'tbsp',
  'cup',
  'cups',
  'g',
  'kg',
  'ml',
  'l',
  'oz',
  'lb',
  'lbs',
  'clove',
  'cloves',
  'head',
  'heads',
  'sprig',
  'sprigs',
  'can',
  'cans',
  'pinch',
  'bunch',
  'slice',
  'slices',
]);

const FRACTIONS: Record<string, number> = {
  '¼': 0.25,
  '⅓': 1 / 3,
  '½': 0.5,
  '⅔': 2 / 3,
  '¾': 0.75,
};

/** "1½", "1 1/2", "3/4", "2", "0.5" → number; anything else → null. */
function parseQty(token: string): number | null {
  const m = token.match(/^(\d+(?:\.\d+)?)?\s*([¼⅓½⅔¾]|\d+\/\d+)?$/);
  if (!m || (!m[1] && !m[2])) return null;
  const whole = m[1] ? Number(m[1]) : 0;
  const part = m[2] ? (FRACTIONS[m[2]] ?? ratio(m[2])) : 0;
  return whole + part;
}
const ratio = (f: string) => {
  const [a, b] = f.split('/').map(Number);
  return b ? a / b : 0;
};

/**
 * One line as a creator types it, "1½ tsp kosher salt", into { qty: 1.5, unit: 'tsp',
 * name: 'kosher salt' }. Lines without a leading amount ("Salt to taste") keep qty null.
 */
export function parseIngredient(line: string): Ingredient {
  const words = line.trim().replace(/\s+/g, ' ').split(' ');
  let qty: number | null = null;
  let used = 0;
  // Up to two tokens of quantity: "1 1/2".
  for (const n of [2, 1]) {
    const q = parseQty(words.slice(0, n).join(' '));
    if (q !== null && words.length > n) {
      qty = q;
      used = n;
      break;
    }
  }
  const unit = qty !== null && UNITS.has(words[used]?.toLowerCase()) ? words[used] : '';
  const name = words.slice(used + (unit ? 1 : 0)).join(' ');
  return { qty, unit, name };
}

/** Several lines (one ingredient each) into a list, skipping blanks. */
export const parseIngredients = (text: string) =>
  text
    .split('\n')
    .filter((l) => l.trim())
    .map(parseIngredient);

/** Back to text for editing: the inverse of parseIngredients. */
export const ingredientsText = (list: Ingredient[]) =>
  list
    .map((i) => [i.qty === null ? '' : formatQty(i.qty), i.unit, i.name].filter(Boolean).join(' '))
    .join('\n');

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

/** The amount column for an ingredient at a serving size: "1½ tsp", "6", "" for no amount. */
export const amount = (i: Ingredient, factor = 1) =>
  i.qty === null ? '' : [formatQty(i.qty * factor), i.unit].filter(Boolean).join(' ');

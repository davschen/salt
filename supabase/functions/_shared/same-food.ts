/** Words for what was done to a food, or that it's the rest of it: "chopped herbs" are the herbs. */
const DONE =
  /\b(finely|roughly|thinly|freshly|the|remaining|rest of|reserved|chopped|minced|sliced|diced|grated|crushed|torn|cubed|shredded|peeled|cooked|seared|fried|toasted|roasted|rested|melted)\b/g;

/** A food's name without that, to tell the same food at two steps. "Flaky salt" isn't "salt". */
export const plainName = (name: string) =>
  name.toLowerCase().replace(DONE, ' ').replace(/\s+/g, ' ').trim() || name.toLowerCase().trim();

/** Units that can be compared: spoons and cups in ml, weights in grams. */
const SIZES: Record<string, [kind: string, size: number]> = {
  ...{ ml: ['ml', 1], tsp: ['ml', 5], tbsp: ['ml', 15], cup: ['ml', 240], l: ['ml', 1000] },
  ...{ g: ['g', 1], oz: ['g', 28], lb: ['g', 454], kg: ['g', 1000] },
};
type Amount = { qty: number | null; unit: string };
/**
 * Two amounts of one food that can't be the same portion of it: the pan's tablespoon of butter and
 * the batter's stick. Not when it can't be told, as with 1 onion and a cup of it.
 */
export function apart(a: Amount, b: Amount): boolean {
  if (!a.qty || !b.qty) return false;
  const [[kind, size], [other, sized]] = [a, b].map((x) => SIZES[x.unit] ?? [x.unit, 1]);
  const times = (a.qty * size) / (b.qty * sized);
  return kind === other && (times >= 1.5 || times <= 1 / 1.5);
}

/** Things a recipe uses that nobody eats. The whole name, so string beans stay. */
const TOOL =
  /^((ceramic |metal )?(baking|pie) (beads|beans|weights)|((kitchen|butcher'?s) )?(string|twine)|(baking |parchment |wax )paper|(aluminum |aluminium |tin )?foil|plastic wrap|cling ?film|(tooth|cocktail )picks?|cocktail sticks?|((wooden|bamboo|metal) )?skewers?)$/i;
export const isTool = (name: string) => TOOL.test(name.trim());

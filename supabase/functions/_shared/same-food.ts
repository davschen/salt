/** Words for what was done to a food, or that it's the rest of it: "chopped herbs" are the herbs. */
const DONE =
  /\b(finely|roughly|thinly|freshly|the|remaining|rest of|reserved|chopped|minced|sliced|diced|grated|crushed|torn|cubed|shredded|peeled|cooked|seared|fried|toasted|roasted|rested|melted)\b/g;

/** A food's name without that, to tell the same food at two steps. "Flaky salt" isn't "salt". */
export const plainName = (name: string) =>
  name.toLowerCase().replace(DONE, ' ').replace(/\s+/g, ' ').trim() || name.toLowerCase().trim();

import { errorText, logEvent, readRecipe, type Ingredient } from '@/data';
import { newStep, placed, type Step, type StepLine } from '@/lib/steps';

import { meant, useDraft } from './draft-store';
import { splitForMe } from './split-for-me';
import { steady } from './steady';

export type Pasted = {
  title: string;
  description: string;
  serves: number | null;
  steps: { text: string; ingredients: StepLine[] }[];
  /** Ingredients that came without a step. */
  leftover: StepLine[];
};

const words = (name: string): string[] => name.toLowerCase().match(/\p{L}{3,}/gu) ?? [];
/** "All-purpose flour" is what a step calls "flour". */
const alike = (a: Ingredient, b: Ingredient) =>
  words(a.name).some((w) => words(b.name).includes(w));

/** Reads a written recipe; or says, in words for its creator, why it couldn't. */
export async function readPasted(text: string): Promise<Pasted | string> {
  let pasted: Pasted;
  let end = 'failed';
  const read = () => {
    pasted = { title: '', description: '', serves: null, steps: [], leftover: [] };
    end = 'failed';
    return readRecipe(
      text,
      (line) => {
        if (line.type === 'recipe') {
          const { title, description, serves } = line;
          Object.assign(pasted, { title, description, serves });
        } else if (line.type === 'step')
          pasted.steps.push({ text: line.text, ingredients: line.ingredients.map(meant) });
        else if (line.type === 'leftover') pasted.leftover = line.ingredients.map(meant);
        else end = line.type;
      },
      new AbortController().signal,
    );
  };
  try {
    await steady(read);
  } catch (e) {
    logEvent('error', 'recipe', errorText(e));
    end = 'failed';
  }
  if (end === 'not-recipe') return 'That doesn’t look like a recipe. Check it, or skip this.';
  // Cut short: half a recipe would look like all of it.
  if (end !== 'done') return 'That didn’t go through. Your recipe is still here.';
  return pasted!;
}

/** What the recipe says about itself, unless you've written that yourself. */
const about = ({ title, description, serves }: Pasted) => {
  const d = useDraft.getState();
  return {
    title: d.titled ? d.title : title || d.title,
    description: d.described ? d.description : description || d.description,
    serves: serves ?? d.serves,
    pasted: true,
  };
};

/** Splits the video again by the steps you wrote. What was there makes way for them. */
export function withSteps(pasted: Pasted) {
  const { steps, leftover } = pasted;
  useDraft.setState((d) => ({
    ...{ ...about(pasted), leftover, auto: 'waiting' },
    // Your recipe's own name and words, which Salt's mustn't replace.
    titled: d.titled || Boolean(pasted.title),
    described: d.described || Boolean(pasted.description),
    written: steps.map((s) => newStep(null, s)),
  }));
  return splitForMe();
}

/**
 * Puts your ingredients in place of Salt's guesses, each on the step that uses it; the steps, and
 * whatever you changed yourself, stay. Those that fit no step are left over, to be asked about.
 */
export function withAmounts(pasted: Pasted) {
  const d = useDraft.getState();
  const there = placed(d.steps);
  const cooking = d.intro ? there.slice(1) : there;
  const yours = cooking.filter((s) => s.touched).flatMap((s) => s.ingredients);
  const rest = [...pasted.steps.flatMap((s) => s.ingredients), ...pasted.leftover].filter(
    (i) => !yours.some((had) => alike(i, had)),
  );
  const take = (fits: (i: StepLine) => boolean) => {
    const some = rest.filter(fits);
    some.forEach((i) => rest.splice(rest.indexOf(i), 1));
    return some;
  };
  const free = cooking.filter((s) => !s.touched);
  // Where Salt saw it go in; failing that, where the step's words mention it.
  const seen = new Map(
    free.map((s) => [s.id, take((i) => s.ingredients.some((had) => alike(i, had)))]),
  );
  const fill = (s: Step): Step => {
    const mine = seen.get(s.id);
    if (!mine) return s;
    const named = take(
      (i) => cooking.length === 1 || words(i.name).some((w) => words(s.text).includes(w)),
    );
    return { ...s, ingredients: [...mine, ...named], says: undefined };
  };
  useDraft.setState({ ...about(pasted), steps: d.steps.map(fill), leftover: rest });
}

/** Once Salt's own split is over, however it went. */
const splitOver = () =>
  new Promise<void>((resolve) => {
    const over = () => !['waiting', 'working'].includes(useDraft.getState().auto);
    if (over()) return resolve();
    const stop = useDraft.subscribe(() => {
      if (!over()) return;
      stop();
      resolve();
    });
  });

/**
 * Continue on the first screen: matches your recipe to the video. With steps in it the video is
 * split by them; with only ingredients they go on the steps Salt found. Says what went wrong, or ''.
 */
export async function matchRecipe(raw: string): Promise<string> {
  const { clip } = useDraft.getState();
  useDraft.setState({ raw, asked: true, matching: true });
  const pasted = await readPasted(raw);
  // Closed meanwhile.
  if (useDraft.getState().clip !== clip) return '';
  if (typeof pasted === 'string') {
    useDraft.setState({ asked: false, matching: false });
    return pasted;
  }
  if (pasted.steps.length) {
    void withSteps(pasted);
    useDraft.setState({ matching: false });
    return '';
  }
  await splitOver();
  if (useDraft.getState().clip !== clip) return '';
  withAmounts(pasted);
  useDraft.setState({ matching: false });
  return '';
}

/** Skip: Salt's own steps, which it has been finding since you picked the video. */
export function skipRecipe() {
  const { auto } = useDraft.getState();
  // What went wrong while you decided gets another go.
  useDraft.setState({ asked: true, raw: '', auto: auto === 'failed' ? 'waiting' : auto });
  void splitForMe();
}

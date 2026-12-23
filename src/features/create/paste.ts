import { errorText, logEvent, placeIngredients, readRecipe } from '@/data';
import { newStep, placed, type Step, type StepLine } from '@/lib/steps';
import { toast } from '@/ui';

import { meant, useDraft } from './draft-store';
import { heardIn, inTime, plain, splitForMe } from './split-for-me';
import { steady } from './steady';

export type Pasted = {
  /** As it was written. */
  text: string;
  title: string;
  description: string;
  serves: number | null;
  steps: { text: string; ingredients: StepLine[] }[];
  /** Ingredients that came without a step. */
  leftover: StepLine[];
};

/** Reads a written recipe; or says, in words for its creator, why it couldn't. */
export async function readPasted(text: string): Promise<Pasted | string> {
  let pasted: Pasted;
  let end = 'failed';
  const read = () => {
    pasted = { text, title: '', description: '', serves: null, steps: [], leftover: [] };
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

type At = { text: string; ingredients: StepLine[]; yours?: boolean };
/** Where each ingredient goes, seeing it all at once; null when that can't be had. */
async function places(pasted: Pasted, steps: At[], seen: At[] = []) {
  const { clip } = useDraft.getState();
  const began = Date.now();
  const bare = ({ text, ingredients, yours }: At) => ({
    ...{ text, ingredients: ingredients.map(plain) },
    ...(yours && { yours }),
  });
  try {
    const cues = clip?.uri ? await inTime(heardIn({ ...clip, uri: clip.uri }), []) : [];
    const answer = await steady(() =>
      placeIngredients({
        ...{ recipe: pasted.text, steps: steps.map(bare), seen: seen.map(bare), cues },
        ingredients: [...pasted.steps.flatMap((s) => s.ingredients), ...pasted.leftover].map(plain),
      }),
    );
    const count = answer.steps.reduce((n, s) => n + (s?.length ?? 0), 0);
    logEvent('info', 'recipe', `placed ${count}, left ${answer.leftover.length}`, {
      ms: Date.now() - began,
    });
    return answer;
  } catch (e) {
    logEvent('error', 'recipe', `places: ${errorText(e)}`, { ms: Date.now() - began });
    return null;
  }
}

/** The steps Salt found, without the intro. */
const cooking = () => {
  const { steps, intro } = useDraft.getState();
  return intro ? placed(steps).slice(1) : placed(steps);
};

/**
 * Splits the video again by the steps you wrote, each with its ingredients. What was there makes
 * way for them.
 */
export async function withSteps(pasted: Pasted) {
  const { clip } = useDraft.getState();
  const own = pasted.steps.map((s) => ({ text: s.text, ingredients: [] }));
  const over = splitIsOver();
  let put = await places(pasted, own, over ? cooking() : []);
  // How much goes in when can only be seen: worth waiting for what Salt sees.
  if (put?.open && !over) {
    await splitOver();
    put = (await places(pasted, own, cooking())) ?? put;
  }
  if (useDraft.getState().clip !== clip) return;
  // Where reading it had put them is a fair start.
  if (!put) toast('We couldn’t check your ingredients. See that each is on the right step.');
  const steps = pasted.steps.map((s, i) => ({
    text: s.text,
    ingredients: put ? (put.steps[i] ?? []).map(meant) : s.ingredients,
  }));
  useDraft.setState((d) => ({
    ...about(pasted),
    ...{
      leftover: put ? put.leftover.map(meant) : pasted.leftover,
      auto: 'waiting',
      matching: false,
    },
    // Your recipe's own name and words, which Salt's mustn't replace.
    titled: d.titled || Boolean(pasted.title),
    described: d.described || Boolean(pasted.description),
    written: steps.map((s) => newStep(null, s)),
  }));
  return splitForMe();
}

/**
 * Puts your ingredients in place of Salt's guesses, each on the steps that use it; the steps, and
 * whatever you changed yourself, stay. Those that fit no step are left over, to be asked about.
 * Says what went wrong, or ''.
 */
export async function withAmounts(pasted: Pasted): Promise<string> {
  const were = cooking();
  const put = await places(
    pasted,
    were.map((s) => ({ text: s.text, ingredients: s.ingredients, yours: s.touched })),
  );
  if (!put) return 'We couldn’t match your ingredients to the steps. Try again in a moment.';
  useDraft.setState((d) => {
    const leftover = [...put.leftover];
    const steps = d.steps.map((s): Step => {
      const mine = put.steps[were.findIndex((w) => w.id === s.id)];
      if (!mine) return s;
      if (!s.touched) return { ...s, ingredients: mine.map(meant), says: undefined };
      // You changed it meanwhile: you'll be asked where these go.
      leftover.push(...mine);
      return s;
    });
    return { ...about(pasted), steps, leftover: leftover.map(meant) };
  });
  return '';
}

const splitIsOver = () => !['waiting', 'working'].includes(useDraft.getState().auto);
/** Once Salt's own split is over, however it went. */
const splitOver = () =>
  new Promise<void>((resolve) => {
    if (splitIsOver()) return resolve();
    const stop = useDraft.subscribe(() => {
      if (!splitIsOver()) return;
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
    return '';
  }
  await splitOver();
  if (useDraft.getState().clip !== clip) return '';
  const wrong = await withAmounts(pasted);
  if (useDraft.getState().clip !== clip) return '';
  useDraft.setState({ matching: false, ...(wrong && { asked: false }) });
  return wrong;
}

/** Skip: Salt's own steps, which it has been finding since you picked the video. */
export function skipRecipe() {
  const { auto } = useDraft.getState();
  // What went wrong while you decided gets another go.
  useDraft.setState({ asked: true, raw: '', auto: auto === 'failed' ? 'waiting' : auto });
  void splitForMe();
}

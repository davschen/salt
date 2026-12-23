import { errorText, logEvent, readRecipe, type Ingredient } from '@/data';
import { newStep, placed, type Step, type StepLine } from '@/lib/steps';

import { meant, useDraft } from './draft-store';
import { splitForMe } from './split-for-me';

type Pasted = {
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

/**
 * Reads what you pasted and puts it in place of Salt's guesses; what you typed yourself stays.
 * With steps in it, and none of yours changed, the video is split again by them; otherwise only
 * the ingredients are used. Says what went wrong, or ''.
 */
export async function pasteRecipe(text: string, signal: AbortSignal): Promise<string> {
  const pasted: Pasted = { title: '', description: '', serves: null, steps: [], leftover: [] };
  let end = 'failed';
  try {
    await readRecipe(
      text,
      (line) => {
        if (line.type === 'recipe') Object.assign(pasted, line);
        else if (line.type === 'step')
          pasted.steps.push({ text: line.text, ingredients: line.ingredients.map(meant) });
        else if (line.type === 'leftover') pasted.leftover = line.ingredients.map(meant);
        else end = line.type;
      },
      signal,
    );
  } catch (e) {
    if (!signal.aborted) logEvent('error', 'recipe', errorText(e));
    end = 'failed';
  }
  if (signal.aborted) return '';
  if (end === 'not-recipe') return 'That doesn’t look like a recipe. Check it, or write your own.';
  // Cut short: half a recipe would look like all of it.
  if (end !== 'done') return 'That didn’t go through. Your recipe is still here.';
  place(pasted);
  return '';
}

function place({ title, description, serves, steps, leftover }: Pasted) {
  const d = useDraft.getState();
  const about = {
    title: d.titled ? d.title : title || d.title,
    description: d.described ? d.description : description || d.description,
    serves: serves ?? d.serves,
  };
  if (steps.length && !d.steps.some((s) => s.touched)) {
    useDraft.setState({
      ...{ ...about, leftover, intro: true, auto: 'waiting' },
      steps: [newStep(0), ...steps.map((s) => newStep(null, s))],
    });
    void splitForMe();
    return;
  }
  const rest = [...steps.flatMap((s) => s.ingredients), ...leftover];
  const put = (step: Step): Step => {
    if (step.touched) return step;
    // Where Salt had it, by name, or where the step's words mention it.
    const ingredients = rest.filter(
      (i) =>
        step.ingredients.some((had) => alike(i, had)) ||
        words(i.name).some((w) => words(step.text).includes(w)),
    );
    ingredients.forEach((i) => rest.splice(rest.indexOf(i), 1));
    return { ...step, ingredients };
  };
  const first = d.intro ? placed(d.steps)[0]?.id : undefined;
  const filled = d.steps.map((s) => (s.id === first ? s : put(s)));
  useDraft.setState({ ...about, steps: filled, leftover: rest });
}

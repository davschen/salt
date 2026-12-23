import { errorText, logEvent, mergeWords, splitWords } from '@/data';
import { placed, type Step } from '@/lib/steps';

import { meant, noted, useDraft } from './draft-store';
import { picturesAt, type SmallFrame } from './read-frames';
import { heardIn } from './split-for-me';

/**
 * After you merge two steps or split one, Salt writes them again. What you get at once is the
 * plain join or split; that also stays when Salt can't be reached, or you type the words yourself.
 */

/** The most pictures sent of a step. */
const MOST = 40;

/** Runs `work` with these steps marked as being written. Never throws. */
async function writing(ids: string[], what: string, work: () => Promise<void>) {
  const began = Date.now();
  useDraft.setState((d) => ({ reworking: [...d.reworking, ...ids] }));
  try {
    await work();
    logEvent('info', 'rework', what, { ms: Date.now() - began });
  } catch (e) {
    logEvent('error', 'rework', `${what}: ${errorText(e)}`, { ms: Date.now() - began });
  }
  useDraft.setState((d) => ({ reworking: d.reworking.filter((id) => !ids.includes(id)) }));
}

/** Changes these steps, unless one is gone or its words are no longer these (Undo, or you typed). */
function rewrite(were: Step[], patch: (step: Step, i: number) => Partial<Step>) {
  useDraft.setState((d) => {
    const now = were.map((w) => d.steps.find((s) => s.id === w.id));
    if (now.some((s, i) => !s || s.text !== were[i].text || s.start !== were[i].start)) return {};
    return {
      steps: d.steps.map((s) => {
        const i = were.findIndex((w) => w.id === s.id);
        if (i < 0) return s;
        const { ingredients, text, ...rest } = patch(s, i);
        return {
          ...{ ...s, ...rest },
          ...(text && !s.typed && { text }),
          // As posted, it was read from the words before.
          ...(s.timing?.posted && { timing: { timing: s.timing.timing } }),
          // You changed them meanwhile: they stay.
          ...(ingredients && s.ingredients === were[i].ingredients && { ingredients }),
        };
      }),
    };
  });
}

/** Joins chapter `from` to the one before or after it. Returns what undoes it. */
export function mergeSteps(from: number, into: number): () => void {
  const { steps, intro, leftover, merge } = useDraft.getState();
  const there = placed(steps);
  const [a, b] = [there[Math.min(from, into)], there[Math.max(from, into)]];
  merge(from, into);
  const joined = useDraft.getState().steps.find((s) => s.id === a?.id);
  const undo = () =>
    useDraft.setState((d) => ({ steps, intro, leftover, ...noted(d, { did: 'undo' }) }));
  // An intro has no words of its own, and yours stay as you typed them.
  const plain = intro && Math.min(from, into) === 0;
  if (!joined || !b || plain || joined.typed || !a.text.trim() || !b.text.trim()) return undo;
  void writing([joined.id], 'merged', async () => {
    const text = await mergeWords([a.text, b.text]);
    if (text) rewrite([joined], () => ({ text }));
  });
  return undo;
}

/** Splits the chapter `id`, which ends at `to`, at a moment. Returns what undoes it. */
export function splitStep(id: string, at: number, to: number): () => void {
  const { steps, intro, clip, split } = useDraft.getState();
  split(at);
  const after = placed(useDraft.getState().steps);
  const undo = () => useDraft.setState((d) => ({ steps, intro, ...noted(d, { did: 'undo' }) }));
  const i = after.findIndex((s) => s.id === id);
  const [one, two] = [after[i], after[i + 1]];
  // One you wrote may have taken the place: it has its words.
  if (!clip?.uri || !two || two.start !== at || two.text.trim()) return undo;
  const { uri, duration } = clip;
  void writing([one.id, two.id], 'split', async () => {
    const [frames, cues] = await Promise.all([
      picturesIn(uri, one.start, to),
      heardIn({ uri, duration }),
    ]);
    const halves = await splitWords({
      ...{ frames, from: one.start, at, to, text: one.text },
      cues: cues.filter((c) => c.end > one.start && c.start < to),
      seen: useDraft.getState().looked.filter((s) => s.at >= one.start - 0.05 && s.at < to),
      ingredients: one.ingredients,
      before: after.slice(0, i).flatMap((s) => s.ingredients.map((l) => l.name)),
    });
    if (!halves) return;
    // The intro stays one: only what comes after it is a step.
    const opening = intro && i === 0;
    rewrite([one, two], (_, k) => {
      if (opening && k === 0) return {};
      const { text, kept, added } = halves[k];
      return {
        text,
        ingredients: [...kept.map((n) => one.ingredients[n]), ...added.map(meant)],
        // It pointed at a place in the list.
        says: undefined,
      };
    });
  });
  return undo;
}

/** Pictures of this part: those Salt read, or (a draft opened again) read now. */
async function picturesIn(uri: string, from: number, to: number): Promise<SmallFrame[]> {
  const seen = useDraft.getState().seen.filter((f) => f.time >= from - 0.05 && f.time < to);
  const every = Math.ceil(seen.length / MOST);
  if (seen.length > 1) return seen.filter((_, i) => i % every === 0);
  const count = Math.min(MOST, Math.max(4, Math.ceil(to - from)));
  return picturesAt(
    uri,
    Array.from({ length: count }, (_, i) => from + ((i + 0.5) / count) * (to - from)),
  );
}

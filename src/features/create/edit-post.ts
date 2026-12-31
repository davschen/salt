import {
  errorText,
  getCovers,
  getStoryboard,
  logEvent,
  type Recipe,
  type SavedRecipe,
} from '@/data';
import { chaptersOf, newStep, placed } from '@/lib/steps';

import { homeless, meant, useDraft } from './draft-store';
import { cutOut } from './read-frames';

/** Changing a recipe you've posted, on the screen that makes new ones. */

/** The recipe as it was opened, to tell whether anything has changed. */
let opened = '';
let paid = false;
/** It was for subscribers when it was opened: it can be saved while Stripe has stopped their payouts. */
export const wasPaid = () => paid;

/**
 * Opens a posted recipe of yours in the draft store. Its video streams from Mux; pictures of it
 * come a little later, into `seen`. Salt doesn't split it again.
 */
export function editPost(recipe: Recipe) {
  const { id, title, description, serves, access, intro, chapters, media } = recipe;
  const { coverAt, covers } = recipe;
  const d = useDraft.getState();
  d.start({ uri: media.uri, duration: media.duration });
  useDraft.setState({
    ...{ postId: id, title, description, serves, access, intro, coverAt },
    coverPicks: covers?.length ? covers : undefined,
    coverMine: Boolean(covers && coverAt !== undefined && !covers.includes(coverAt)),
    ...{ titled: true, described: true, served: true, asked: true, auto: 'done', preparing: false },
    // Its timers are what you posted: reading them again waits for new words.
    timingOf: JSON.stringify(chapters.map((c, i) => (intro && i === 0 ? '' : c.text))),
    steps: chapters.map((c) =>
      newStep(c.start, {
        text: c.text,
        ingredients: c.ingredients.map(meant),
        timing: { timing: c.timing ?? null, mine: true, posted: true },
        touched: true,
      }),
    ),
  });
  opened = JSON.stringify(savedPost(true));
  paid = access === 'paid';
  void pictures(id);
  if (!covers?.length) void picks(id);
}

/** A recipe from before it had picks for its thumbnail gets them now. The server keeps them. */
async function picks(id: string) {
  const got = await getCovers(id).catch((e: unknown) => {
    logEvent('error', 'cover', `posted: ${errorText(e)}`);
    return [];
  });
  const d = useDraft.getState();
  if (d.postId !== id) return;
  useDraft.setState(
    got.length ? { coverPicks: got, coverAt: d.coverAt ?? got[0] } : { coverPicks: [] },
  );
}

async function pictures(id: string) {
  const began = Date.now();
  try {
    const board = await getStoryboard(id);
    if (!board) return;
    await cutOut(board, (seen) => useDraft.setState((d) => (d.postId === id ? { seen } : {})));
    logEvent('info', 'edit', `${board.tiles.length} pictures`, { ms: Date.now() - began });
  } catch (e) {
    logEvent('error', 'edit', `pictures: ${errorText(e)}`);
  }
}

/**
 * What Save sends (`useSaveRecipe`). Unchecked amounts stay marked as guesses, or are left out
 * when `estimates` is false.
 */
export function savedPost(estimates: boolean): SavedRecipe {
  const d = useDraft.getState();
  const { postId = '', title, description, access, serves, intro } = d;
  const steps = placed(homeless(d));
  return {
    ...{ id: postId, title, description, access, serves, intro },
    // Only one you chose now: otherwise it stays as it is.
    ...(d.coverChosen && { coverAt: d.coverAt }),
    chapters: chaptersOf(steps, d.clip?.duration ?? 0, intro).map((c, i) => {
      const step = steps[i];
      const opening = intro && i === 0;
      return {
        start: c.start,
        text: opening ? description.trim() || title.trim() : step.text,
        timing: step.timing?.timing ?? null,
        ingredients: opening
          ? []
          : step.ingredients.map(({ qty, unit, name, guess }) =>
              guess && !estimates
                ? { qty: null, unit: '', name }
                : { qty, unit, name, ...(guess && { guess }) },
            ),
      };
    }),
  };
}

/** Whether there's anything to save, for "Save your changes?". */
export const postChanged = () => JSON.stringify(savedPost(true)) !== opened;

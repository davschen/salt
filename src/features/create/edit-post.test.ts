/// <reference types="jest" />
import { ME, type Recipe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';
import { source } from '@/data/source';
import { useDrafts } from '@/lib/drafts';

import { closeDraft, useDraft } from './draft-store';
import { editPost, postChanged, savedPost } from './edit-post';
import { choose } from './thumbnail';

const timing = { label: 'Dough', verb: 'Rest', handsOn: 0, rounds: [{ wait: 600 }], needs: [] };
const post: Recipe = {
  ...SAMPLE_RECIPES[0],
  ...{ id: 'mine', creator: ME, title: 'Buns', description: 'Soft ones', intro: true },
  media: { duration: 30 },
  chapters: [
    { start: 0, text: 'Soft ones', ingredients: [] },
    {
      ...{ start: 5, text: 'Rest the dough.', timing },
      ingredients: [{ qty: 2, unit: 'tbsp', name: 'oil', guess: true }],
    },
    { start: 20, text: 'Bake.', ingredients: [{ qty: 2, unit: '', name: 'eggs' }], timing: null },
  ],
};
const draft = () => useDraft.getState();
const step = (i: number) => draft().steps[i];

beforeEach(() => {
  jest.useFakeTimers();
  SAMPLE_RECIPES.unshift({ ...post });
  editPost(post);
});
afterEach(() => {
  SAMPLE_RECIPES.shift();
  jest.useRealTimers();
});

const settled = async <T>(work: Promise<T>) => {
  const done = work.catch((e: Error) => e);
  await jest.advanceTimersByTimeAsync(1000);
  return done;
};

describe('changing a posted recipe', () => {
  it('opens as it was posted, with nothing to save or split', () => {
    expect(savedPost(true)).toMatchObject({ id: 'mine', chapters: post.chapters });
    expect(postChanged()).toBe(false);
    expect(draft()).toMatchObject({ auto: 'done', asked: true, upload: null });
  });

  it('keeps a guess a guess until it’s checked, or leaves the amount out', () => {
    expect(savedPost(false).chapters[1].ingredients).toEqual([
      { qty: null, unit: '', name: 'oil' },
    ]);
    draft().listIngredients(step(1).id, [{ qty: 1, unit: 'tbsp', name: 'oil' }]);
    expect(postChanged()).toBe(true);
    expect(savedPost(true).chapters[1].ingredients).toEqual([
      { qty: 1, unit: 'tbsp', name: 'oil' },
    ]);
  });

  it('reads a timer again only for the step whose words changed', () => {
    draft().describe(step(2).id, 'Bake for 20 minutes.');
    draft().setRead('new', [null, null, { ...timing, label: 'Buns' }]);
    expect(step(1).timing?.timing).toMatchObject({ label: 'Dough' });
    expect(step(2).timing?.timing).toMatchObject({ label: 'Buns' });
  });

  it('gets picks for its thumbnail, with nothing to save until you choose one', async () => {
    await settled(Promise.resolve());
    expect(draft().coverPicks).toHaveLength(4);
    expect(postChanged()).toBe(false);
    choose(7.8, true);
    expect(savedPost(true).coverAt).toBe(7.8);
    expect(postChanged()).toBe(true);
  });

  it('is never kept as a draft', async () => {
    draft().set({ title: 'Better buns' });
    expect(await closeDraft(ME.id)).toEqual({ kept: false, again: false });
    expect(useDrafts.getState().drafts).toEqual([]);
  });

  it('saves everything but when it was posted, and only your own', async () => {
    draft().set({ title: ' Better buns ', serves: 8 });
    draft().move(step(2).id, 22);
    await settled(source.saveRecipe(savedPost(true)));
    expect(SAMPLE_RECIPES[0]).toMatchObject({
      ...{ title: 'Better buns', serves: 8, postedAt: post.postedAt },
      chapters: [{ start: 0 }, { start: 5 }, { start: 22 }],
    });
    const theirs = SAMPLE_RECIPES.find((r) => r.creator.id !== ME.id)!;
    const { title } = theirs;
    expect(await settled(source.saveRecipe({ ...savedPost(true), id: theirs.id }))).toEqual(
      new Error('Not your recipe'),
    );
    expect(theirs.title).toBe(title);
  });
});

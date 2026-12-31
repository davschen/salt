/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import { useMe } from '@/data';
import type { Chapter, Cook, Recipe } from '@/data';
import { SAMPLE_COOKS, SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { useCookStore } from '@/lib/cooks';
import { Cook as CookMode } from './cook';
import { CookScreen } from './cook-screen';

const originalCooks = JSON.parse(JSON.stringify(SAMPLE_COOKS)) as Record<string, Cook[]>;
const originalCounts = new Map(SAMPLE_RECIPES.map((r) => [r.id, r.cookCount]));
const tempIds: string[] = [];
let nextTempId = 0;

function restoreSampleData() {
  for (const id of Object.keys(SAMPLE_COOKS)) delete SAMPLE_COOKS[id];
  for (const [id, list] of Object.entries(originalCooks)) {
    SAMPLE_COOKS[id] = list.map((cook) => ({ ...cook }));
  }
  for (const recipe of SAMPLE_RECIPES) {
    const count = originalCounts.get(recipe.id);
    if (count !== undefined) recipe.cookCount = count;
  }
}

function removeTempRecipes() {
  for (const id of tempIds.splice(0)) {
    const index = SAMPLE_RECIPES.findIndex((r) => r.id === id);
    if (index >= 0) SAMPLE_RECIPES.splice(index, 1);
    delete SAMPLE_COOKS[id];
  }
}

const baseRecipe = SAMPLE_RECIPES.find((r) => r.id === 'r-gnocchi') as Recipe;

function addTempRecipe(overrides: Partial<Recipe>): Recipe {
  const recipe: Recipe = {
    ...baseRecipe,
    id: `r-test-${nextTempId++}`,
    title: 'Test recipe',
    cookCount: 0,
    intro: false,
    chapters: [],
    ...overrides,
  };
  SAMPLE_RECIPES.push(recipe);
  SAMPLE_COOKS[recipe.id] = [];
  tempIds.push(recipe.id);
  return recipe;
}

const chapter = (
  start: number,
  text: string,
  ingredients: Chapter['ingredients'] = [],
): Chapter => ({
  start,
  text,
  ingredients,
});

const cookCount = (id: string) => SAMPLE_RECIPES.find((r) => r.id === id)?.cookCount ?? -1;
const cooks = (id: string) => SAMPLE_COOKS[id] ?? [];

/** The page after cooking, with photos of others or without. */
const FINISHED = /How did yours\sturn out|Be the first to\sshow yours/;

async function renderCook(id: string) {
  await renderRoutes({ index: () => null, 'cook/[id]': CookScreen }, `/cook/${id}`);
  await startSteps();
}

/** From the Overview, which cook mode opens on, to the steps. */
async function startSteps() {
  await fireEvent.press(await screen.findByRole('button', { name: /^(Go|Back) to (the )?step/ }));
  await screen.findByText(/Step \d+ of \d+/);
}

async function pressNext(step: number, count: number) {
  for (let i = step; i < count; i += 1) {
    await fireEvent.press(screen.getByRole('button', { name: `Finish step ${i}` }));
  }
}

async function cookToFinish(count: number, finish: 'Finish' | 'Skip') {
  await pressNext(1, count);
  await fireEvent.press(screen.getByRole('button', { name: 'Finish cooking' }));
  if (finish === 'Skip') await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
}

async function settle(ms = 1000) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  useCookStore.setState({ cooks: {} });
  resetMe();
  restoreSampleData();
});

afterEach(removeTempRecipes);

describe('Cook', () => {
  it('counts only the steps, leaving the intro out', async () => {
    await renderCook('r-chicken');
    expect(await screen.findByText('Step 1 of 4')).toBeOnTheScreen();
    expect(screen.queryByText(/Salt the thighs/)).toBeNull();
  });

  it('shows the step text and only that step’s ingredients with amounts', async () => {
    await renderCook('r-gnocchi');
    expect(
      screen.getByText(
        'Score and season the belly, dry it on a rack, roast until the skin puffs, then slice thick.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('500 g')).toBeOnTheScreen();
    expect(screen.getByText('Skin-on pork belly')).toBeOnTheScreen();
    expect(screen.getByText('1 tsp')).toBeOnTheScreen();
    expect(screen.getByText('Smoked paprika')).toBeOnTheScreen();
    expect(screen.queryByText('60 ml')).toBeNull();
    expect(screen.queryByText('Cider vinegar')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Finish step 1' }));
    expect(await screen.findByText('Step 2 of 5')).toBeOnTheScreen();
    // The words swap in after a short blur and slide.
    expect(
      await screen.findByText(
        'Chop onion, pepper and tomato, cook down with vinegar and sugar, then blend into a jam.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('60 ml')).toBeOnTheScreen();
    expect(screen.getByText('Cider vinegar')).toBeOnTheScreen();
    expect(screen.queryByText('500 g')).toBeNull();
    expect(screen.queryByText('Smoked paprika')).toBeNull();
  });

  it('keeps Back disabled on step 1 and lets Finish step 1 advance', async () => {
    await renderCook('r-gnocchi');
    expect(screen.getByRole('button', { name: 'Previous step' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Finish step 1' }));
    expect(await screen.findByText('Step 2 of 5')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous step' })).toBeEnabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Previous step' }));
    expect(await screen.findByText('Step 1 of 5')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous step' })).toBeDisabled();
  });

  it('looks through the steps with the arrows, with your place as it was', async () => {
    await renderCook('r-gnocchi');
    const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
    for (let i = 0; i < 3; i += 1) await press(`Finish step ${i + 1}`);
    const place = () => useCookStore.getState().cooks['r-gnocchi'];
    const was = { step: place().step, finished: place().finished };
    let now = 4;
    // Back three, and forward to the last, one you haven't come to yet.
    for (const at of [3, 2, 1, 2, 3, 4, 5]) {
      await press(at < now ? 'Previous step' : 'Next step, to look');
      now = at;
      expect(await screen.findByText(`Step ${at} of 5`)).toBeOnTheScreen();
      expect(place()).toMatchObject(was);
      if (at === 4) expect(screen.queryByRole('button', { name: 'Back to step 4' })).toBeNull();
      else expect(screen.getByRole('button', { name: 'Back to step 4' })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Next step, to look' })).toBeDisabled();
    await press('Back to step 4');
    expect(await screen.findByText('Step 4 of 5')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Finish step 4' })).toBeOnTheScreen();
  });

  it('says Finish cooking on the last step, which opens the finish view', async () => {
    await renderCook('r-gnocchi');
    await pressNext(1, 5);
    expect(await screen.findByText('Step 5 of 5')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Finish step/ })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Finish cooking' }));
    expect(screen.getByText(FINISHED)).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Add your photo' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Skip' })).toBeOnTheScreen();
  });

  it('pauses and plays the video when you tap it', async () => {
    await renderCook('r-gnocchi');
    await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
    const play = screen.getByRole('button', { name: 'Play' });
    await fireEvent.press(play);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
  });

  it('shows where you are in the step', async () => {
    await renderCook('r-gnocchi');
    expect(screen.getByText(/^0:0\d \/ \d+:\d\d$/)).toBeOnTheScreen();
  });

  it('mutes and unmutes from the button on the video', async () => {
    await renderCook('r-gnocchi');
    await fireEvent.press(screen.getByRole('button', { name: 'Mute' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Unmute' }));
    expect(screen.getByRole('button', { name: 'Mute' })).toBeOnTheScreen();
  });

  it('records every cook, counts each person once, and goes back when you skip', async () => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await testRouter.push('/cook/r-gnocchi');
    await startSteps();
    expect(cookCount('r-gnocchi')).toBe(1);

    await cookToFinish(5, 'Skip');
    await waitFor(() => expect(screen).toHavePathname('/'));
    await settle();
    expect(cookCount('r-gnocchi')).toBe(2);
    expect(cooks('r-gnocchi').filter((c) => c.name === 'You')).toHaveLength(1);

    await testRouter.push('/cook/r-gnocchi');
    await startSteps();
    await cookToFinish(5, 'Skip');
    await waitFor(() => expect(screen).toHavePathname('/'));
    await settle();
    expect(cookCount('r-gnocchi')).toBe(2);
    expect(cooks('r-gnocchi').filter((c) => c.name === 'You')).toHaveLength(2);
  });

  it('cooks a paid recipe even without a subscription', async () => {
    await renderCook('r-chicken');
    expect(await screen.findByText('Step 1 of 4')).toBeOnTheScreen();
  });

  it('cooks a paid recipe for a subscriber too', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-kenji'], following: ['c-kenji'] }));
    await renderCook('r-salmon');
    expect(await screen.findByText('Step 1 of 5')).toBeOnTheScreen();
  });

  it('still cooks when signed out', async () => {
    await act(() => useMe.setState({ signedIn: false }));
    await renderCook('r-gnocchi');
    expect(await screen.findByText('Step 1 of 5')).toBeOnTheScreen();
  });
});

describe('Cook accessibility', () => {
  it('labels every pressable on a step and reports Back disabled', async () => {
    await renderCook('r-gnocchi');
    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mute' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous step' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Finish step 1' })).toBeEnabled();
  });

  it('labels every pressable on the finish view', async () => {
    await renderCook('r-gnocchi');
    await cookToFinish(5, 'Finish');
    await screen.findByText(FINISHED);
    expectAccessiblePressables();
    expect(screen.getAllByRole('button', { name: 'Add your photo' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Skip' })).toBeOnTheScreen();
  });
});

describe('Cook edge cases', () => {
  it('counts every chapter when a recipe has no intro', async () => {
    const recipe = addTempRecipe({
      intro: false,
      chapters: [chapter(0, 'First thing.'), chapter(10, 'Second thing.')],
    });
    await renderCook(recipe.id);
    expect(await screen.findByText('Step 1 of 2')).toBeOnTheScreen();
    expect(screen.getByText('First thing.')).toBeOnTheScreen();
  });

  it('uses singular copy and Finish cooking straight away for a one-step recipe', async () => {
    const recipe = addTempRecipe({ intro: false, chapters: [chapter(0, 'Only step.')] });
    await renderCook(recipe.id);
    expect(await screen.findByText('Step 1 of 1')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Finish step/ })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Finish cooking' }));
    expect(screen.getByText(FINISHED)).toBeOnTheScreen();
  });

  it('shows long step text and long ingredient names', async () => {
    const longText =
      'Fold the very long list of ingredients together gently, then let everything rest until the flavours settle and the dish is ready to serve to everyone at the table.';
    const longName = 'Extra long slow roasted heirloom tomato and basil mixture';
    const recipe = addTempRecipe({
      title: 'A very long recipe title that would never fit on one line',
      chapters: [chapter(0, longText, [{ qty: 1234, unit: 'g', name: longName }])],
    });
    await renderCook(recipe.id);
    expect(screen.getByText(longText)).toBeOnTheScreen();
    expect(screen.getByText(longName)).toBeOnTheScreen();
    expect(screen.getByText('1234 g')).toBeOnTheScreen();
  });

  it('records the first cook on a recipe with no cooks yet', async () => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await testRouter.push('/cook/r-dal');
    await startSteps();
    expect(cookCount('r-dal')).toBe(0);

    await cookToFinish(4, 'Skip');
    await waitFor(() => expect(screen).toHavePathname('/'));
    await settle();
    expect(cookCount('r-dal')).toBe(1);
  });

  it('stays usable for a recipe with only an intro and no steps', async () => {
    const recipe = addTempRecipe({ intro: true, chapters: [chapter(0, 'The whole recipe.')] });
    await renderRoutes(
      { index: () => null, 'cook/[id]': () => <CookMode onClose={() => {}} recipe={recipe} /> },
      `/cook/${recipe.id}`,
    );
    await startSteps();
    expect(await screen.findByText('Step 1 of 1')).toBeOnTheScreen();
  });
});

describe('Watching a step', () => {
  afterEach(() => jest.useRealTimers());
  const shortSteps = () =>
    addTempRecipe({
      chapters: [chapter(0, 'One.'), chapter(4, 'Two.'), chapter(8, 'Three.')],
      media: { duration: 12 },
    });
  const next = () => fireEvent.press(screen.getByRole('button', { name: /^Finish step/ }));

  it('plays twice, then waits for you, with the sound as you left it', async () => {
    jest.useFakeTimers();
    await renderCook(shortSteps().id);
    for (let i = 0; i < 70; i += 1) await settle(100);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
    for (let i = 0; i < 20; i += 1) await settle(100);
    expect(screen.getByRole('button', { name: 'Play' })).toBeOnTheScreen();
    expect(screen.getByText('0:00 / 0:04')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mute' })).toBeOnTheScreen();
    await next();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
    // Back before the crossfade ends: that step had stopped, and plays again.
    await fireEvent.press(screen.getByRole('button', { name: 'Previous step' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
  });

  it('stays off on new steps when you muted it yourself', async () => {
    await renderCook(shortSteps().id);
    await fireEvent.press(screen.getByRole('button', { name: 'Mute' }));
    await next();
    expect(screen.getByRole('button', { name: 'Unmute' })).toBeOnTheScreen();
  });
});

describe('Overview', () => {
  const openOverview = async (id = 'r-gnocchi') => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen }, `/cook/${id}`);
    await screen.findByText('Serves');
  };
  const button = (name: string | RegExp) => screen.getByRole('button', { name });
  const saved = () => useCookStore.getState().cooks['r-gnocchi'];

  it('opens with the intro, silent until tapped, and every step', async () => {
    await openOverview();
    expect(button('Go to step 1')).toBeOnTheScreen();
    await fireEvent.press(button('Play the intro with sound'));
    expect(button('Mute the intro')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Step \d/)).toHaveLength(5);
    expect(screen.queryByRole('button', { name: 'Stop cooking' })).toBeNull();
    // Only the button at the bottom starts.
    expect(screen.queryByRole('button', { name: /^Step \d/ })).toBeNull();
    // Looking isn't cooking.
    expect(saved()).toBeUndefined();
    expectAccessiblePressables();
  });

  it('opens a recipe without an intro on its still', async () => {
    const recipe = addTempRecipe({ chapters: [chapter(0, 'One.'), chapter(5, 'Two.')] });
    await openOverview(recipe.id);
    expect(screen.queryByRole('button', { name: /the intro/ })).toBeNull();
    expect(screen.getAllByLabelText(/^Step \d/)).toHaveLength(2);
  });

  it('lists every ingredient, the intro’s included, scaled by servings', async () => {
    const recipe = addTempRecipe({
      intro: true,
      serves: 2,
      chapters: [
        chapter(0, 'All of it.', [{ qty: 100, unit: 'g', name: 'flour' }]),
        chapter(5, 'Mix.', [{ qty: 1, unit: '', name: 'egg' }]),
      ],
    });
    await openOverview(recipe.id);
    expect(screen.queryByText('flour')).toBeNull();
    await fireEvent.press(button('2 ingredients'));
    expect(screen.getByText('100 g')).toBeOnTheScreen();
    await fireEvent.press(button('More servings'));
    await fireEvent.press(button('More servings'));
    expect(screen.getByText('200 g')).toBeOnTheScreen();
    for (let i = 0; i < 5; i += 1) await fireEvent.press(button('Fewer servings'));
    expect(button('Fewer servings')).toBeDisabled();
  });

  it('only shows a tapped step: your place stays, with finished steps ticked', async () => {
    await openOverview();
    for (let i = 0; i < baseRecipe.serves; i += 1) await fireEvent.press(button('More servings'));
    await fireEvent.press(button('Go to step 1'));
    // The servings set there reach the steps.
    expect(screen.getByText('1000 g')).toBeOnTheScreen();
    await fireEvent.press(button('Finish step 1'));
    await fireEvent.press(button('Overview'));
    expect(button(/^Step 1, done/)).toBeOnTheScreen();
    expect(button(/^Step 2\. /)).toBeSelected();
    expect(screen.queryByRole('button', { name: /the intro/ })).toBeNull();
    await fireEvent.press(button(/^Step 4/));
    expect(await screen.findByText('Step 4 of 5')).toBeOnTheScreen();
    expect(saved()?.step).toBe(2);
    // The big button goes back to your own.
    await fireEvent.press(button('Overview'));
    expect(button(/^Step 2\. /)).toBeSelected();
    await fireEvent.press(button(/^Step 4/));
    await fireEvent.press(button('Back to step 2'));
    expect(await screen.findByText('Step 2 of 5')).toBeOnTheScreen();
  });

  it('goes back into its button, and the step under it stands still meanwhile', async () => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await testRouter.push('/cook/r-gnocchi');
    // Its first page closes cook mode: there's no step behind it.
    expect(await screen.findByRole('button', { name: 'Close' })).toBeOnTheScreen();
    await startSteps();
    await fireEvent.press(button('Overview'));
    // Nothing of the step is there to use.
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    // Both the arrow at the top and the button at the bottom go back, and cook mode stays.
    for (const which of [0, 1]) {
      await fireEvent.press(screen.getAllByRole('button', { name: 'Back to step 1' })[which]);
      expect(button('Pause')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Back to step 1' })).toBeNull();
      expect(screen).toHavePathname('/cook/r-gnocchi');
      await fireEvent.press(button('Overview'));
    }
  });

  it('is on the same step three days later, with its servings and repeats', async () => {
    const cook = { step: 3, rounds: { 3: 2 }, serves: 6, finished: [1, 2], timers: [] };
    const at = Date.now() - 72 * 3_600_000;
    useCookStore.setState({ cooks: { 'r-gnocchi': { ...cook, readyAt: null, at } } });
    await openOverview();
    expect(screen.getByText('6')).toBeOnTheScreen();
    await fireEvent.press(button('Back to step 3'));
    expect(await screen.findByText('Step 3 of 5')).toBeOnTheScreen();
    expect(saved()).toMatchObject(cook);
  });

  it('starts over in place, and Stop cooking leaves; Undo brings either back', async () => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await testRouter.push('/cook/r-gnocchi');
    await startSteps();
    await fireEvent.press(button('Overview'));
    await fireEvent.press(button('Start over'));
    expect(saved()).toBeUndefined();
    await fireEvent.press(button('Undo'));
    expect(saved()).toBeDefined();
    await fireEvent.press(button('Start over'));

    await fireEvent.press(button('Go to step 1'));
    await fireEvent.press(button('Overview'));
    await fireEvent.press(button('Stop cooking'));
    expect(saved()).toBeUndefined();
    await waitFor(() => expect(screen).toHavePathname('/'));
  });

  it('ends the cook only on Post or Skip: Done can go back to the steps', async () => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await testRouter.push('/cook/r-gnocchi');
    await startSteps();
    await cookToFinish(5, 'Finish');
    expect(saved().finished).toHaveLength(5);
    await fireEvent.press(button('Back to steps'));
    expect(await screen.findByText('Step 5 of 5')).toBeOnTheScreen();
    await fireEvent.press(button('Finish cooking'));
    await fireEvent.press(button('Skip'));
    expect(useCookStore.getState().cooks).toEqual({});
  });
});

/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { testRouter } from 'expo-router/testing-library';

import { useMe } from '@/data';
import type { Chapter, Cook, Recipe } from '@/data';
import { SAMPLE_COOKS, SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { useCooks } from '@/lib/cooks';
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

async function renderCook(id: string) {
  await renderRoutes({ index: () => null, 'cook/[id]': CookScreen }, `/cook/${id}`);
  await screen.findByText(/Step \d+ of \d+/);
}

async function pressNext(step: number, count: number) {
  for (let i = step; i < count; i += 1) {
    await fireEvent.press(screen.getByRole('button', { name: 'Next step' }));
  }
}

async function cookToFinish(count: number, finish: 'Done' | 'Skip') {
  await pressNext(1, count);
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  if (finish === 'Skip') await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
}

async function settle(ms = 1000) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  useCooks.setState({ cooks: {} });
  resetMe();
  restoreSampleData();
});

afterEach(removeTempRecipes);

describe('Cook', () => {
  it('counts only the steps, leaving the intro out', async () => {
    await renderCook('r-chicken');
    expect(screen.getByText('Step 1 of 4')).toBeOnTheScreen();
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
    expect(screen.getByText('skin-on pork belly')).toBeOnTheScreen();
    expect(screen.getByText('1 tsp')).toBeOnTheScreen();
    expect(screen.getByText('smoked paprika')).toBeOnTheScreen();
    expect(screen.queryByText('60 ml')).toBeNull();
    expect(screen.queryByText('cider vinegar')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByText('Step 2 of 5')).toBeOnTheScreen();
    // The words swap in after a short blur and slide.
    expect(
      await screen.findByText(
        'Chop onion, pepper and tomato, cook down with vinegar and sugar, then blend into a jam.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('60 ml')).toBeOnTheScreen();
    expect(screen.getByText('cider vinegar')).toBeOnTheScreen();
    expect(screen.queryByText('500 g')).toBeNull();
    expect(screen.queryByText('smoked paprika')).toBeNull();
  });

  it('keeps Back disabled on step 1 and lets Next step advance', async () => {
    await renderCook('r-gnocchi');
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByText('Step 2 of 5')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Step 1 of 5')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
  });

  it('shows Done on the last step, and Done opens the finish view', async () => {
    await renderCook('r-gnocchi');
    await pressNext(1, 5);
    expect(screen.getByText('Step 5 of 5')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Next step' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Nice.')).toBeOnTheScreen();
    expect(screen.getByText(/Add a photo of what you made/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add a photo' })).toBeOnTheScreen();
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

  it('records a cook once per person and goes back when you skip', async () => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await testRouter.push('/cook/r-gnocchi');
    await screen.findByText('Step 1 of 5');
    expect(cookCount('r-gnocchi')).toBe(1);

    await cookToFinish(5, 'Skip');
    expect(screen).toHavePathname('/');
    await settle();
    expect(cookCount('r-gnocchi')).toBe(2);
    expect(cooks('r-gnocchi').filter((c) => c.name === 'You')).toHaveLength(1);

    await testRouter.push('/cook/r-gnocchi');
    await screen.findByText('Step 1 of 5');
    await cookToFinish(5, 'Skip');
    expect(screen).toHavePathname('/');
    await settle();
    expect(cookCount('r-gnocchi')).toBe(2);
    expect(cooks('r-gnocchi').filter((c) => c.name === 'You')).toHaveLength(1);
  });

  it('cooks a paid recipe even without a subscription', async () => {
    await renderCook('r-chicken');
    expect(screen.getByText('Step 1 of 4')).toBeOnTheScreen();
  });

  it('cooks a paid recipe for a subscriber too', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-kenji'], following: ['c-kenji'] }));
    await renderCook('r-salmon');
    expect(screen.getByText('Step 1 of 5')).toBeOnTheScreen();
  });

  it('still cooks when signed out', async () => {
    await act(() => useMe.setState({ signedIn: false }));
    await renderCook('r-gnocchi');
    expect(screen.getByText('Step 1 of 5')).toBeOnTheScreen();
  });
});

describe('Cook accessibility', () => {
  it('labels every pressable on a step and reports Back disabled', async () => {
    await renderCook('r-gnocchi');
    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mute' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next step' })).toBeEnabled();
  });

  it('labels every pressable on the finish view', async () => {
    await renderCook('r-gnocchi');
    await cookToFinish(5, 'Done');
    await screen.findByText('Nice.');
    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Add a photo' })).toBeOnTheScreen();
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
    expect(screen.getByText('Step 1 of 2')).toBeOnTheScreen();
    expect(screen.getByText('First thing.')).toBeOnTheScreen();
  });

  it('uses singular copy and Done straight away for a one-step recipe', async () => {
    const recipe = addTempRecipe({ intro: false, chapters: [chapter(0, 'Only step.')] });
    await renderCook(recipe.id);
    expect(screen.getByText('Step 1 of 1')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Next step' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Nice.')).toBeOnTheScreen();
  });

  it('shows long step text and long ingredient names', async () => {
    const longText =
      'Fold the very long list of ingredients together gently, then let everything rest until the flavours settle and the dish is ready to serve to everyone at the table.';
    const longName = 'extra long slow roasted heirloom tomato and basil mixture';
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
    await screen.findByText('Step 1 of 4');
    expect(cookCount('r-dal')).toBe(0);

    await cookToFinish(4, 'Skip');
    expect(screen).toHavePathname('/');
    await settle();
    expect(cookCount('r-dal')).toBe(1);
  });

  it('stays usable for a recipe with only an intro and no steps', async () => {
    const recipe = addTempRecipe({ intro: true, chapters: [chapter(0, 'The whole recipe.')] });
    await renderRoutes(
      { index: () => null, 'cook/[id]': () => <CookMode recipe={recipe} /> },
      `/cook/${recipe.id}`,
    );
    expect(screen.getByText('Step 1 of 1')).toBeOnTheScreen();
  });
});

describe('Sound', () => {
  afterEach(() => jest.useRealTimers());
  const shortSteps = () =>
    addTempRecipe({
      chapters: [chapter(0, 'One.'), chapter(4, 'Two.'), chapter(8, 'Three.')],
      media: { duration: 12, hue: 0 },
    });
  const next = () => fireEvent.press(screen.getByRole('button', { name: 'Next step' }));

  it('goes off after two plays, and each new step brings it back', async () => {
    jest.useFakeTimers();
    await renderCook(shortSteps().id);
    expect(screen.getByRole('button', { name: 'Mute' })).toBeOnTheScreen();
    for (let i = 0; i < 90; i += 1) await settle(100);
    expect(screen.getByRole('button', { name: 'Unmute' })).toBeOnTheScreen();
    await next();
    expect(screen.getByRole('button', { name: 'Mute' })).toBeOnTheScreen();
    // Back before the crossfade ends: that step already played twice, and is heard again.
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Mute' })).toBeOnTheScreen();
  });

  it('stays off on new steps when you muted it yourself', async () => {
    await renderCook(shortSteps().id);
    await fireEvent.press(screen.getByRole('button', { name: 'Mute' }));
    await next();
    expect(screen.getByRole('button', { name: 'Unmute' })).toBeOnTheScreen();
  });
});

describe('Picking up where you left off', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  beforeEach(() => alert.mockClear());
  const answer = async (text: string) => {
    const button = alert.mock.calls[0][2]?.find((b) => b.text === text);
    await act(async () => button?.onPress?.());
  };
  const open = async () => {
    await testRouter.push('/cook/r-gnocchi');
    await screen.findByText(/Step \d+ of \d+/);
  };
  const closeAtStep3 = async () => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await open();
    expect(alert).not.toHaveBeenCalled();
    await pressNext(1, 3);
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  };

  it('offers the step you closed on, and resumes there', async () => {
    await closeAtStep3();
    await open();
    expect(alert).toHaveBeenCalledWith('Pick up at step 3?', expect.any(String), expect.any(Array));
    expect(screen.getByRole('button', { name: 'Play' })).toBeOnTheScreen();
    await answer('Resume');
    expect(screen.getByText('Step 3 of 5')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
  });

  it('starts over when you ask, and forgets the place', async () => {
    await closeAtStep3();
    await open();
    await answer('Start over');
    expect(screen.getByText('Step 1 of 5')).toBeOnTheScreen();
    expect(useCooks.getState().cooks['r-gnocchi']).toMatchObject({ step: 1, finished: [] });
  });

  it('ends the cook only on Add a photo or Skip: Done can go back to the steps', async () => {
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await open();
    await cookToFinish(5, 'Done');
    expect(useCooks.getState().cooks['r-gnocchi'].finished).toHaveLength(5);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to steps' }));
    expect(screen.getByText('Step 5 of 5')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(useCooks.getState().cooks).toEqual({});
  });

  it('is still there three days later, with its servings and repeats', async () => {
    const cook = { step: 3, rounds: { 3: 2 }, serves: 6, finished: [1, 2], timers: [] };
    useCooks.setState({
      cooks: { 'r-gnocchi': { ...cook, readyAt: null, at: Date.now() - 72 * 3_600_000 } },
    });
    await renderCook('r-gnocchi');
    expect(screen.getByText('Step 3 of 5')).toBeOnTheScreen();
    expect(useCooks.getState().cooks['r-gnocchi']).toMatchObject(cook);
  });
});

describe('Full recipe in cook mode', () => {
  const openRecipe = async (id: string) => {
    await renderCook(id);
    await fireEvent.press(screen.getByRole('button', { name: 'Full recipe' }));
    await screen.findByText('Ingredients');
  };

  it('shows every ingredient and step, with the current step selected', async () => {
    await openRecipe('r-gnocchi');
    expect(screen.getByText('Steps')).toBeOnTheScreen();
    expect(screen.getByText('cider vinegar')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Go to Step 1' })).toBeSelected();
    expectAccessiblePressables();
  });

  it('jumps to a step picked from the list', async () => {
    await openRecipe('r-gnocchi');
    await fireEvent.press(screen.getByRole('button', { name: 'Go to Step 3' }));
    expect(screen.getByText('Step 3 of 5')).toBeOnTheScreen();
  });

  it('scales the amounts on the steps too, and keeps them when you resume', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderRoutes({ index: () => null, 'cook/[id]': CookScreen });
    await testRouter.push('/cook/r-gnocchi');
    expect(await screen.findByText('500 g')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Full recipe' }));
    const more = await screen.findByRole('button', { name: 'More servings' });
    for (let i = 0; i < baseRecipe.serves; i += 1) await fireEvent.press(more);
    // On the step behind the sheet, and in the sheet's own list.
    expect(screen.getAllByText('1000 g')).toHaveLength(2);
    expect(screen.queryByText('500 g')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Go to Step 2' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await testRouter.push('/cook/r-gnocchi');
    expect((await screen.findAllByText('120 ml')).length).toBeGreaterThan(0);
    expect(alert).toHaveBeenCalledWith(
      'Pick up at step 2?',
      `You stopped there last time, cooking for ${baseRecipe.serves * 2}.`,
      expect.any(Array),
    );
    // Starting over goes back to the recipe's own amounts.
    await act(async () => alert.mock.calls.at(-1)?.[2]?.[0].onPress?.());
    expect(await screen.findByText('500 g')).toBeOnTheScreen();
  });

  it('scales amounts with servings and stops at one', async () => {
    await openRecipe('r-cake');
    expect(screen.getByText('10')).toBeOnTheScreen();
    const more = screen.getByRole('button', { name: 'More servings' });
    for (let i = 0; i < 10; i += 1) await fireEvent.press(more);
    expect(screen.getAllByText('2 tsp').length).toBeGreaterThan(0);
    const fewer = screen.getByRole('button', { name: 'Fewer servings' });
    for (let i = 0; i < 20; i += 1) await fireEvent.press(fewer);
    expect(screen.getByRole('button', { name: 'Fewer servings' })).toBeDisabled();
  });
});

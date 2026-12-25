/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Text } from 'react-native';

import { useCalendarFlow } from '@/lib/calendar-flow';
import { barCook } from '@/lib/cook-bar';
import { useStarts } from '@/lib/starts';
import { useCookStore, type Cooking, type CookTimer } from '@/lib/cooks';
import { SAMPLE_RECIPES } from '@/data/sample';

import { renderRoutes, resetMe } from '../../../test/render';
import { barLine, ContinueBar } from './continue-bar';
import { CookScreen } from './cook-screen';

const MIN = 60_000;
const HOUR = 60 * MIN;
const NOW = new Date(2026, 11, 22, 15, 0).getTime();
const ID = 'r-focaccia';
const recipe = SAMPLE_RECIPES.find((r) => r.id === ID)!;

const cook = (of: Partial<Cooking> = {}): Cooking => ({
  ...{ step: 3, rounds: {}, serves: 8, finished: [], timers: [], readyAt: null, at: NOW },
  ...of,
});
const timer = (step: number, ms: number, round = 0): CookTimer => ({
  ...{ id: `${step}`, step, round, label: 'Dough', total: ms, endsAt: NOW + ms },
  notice: { title: '', body: '' },
});

describe('which cook to continue', () => {
  it('comes up in the last hour before something planned should start', () => {
    const start = {
      ...{ recipeId: 'a', readyAt: NOW + 9 * HOUR, step: 1, at: NOW + 2 * HOUR },
      ...{ title: 'Time to start', body: '' },
    };
    expect(barCook({}, NOW, [start])).toBeNull();
    expect(barCook({}, NOW + HOUR, [start])).toMatchObject({
      recipeId: 'a',
      reminder: { step: 1 },
    });
    // You're at it.
    const begun = cook({ finished: [1], readyAt: start.readyAt, at: 0 });
    expect(barCook({ a: begun }, NOW + HOUR, [start])).toBeNull();
  });

  it('none before one has started, or three hours after it was last open', () => {
    expect(barCook({ a: cook({ step: null }) }, NOW)).toBeNull();
    expect(barCook({ a: cook() }, NOW + 2.9 * HOUR)?.recipeId).toBe('a');
    expect(barCook({ a: cook() }, NOW + 3 * HOUR)).toBeNull();
  });

  it('the soonest timer comes before the cook last open', () => {
    const cooks = {
      a: cook({ at: NOW }),
      b: cook({ at: NOW - HOUR, timers: [timer(1, 50 * MIN)] }),
      c: cook({ at: NOW - HOUR, timers: [timer(1, 20 * MIN)] }),
    };
    expect(barCook(cooks, NOW)?.recipeId).toBe('c');
  });

  it('a long wait shows again for its last hour, however long ago it was open', () => {
    const cooks = { a: cook({ timers: [timer(1, 14 * HOUR)] }) };
    expect(barCook(cooks, NOW + HOUR)?.timer).toBeUndefined();
    expect(barCook(cooks, NOW + 5 * HOUR)).toBeNull();
    expect(barCook(cooks, NOW + 13.5 * HOUR)?.timer).toBeDefined();
  });
});

it('says the step, the time left, or what it’s time for', () => {
  const line = (of: Partial<Cooking>, t?: CookTimer) =>
    barLine({ recipeId: ID, cook: cook(of), timer: t }, recipe, NOW);
  expect(line({ step: 3 })).toBe('Step 3 of 6');
  expect(line({}, timer(1, 4 * MIN + 10_000))).toBe('Rest 4:10');
  expect(line({}, timer(2, 0, 1))).toBe('Time to fold');
  expect(line({}, timer(1, 0))).toBe('Time to fold');
  const reminder = { step: 1, at: NOW + 10 * MIN, title: 'Time to start', body: '' };
  const due = (now: number) =>
    barLine({ recipeId: ID, cook: cook({ step: null }), reminder }, recipe, now);
  expect(due(NOW)).toBe('Start by 3:10 PM');
  expect(due(NOW + 11 * MIN)).toBe('Time to start');
});

it('goes back to the step in one tap, and gives way to the subscribe bar', async () => {
  resetMe();
  const Home = () => (
    <>
      <Text>Home</Text>
      <ContinueBar />
    </>
  );
  useCookStore.setState({ cooks: { [ID]: cook({ at: Date.now() }) } });
  await renderRoutes({ index: Home, 'cook/[id]': CookScreen }, '/');
  const name = 'Continue cooking Same-day focaccia. Step 3 of 6';
  await screen.findByRole('button', { name });
  await act(async () => useCalendarFlow.getState().showLocked(recipe.creator));
  await waitFor(() => expect(screen.queryByRole('button', { name })).toBeNull());
  await act(async () => useCalendarFlow.getState().hideLocked());
  await fireEvent.press(await screen.findByRole('button', { name }));
  expect(await screen.findByText('Step 3 of 6')).toBeTruthy();
});

const Home = () => (
  <>
    <Text>Home</Text>
    <ContinueBar />
  </>
);

it('opens once, however often it is tapped', async () => {
  resetMe();
  useCookStore.setState({ cooks: { [ID]: cook({ at: Date.now() }) } });
  await renderRoutes({ index: Home, 'cook/[id]': CookScreen }, '/');
  const bar = await screen.findByRole('button', { name: /^Continue cooking/ });
  const press = bar.props.onClick as (e: object) => void;
  await act(async () => {
    press({});
    press({});
  });
  await screen.findByText('Step 3 of 6');
  expect(router.canGoBack()).toBe(true);
  await act(async () => router.back());
  expect(router.canGoBack()).toBe(false);
});

it('opens what is planned and not begun on its Overview, and begins nothing', async () => {
  resetMe();
  const at = Date.now() + 10 * MIN;
  const start = {
    recipeId: ID,
    readyAt: at + 7 * HOUR,
    step: 1,
    at,
    title: 'Time to start',
    body: '',
  };
  useCookStore.setState({ cooks: {} });
  useStarts.setState({ starts: [start] });
  await renderRoutes({ index: Home, 'cook/[id]': CookScreen }, '/');
  await fireEvent.press(await screen.findByRole('button', { name: /Start by/ }));
  expect(await screen.findByRole('button', { name: 'Start now' })).toBeOnTheScreen();
  expect(useCookStore.getState().cooks[ID]?.step ?? null).toBeNull();
  useStarts.setState({ starts: [] });
});

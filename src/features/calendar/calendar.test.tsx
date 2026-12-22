import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { addDays, dayNumber, shortDate, today, useMe, type Meal, type Recipe } from '@/data';
import { addToCalendar, useCalendarFlow } from '@/lib/calendar-flow';
import { SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { CalendarFlow } from './calendar-flow';
import { CalendarScreen } from './calendar-screen';
import type { Planned } from './entries';
import { arrange, groceries, move, useTicks } from './grocery';

const recipe = (id: string) => SAMPLE_RECIPES.find((r) => r.id === id)!;
const now = today();
const entry = (id: string, recipeId: string, day: string | null, meal: Meal = 'dinner') => ({
  id,
  recipeId,
  day,
  meal,
  createdAt: `2026-12-0${id.length}`,
});

beforeEach(async () => {
  await act(async () => {
    resetMe();
    useCalendarFlow.setState({ entryId: null, drawer: false, locked: null, lapsed: false });
    useTicks.setState({ ticked: [], order: [] });
  });
});

describe('Add drawer', () => {
  it('adds to Anytime, then a tap plans a day, another moves it, the same one sends it back', async () => {
    await renderRoutes({ index: CalendarFlow });
    await act(async () => {
      addToCalendar(recipe('r-gnocchi'));
    });
    expect(await screen.findByText('Saved to Anytime')).toBeOnTheScreen();
    expectAccessiblePressables();

    const id = useMe.getState().calendar[0].id;
    const tomorrow = addDays(now, 1);
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${shortDate(now)}`) }));
    expect(useMe.getState().calendar[0]).toMatchObject({ id, day: now, meal: 'dinner' });
    expect(screen.getByText(`Dinner · ${shortDate(now)}`)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Lunch' }));
    expect(useMe.getState().calendar[0].meal).toBe('lunch');

    // Tomorrow may be in next week's page: it's drawn either way (the strip holds every week).
    await fireEvent.press(
      screen.getByRole('button', { name: new RegExp(`^${shortDate(tomorrow)}`) }),
    );
    expect(useMe.getState().calendar[0].day).toBe(tomorrow);
    await fireEvent.press(
      screen.getByRole('button', { name: new RegExp(`^${shortDate(tomorrow)}`) }),
    );
    expect(useMe.getState().calendar[0].day).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(useCalendarFlow.getState().drawer).toBe(false);
  });

  it('opens where a recipe already is instead of adding it again', async () => {
    useMe.setState({ calendar: [entry('e1', 'r-gnocchi', now)] });
    await renderRoutes({ index: CalendarFlow });
    await act(async () => {
      addToCalendar(recipe('r-gnocchi'));
    });
    expect(useMe.getState().calendar).toHaveLength(1);
    expect(useCalendarFlow.getState().entryId).toBe('e1');
  });

  it('asks to subscribe first for a paid recipe', async () => {
    await renderRoutes({ index: CalendarFlow });
    await act(async () => {
      expect(addToCalendar(recipe('r-chicken'))).toBe('locked');
    });
    expect(
      screen.getByText(
        `Subscribe to ${recipe('r-chicken').creator.name} to add this to your calendar`,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Subscribe' })).toBeOnTheScreen();
    expect(useMe.getState().calendar).toEqual([]);
  });
});

describe('Calendar tab', () => {
  it('shows planned days, the Anytime row and the grocery list', async () => {
    useMe.setState({
      calendar: [
        entry('e1', 'r-gnocchi', now),
        entry('e22', 'r-corn', addDays(now, 1), 'lunch'),
        entry('e333', 'r-dal', null),
      ],
    });
    await renderRoutes({ index: CalendarScreen });
    expect(await screen.findByText('2 planned · 1 anytime')).toBeOnTheScreen();
    expect(
      await screen.findByRole('button', {
        name: `Pork belly egg biscuit. Dinner, ${shortDate(now)}`,
      }),
    ).toBeOnTheScreen();
    // Anytime starts collapsed.
    expect(screen.queryByRole('button', { name: 'No-water keema curry. Anytime' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Anytime, 1' }));
    expect(screen.getByRole('button', { name: 'No-water keema curry. Anytime' })).toBeOnTheScreen();
    expect(screen.getByText('Grocery list')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Next 3 days' })).toBeChecked();
    expectAccessiblePressables();

    // Ticking a line strikes it through, then it sinks, ticked, to the bottom.
    const lines = screen.getAllByRole('checkbox');
    expect(lines.length).toBeGreaterThan(1);
    await fireEvent.press(lines[0]);
    await waitFor(() => expect(useTicks.getState().ticked).toHaveLength(1));
    expect(screen.getAllByRole('checkbox').at(-1)).toBeChecked();
  });

  it('opens a day from the month view in the week view', async () => {
    useMe.setState({ calendar: [entry('e1', 'r-gnocchi', now)] });
    await renderRoutes({ index: CalendarScreen });
    await screen.findByRole('button', { name: /^Pork belly egg biscuit/ });
    await fireEvent.press(screen.getByRole('radio', { name: 'Month' }));
    console.log(
      'DBG',
      screen
        .getAllByRole('button')
        .map((b) => b.props.accessibilityLabel)
        .filter((l) => /planned|December 2/.test(l ?? ''))
        .join(' | '),
    );
    const day = screen.getByRole('button', { name: new RegExp(` ${dayNumber(now)}, 1 planned$`) });
    await fireEvent.press(day);
    expect(screen.getByRole('radio', { name: 'Week' })).toBeChecked();
  });

  it('opens a Substack-linked fan’s paid entries without the subscriber look', async () => {
    const chicken = recipe('r-chicken');
    useMe.setState({
      linked: { [chicken.creator.id]: '2999-01-01T00:00:00Z' },
      calendar: [entry('e1', 'r-chicken', now)],
    });
    await renderRoutes({ index: CalendarScreen });
    const card = await screen.findByRole('button', { name: new RegExp(`^${chicken.title}`) });
    expect(card.props.accessibilityLabel).not.toMatch(/Subscriber recipe|Locked/);
  });

  it('points to Home when nothing is planned', async () => {
    await renderRoutes({ index: CalendarScreen });
    expect(await screen.findByText('Nothing planned yet')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Find recipes' })).toBeOnTheScreen();
    expect(screen.getByText(/Nothing planned for the next 3 days/)).toBeOnTheScreen();
  });
});

describe('groceries', () => {
  const r = (id: string, access: Recipe['access'], lines: [number | null, string, string][]) =>
    ({
      id,
      title: id,
      access,
      chapters: [
        {
          start: 0,
          text: '',
          ingredients: lines.map(([qty, unit, name]) => ({ qty, unit, name })),
        },
      ],
    }) as unknown as Recipe;
  const plan = (rec: Recipe, day: string | null, locked = false): Planned =>
    ({
      id: `${rec.id}-${day}`,
      recipeId: rec.id,
      day,
      meal: 'dinner',
      createdAt: '',
      recipe: rec,
      locked,
      subscriber: false,
    }) as Planned;

  it('adds up the same ingredient in the same unit and keeps the rest under their recipes', () => {
    const a = r('a', 'free', [
      [2, 'cup', 'Flour'],
      [1, 'tsp', 'salt'],
    ]);
    const b = r('b', 'free', [
      [1, 'cup', 'flour'],
      [5, 'g', 'salt'],
      [null, '', 'Pepper'],
    ]);
    const items = groceries([plan(a, now), plan(b, addDays(now, 2))], now, 3);
    expect(items.map((i) => [i.name, i.qty, i.unit, i.recipes.map((x) => x.id)])).toEqual([
      ['Flour', 3, 'cup', ['a', 'b']],
      ['salt', 1, 'tsp', ['a']],
      ['salt', 5, 'g', ['b']],
      ['Pepper', null, '', ['b']],
    ]);
  });

  it('leaves out Anytime, locked and out-of-window entries', () => {
    const a = r('a', 'free', [[1, '', 'egg']]);
    const items = groceries(
      [plan(a, null), plan(a, now, true), plan(a, addDays(now, 3)), plan(a, addDays(now, -1))],
      now,
      3,
    );
    expect(items).toEqual([]);
  });
});

describe('grocery order', () => {
  const item = (key: string) => ({ key, name: key, qty: null, unit: '', recipes: [] });
  const items = ['a', 'b', 'c', 'd'].map(item);

  it('puts dragged lines first in your order, ticked lines last', () => {
    expect(arrange(items, ['c', 'a'], []).map((i) => i.key)).toEqual(['c', 'a', 'b', 'd']);
    expect(arrange(items, ['c', 'a'], ['c']).map((i) => i.key)).toEqual(['a', 'b', 'd', 'c']);
  });

  it('moves a line from one place to another', () => {
    expect(move(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(move(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('keeps the order you set, ahead of what you set before', () => {
    useTicks.setState({ order: ['x', 'a'] });
    useTicks.getState().setOrder(['b', 'a']);
    expect(useTicks.getState().order).toEqual(['b', 'a', 'x']);
  });
});

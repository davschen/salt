import { act } from '@testing-library/react-native';

import { addDays, addMonths, daysBetween, monthStart, shortDate, weekStart } from './days';
import { useMe } from './me';

describe('days', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('starts weeks on Sunday and counts days between', () => {
    expect(weekStart('2026-12-23')).toBe('2026-12-20');
    expect(daysBetween('2026-12-20', '2026-12-27')).toBe(7);
  });
  it('names days and months', () => {
    expect(shortDate('2026-12-22')).toBe('Tue, Dec 22');
    expect(monthStart('2026-12-22')).toBe('2026-12-01');
    expect(addMonths('2026-12-22', 1)).toBe('2027-01-01');
  });
});

describe('calendar', () => {
  beforeEach(() => act(() => useMe.setState({ calendar: [] })));

  it('adds a recipe to Anytime, plans it on a day and meal, and removes it', async () => {
    let id = '';
    await act(async () => {
      id = await useMe.getState().addToCalendar('r-gnocchi');
    });
    expect(useMe.getState().calendar).toEqual([
      expect.objectContaining({ id, recipeId: 'r-gnocchi', day: null, meal: 'dinner' }),
    ]);
    act(() => useMe.getState().planEntry(id, { day: '2026-12-22', meal: 'lunch' }));
    expect(useMe.getState().calendar[0]).toEqual(
      expect.objectContaining({ day: '2026-12-22', meal: 'lunch' }),
    );
    act(() => useMe.getState().removeEntry(id));
    expect(useMe.getState().calendar).toEqual([]);
  });
});

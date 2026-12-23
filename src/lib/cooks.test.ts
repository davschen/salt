/// <reference types="jest" />
import { keptPlace, type Cooking } from './cooks';

const recipe = (starts: number[], intro = true) => ({
  ...{ intro, media: { duration: 60, hue: 0 } },
  chapters: starts.map((start) => ({ start, text: '', ingredients: [] })),
});
const timer = (step: number, endsAt: number) => ({
  ...{ id: `${step}-0`, step, round: 0, label: 'Dough', total: 60_000, endsAt },
  notice: { title: '', body: '' },
});
const cook = (of: Partial<Cooking>): Cooking => ({
  ...{ step: null, rounds: {}, serves: 4, finished: [], timers: [], readyAt: null, at: 0 },
  starts: [0, 10, 20, 40],
  ...of,
});

describe('keptPlace: the recipe changed while you cook it', () => {
  it('leaves a cook alone when no step moved', () => {
    const same = cook({ step: 2 });
    expect(keptPlace(same, recipe([0, 10, 20, 40]))).toBe(same);
  });

  it('stays on the step when its start moves or one is added before it', () => {
    expect(keptPlace(cook({ step: 2 }), recipe([0, 10, 21.5, 40])).step).toBe(2);
    expect(keptPlace(cook({ step: 2 }), recipe([0, 5, 10, 20, 40])).step).toBe(3);
  });

  it('goes to the step that has it now when its own is gone', () => {
    // Joined to the one before.
    const joined = keptPlace(
      cook({ step: 2, finished: [1], rounds: { 3: 1 }, timers: [timer(3, 9), timer(2, 5)] }),
      recipe([0, 10, 40]),
    );
    expect(joined.step).toBe(1);
    // Half of it wasn't done yet.
    expect(joined.finished).toEqual([]);
    expect(joined.rounds).toEqual({ 2: 1 });
    expect(joined.timers.map((t) => t.id)).toEqual(['2-0', '1-0']);
    // Never the intro.
    expect(keptPlace(cook({ step: 1 }), recipe([0, 20, 40])).step).toBe(1);
  });

  it('starts at the first half of a split step, both done if it was', () => {
    const split = keptPlace(cook({ step: 3, finished: [3] }), recipe([0, 10, 20, 40, 50]));
    expect(split.step).toBe(3);
    expect(split.finished).toEqual([3, 4]);
  });

  it('keeps its place when only the intro can be seen', () => {
    const mine = cook({ step: 3 });
    expect(keptPlace(mine, recipe([0]))).toBe(mine);
  });
});

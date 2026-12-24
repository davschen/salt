/// <reference types="jest" />
import { givesTime, readAnswer, readTimings } from '../../supabase/functions/_shared/timing';

const fold = {
  label: 'Dough',
  verb: 'Fold',
  handsOn: 300,
  rounds: [{ wait: 2700 }, { wait: 2700 }, { wait: 2700 }, { wait: 0 }],
  needs: [1],
};
const at = (position: number, of: object = fold) => ({ position, ...of });
const answer = (...steps: unknown[]) => JSON.stringify({ steps });
/** The third of three steps. */
const read = (of: object) => readAnswer(answer(at(2, of)), 3).timing[2];

describe('reading timing out of the model’s answer', () => {
  it('takes a good answer as it is, by position: four folds, the last rest unknown', () =>
    expect(readAnswer(answer(null, at(2)), 3)).toEqual({ timing: [null, null, fold], wrong: [] }));

  it.each([
    ['not JSON', 'Sure! Here are the steps', 'not JSON'],
    ['another shape', JSON.stringify([fold]), 'no steps'],
    ['a place that isn’t there', answer(at(2), fold), 'position'],
  ])('says what was wrong for %s', (_, said, why) => {
    const { timing, wrong } = readAnswer(said, 2);
    expect(timing).toEqual([null, null]);
    expect(wrong).toContain(why);
  });

  it.each([
    ['no label', { ...fold, label: ' ' }],
    ['too many rounds', { ...fold, rounds: Array(21).fill({ wait: 60 }) }],
    ['a wait past 7 days', { ...fold, rounds: [{ wait: 8 * 86_400 }] }],
    ['a negative wait', { ...fold, rounds: [{ wait: -1 }] }],
    ['work that isn’t a number', { ...fold, handsOn: '5 min' }],
  ])('drops a step with %s, keeping the others', (_, bad) =>
    expect(readAnswer(answer(at(1, bad), at(2)), 3).timing).toEqual([null, null, fold]),
  );

  it('keeps only needs that point to earlier steps, once each', () =>
    expect(read({ ...fold, needs: [1, 1, 2, 5, -1, 0.5, '0'] })?.needs).toEqual([1]));

  it('has no timer when nobody says how long anything takes', () =>
    expect(read({ ...fold, rounds: [{ wait: 0 }] })).toMatchObject({ rounds: [] }));

  it('rings at the start of a range, not in the middle', () =>
    expect(read({ ...fold, rounds: [{ wait: 5400, min: 3600, max: 7200 }] })?.rounds).toEqual([
      { wait: 3600, min: 3600, max: 7200 },
    ]));

  it('says what you do, when it’s told', () => {
    expect(read({ ...fold, does: ' Shape ' })?.does).toBe('Shape');
    expect(read(fold)).not.toHaveProperty('does');
  });

  it('drops a stretch that doesn’t fit its wait', () =>
    expect(
      read({
        ...fold,
        rounds: [
          { wait: 600, min: 700, max: 720 },
          { wait: 0, max: 60 },
        ],
      })?.rounds,
    ).toEqual([{ wait: 600, max: 720 }, { wait: 0 }]));
});

describe('a night', () => {
  it('is its own kind of wait', () =>
    expect(read({ ...fold, rounds: [{ overnight: true }] })?.rounds).toEqual([
      { wait: 43_200, overnight: true },
    ]));

  it('isn’t hours just because the answer says so, unless the words do', async () => {
    const texts = ['Chill it overnight.', 'Chill it overnight, for 14 hours or so.'];
    const chapters = texts.map((text, start) => ({ start, text }));
    const chill = { ...fold, verb: 'Chill', rounds: [{ wait: 50_400 }], needs: [] };
    const { timing } = await readTimings(
      { title: '', chapters, recipe: '', said: '', seen: '' },
      async () => answer(at(0, chill), at(1, chill)),
    );
    expect(timing.map((t) => t?.rounds)).toEqual([
      [{ wait: 43_200, overnight: true }],
      [{ wait: 50_400 }],
    ]);
  });
});

it('keeps a guess of how long it cooks only when nobody says, and never as a timer', () => {
  expect(read({ ...fold, rounds: [], about: 4500 })).toMatchObject({ rounds: [], about: 4500 });
  expect(read({ ...fold, about: 4500 })).not.toHaveProperty('about');
  expect(read({ ...fold, rounds: [], about: -1 })).not.toHaveProperty('about');
});

describe('asking for timers', () => {
  const rise = { ...fold, verb: 'Rise', rounds: [{ wait: 3600, max: 7200 }], needs: [] };
  const question = {
    ...{ title: 'Bread', recipe: '', said: '', seen: '' },
    chapters: ['', 'Mix the dough.', 'Let rise 1-2 hours.', 'Bake 25-30 minutes.'].map(
      (text, start) => ({ start, text }),
    ),
  };
  const says = (...answers: string[]) => jest.fn(async () => answers.shift() ?? 'nothing');

  it('leaves the intro out, and one broken entry costs only its own step', async () => {
    const ask = says(answer(at(2, rise), at(3, { ...rise, handsOn: 'long' })), answer(at(3, rise)));
    const { timing, failed, wrong } = await readTimings(question, ask);
    expect(timing).toEqual([null, null, rise, rise]);
    expect([failed, wrong, ask.mock.calls.length]).toEqual([false, ['3: work'], 2]);
    const [asked] = ask.mock.calls[0] as unknown as [{ parts: string[] }];
    expect(JSON.parse(asked.parts[0]).chapters).toHaveLength(3);
  });

  it('says when it failed: the words give times, and none came back twice', async () => {
    expect((await readTimings(question, says('{}', '{}'))).failed).toBe(true);
    const quick = { ...question, chapters: [{ start: 0, text: 'Add 3 minced cloves.' }] };
    const ask = says('{"steps":[]}');
    expect((await readTimings(quick, ask)).failed).toBe(false);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('knows a time worth a timer', () => {
    expect(
      ['Fry 1 minute', 'Fry 10 min', 'Rest 2 days', 'Add 5 mint leaves', 'Chill overnight'].map(
        givesTime,
      ),
    ).toEqual([false, true, true, false, true]);
  });
});

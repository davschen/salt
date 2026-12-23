/// <reference types="jest" />
import { readAnswer } from '../../supabase/functions/_shared/timing';

const fold = {
  label: 'Dough',
  verb: 'Fold',
  handsOn: 300,
  rounds: [{ wait: 2700 }, { wait: 2700 }, { wait: 2700 }, { wait: 0 }],
  needs: [1],
};
const read = (...steps: unknown[]) => readAnswer(JSON.stringify({ steps }), steps.length);

describe('reading timing out of the model’s answer', () => {
  it('takes a good answer as it is: four folds, the last rest unknown', () =>
    expect(read(null, null, fold)).toEqual([null, null, fold]));

  it.each([
    ['not JSON', 'Sure! Here are the steps'],
    ['the wrong number of steps', JSON.stringify({ steps: [fold] })],
    ['another shape', JSON.stringify([fold, fold])],
  ])('answers nulls for %s', (_, answer) => expect(readAnswer(answer, 2)).toEqual([null, null]));

  it.each([
    ['no label', { ...fold, label: ' ' }],
    ['too many rounds', { ...fold, rounds: Array(21).fill({ wait: 60 }) }],
    ['a wait past 7 days', { ...fold, rounds: [{ wait: 8 * 86_400 }] }],
    ['a negative wait', { ...fold, rounds: [{ wait: -1 }] }],
    ['work that isn’t a number', { ...fold, handsOn: '5 min' }],
    ['nothing at all in it', { ...fold, handsOn: 0, rounds: [] }],
  ])('drops a step with %s, keeping the others', (_, bad) =>
    expect(read(null, bad, fold)).toEqual([null, null, fold]),
  );

  it('keeps only needs that point to earlier steps, once each', () =>
    expect(read(null, null, { ...fold, needs: [1, 1, 2, 5, -1, 0.5, '0'] })[2]?.needs).toEqual([
      1,
    ]));

  it('has no timer when nobody says how long anything takes', () =>
    expect(read({ ...fold, needs: [], rounds: [{ wait: 0 }] })[0]).toMatchObject({ rounds: [] }));

  it('drops a stretch that doesn’t fit its wait', () =>
    expect(
      read({
        ...fold,
        needs: [],
        rounds: [
          { wait: 600, min: 700, max: 720 },
          { wait: 0, max: 60 },
        ],
      })[0]?.rounds,
    ).toEqual([{ wait: 600, max: 720 }, { wait: 0 }]));
});

/// <reference types="jest" />

import {
  addMark,
  chapterAt,
  chapters,
  describeAfterSplit,
  firstUndescribedUpTo,
  nextReason,
  removeMark,
  timecode,
} from './chapters';

describe('chapters', () => {
  it('names chapters with and without an intro', () => {
    expect(chapters([0, 10, 20], 30, true).map((c) => c.name)).toEqual([
      'Intro',
      'Step 1',
      'Step 2',
    ]);
    expect(chapters([0, 10, 20], 30, false).map((c) => c.name)).toEqual([
      'Step 1',
      'Step 2',
      'Step 3',
    ]);
  });
  it('ends each chapter at the next mark and the last at the video end', () => {
    expect(chapters([0, 10], 30, true).map((c) => [c.start, c.end])).toEqual([
      [0, 10],
      [10, 30],
    ]);
  });
});

describe('addMark and removeMark', () => {
  it('adds a split in order', () => expect(addMark([0, 20], 10, 30)).toEqual([0, 10, 20]));
  it('refuses a split too close to another or to the ends', () => {
    expect(addMark([0, 10], 10.5, 30)).toEqual([0, 10]);
    expect(addMark([0], 0.5, 30)).toEqual([0]);
    expect(addMark([0], 29.5, 30)).toEqual([0]);
  });
  it('removes a split but never the first', () => {
    expect(removeMark([0, 10, 20], 1)).toEqual([0, 20]);
    expect(removeMark([0, 10], 0)).toEqual([0, 10]);
  });
});

describe('chapterAt, nextReason and timecode', () => {
  const list = chapters([0, 10, 20], 30, true);
  it('finds the chapter playing', () => expect(chapterAt(list, 15)).toBe(1));
  it('says which chapter needs a description', () => {
    expect(nextReason(list, {})).toBe('Describe the intro first');
    expect(nextReason(list, { '0.00': 'All of it', '10.00': 'Sear' })).toBe(
      'Describe Step 2 first',
    );
    expect(nextReason(list, { '0.00': 'a', '10.00': 'b', '20.00': 'c' })).toBe('');
  });
  it('formats time', () => expect(timecode(204)).toBe('3:24'));
});

describe('which chapter to describe', () => {
  it('after a split, opens the new step when the ones before it have words', () => {
    // Intro described, then a split at 10: Step 1 (the one the split started), not the intro.
    const list = chapters([0, 10], 60, true);
    expect(describeAfterSplit(list, { '0.00': 'Hello' }, 10)).toBe(1);
    // Step n described, split into n + 1: step n + 1.
    const more = chapters([0, 10, 20, 30], 60, true);
    expect(describeAfterSplit(more, { '0.00': 'a', '10.00': 'b', '20.00': 'c' }, 30)).toBe(3);
  });

  it('after a split, opens the first chapter before it still without words', () => {
    const list = chapters([0, 10, 20], 60, true);
    expect(describeAfterSplit(list, { '0.00': 'Hello' }, 20)).toBe(1);
    expect(describeAfterSplit(list, {}, 20)).toBe(0);
  });

  it('works through the chapters up to the last split, skipping the one being described', () => {
    const list = chapters([0, 10, 20, 30], 60, false);
    const text = { '10.00': 'b' };
    // Describing Step 1 (index 0): Step 3 is next (Step 2 has words; Step 4 runs to the end).
    expect(firstUndescribedUpTo(list, text, list.length - 2, 0)).toBe(2);
    expect(firstUndescribedUpTo(list, { ...text, '20.00': 'c' }, list.length - 2, 0)).toBe(-1);
  });
});

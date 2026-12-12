/// <reference types="jest" />

import { timeAgo } from './time';

const NOW = Date.parse('2026-12-11T12:00:00Z');
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

describe('timeAgo', () => {
  it.each([
    [0.2, 'Just now'],
    [1, '1 hour ago'],
    [5, '5 hours ago'],
    [30, 'Yesterday'],
    [72, '3 days ago'],
    [170, '1 week ago'],
    [24 * 21, '3 weeks ago'],
  ])('%s hours → %s', (h, label) => {
    expect(timeAgo(hoursAgo(h as number), NOW)).toBe(label);
  });
});

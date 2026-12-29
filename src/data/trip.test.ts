/// <reference types="jest" />
import { AppState } from 'react-native';

import * as backend from './backend';
import { Limited, Refused, Stopped } from './limit';
import { goesOn, nudge, useOnline } from './online';
import { newTrip, type Line, type Try } from './trip';

beforeEach(() => {
  jest.useFakeTimers();
  useOnline.setState({ offline: false });
});
afterEach(() => {
  AppState.currentState = 'active';
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const think: [number, number] = [12_000, 25_000];
/** A connection that carries so many bytes a second, and a server that takes 2 seconds. */
const over =
  (speed: () => number, size: number, tries: number[] = []) =>
  (t: Try) =>
    new Promise<string>((resolve, reject) => {
      tries.push(t.n);
      let sent = 0;
      t.moved(0, size);
      const tick = setInterval(() => {
        const more = Math.min(size, sent + speed() / 4);
        if (more > sent) t.moved(more);
        sent = more;
        if (sent < size) return;
        clearInterval(tick);
        t.gone();
        setTimeout(() => resolve('done'), 2000);
      }, 250);
      t.signal.addEventListener('abort', () => (clearInterval(tick), reject(new Error('gone'))));
    });
/** What it comes to, without anybody waiting for it. */
const end = <T>(of: Promise<T>) => {
  const seen: { is?: T; why?: Error } = {};
  of.then(
    (is) => (seen.is = is),
    (why: Error) => (seen.why = why),
  );
  return seen;
};

it('leaves what’s slow alone, however long it takes, and says so', async () => {
  const lines: Line[] = [];
  const trip = newTrip((line) => lines.push(line));
  const tries: number[] = [];
  const answer = end(
    trip.go(
      { size: 3_000_000, think },
      over(() => 30_000, 3_000_000, tries),
    ),
  );
  await pass(60_000);
  expect(lines.at(-1)).toMatchObject({ is: 'slow', total: 3_000_000 });
  expect(trip.roomy()).toBe(false);
  await pass(45_000);
  expect(answer.is).toBe('done');
  expect(tries).toEqual([0]);
  expect(lines.at(-1)).toEqual({ is: 'fine', sent: 3_000_000, total: 3_000_000 });
});

it('sends two at a time, the first in line first, and one when it’s weak', async () => {
  const trip = newTrip();
  const began: string[] = [];
  let speed = 1_000_000;
  const put = (name: string, order: number) =>
    void trip.go({ size: 2_000_000, order, think }, (t) => {
      began.push(name);
      return over(() => speed, 2_000_000)(t);
    });
  put('split', 2);
  put('picture', 1);
  put('sound', 0);
  await pass(100);
  expect(began).toEqual(['sound', 'picture']);
  // Its place is free once all of it has gone, not when it's answered.
  await pass(2300);
  expect(began).toEqual(['sound', 'picture', 'split']);
  await pass(5000);
  speed = 50_000;
  put('a', 1);
  await pass(15_000);
  put('b', 1);
  await pass(1000);
  expect(began).not.toContain('b');
  await pass(60_000);
  expect(began).toContain('b');
});

it('tries again on another connection when nothing moves for 10 seconds, then stops after 45', async () => {
  jest.spyOn(backend, 'reachable').mockResolvedValue(false);
  const lines: string[] = [];
  const trip = newTrip((line) => lines.at(-1) !== line.is && lines.push(line.is));
  const tries: number[] = [];
  let speed = 200_000;
  const answer = end(
    trip.go(
      { size: 5_000_000, think },
      over(() => speed, 5_000_000, tries),
    ),
  );
  await pass(5000);
  speed = 0;
  await pass(9000);
  expect(tries).toEqual([0]);
  await pass(3000);
  expect(tries).toEqual([0, 1]);
  expect(lines.at(-1)).toBe('stalled');
  await pass(30_000);
  expect(answer.why).toBeUndefined();
  await pass(4000);
  expect(answer.why).toBeInstanceOf(Stopped);
  expect(lines.at(-1)).toBe('stopped');
  // Asked for again, once the connection's back.
  speed = 1_000_000;
  const later = end(
    trip.go(
      { size: 5_000_000, think },
      over(() => speed, 5_000_000),
    ),
  );
  await pass(10_000);
  expect(later.is).toBe('done');
  expect(lines.at(-1)).toBe('fine');
});

it('isn’t fooled by what a dead connection still takes', async () => {
  const trip = newTrip();
  const answer = end(
    trip.go({ size: 1_000_000, think }, (t) => {
      t.moved(0);
      setTimeout(() => t.moved(130_000), 50);
      return new Promise(() => {});
    }),
  );
  await pass(47_000);
  expect(answer.why).toBeInstanceOf(Stopped);
});

it('gives the server its own time, and tells its silence from the connection’s', async () => {
  const reach = jest.spyOn(backend, 'reachable').mockResolvedValue(true);
  const silent = (tries: number[]) => (t: Try) => {
    tries.push(t.n);
    t.moved(0);
    t.gone();
    return new Promise<never>(() => {});
  };
  const tries: number[] = [];
  const answer = end(newTrip().go({ size: 10, think }, silent(tries)));
  await pass(11_000);
  expect(tries).toEqual([0]);
  await pass(3000);
  expect(tries).toEqual([0, 1]);
  await pass(27_000);
  expect(answer.why?.message).toBe('No answer');
  expect(answer.why).not.toBeInstanceOf(Stopped);

  reach.mockResolvedValue(false);
  const dead = end(newTrip().go({ size: 10, think }, silent([])));
  await pass(41_000);
  expect(dead.why).toBeInstanceOf(Stopped);
});

it('asks once more when the server stumbles, and not when it says no', async () => {
  const busy = jest.fn().mockRejectedValue(new Refused('look 502', 502));
  const one = end(newTrip().go({ size: 1, think }, busy));
  await pass(5000);
  expect(busy).toHaveBeenCalledTimes(2);
  expect(one.why?.message).toBe('look 502');
  const no = jest.fn().mockRejectedValue(new Limited());
  const two = end(newTrip().go({ size: 1, think }, no));
  await pass(5000);
  expect(no).toHaveBeenCalledTimes(1);
  expect(two.why).toBeInstanceOf(Limited);
});

it('waits while there’s no connection at all, for as long as that takes', async () => {
  const lines: string[] = [];
  const trip = newTrip((line) => lines.push(line.is));
  const answer = end(
    trip.go(
      { size: 4_000_000, think },
      over(() => 1_000_000, 4_000_000),
    ),
  );
  await pass(1500);
  useOnline.setState({ offline: true });
  await pass(120_000);
  expect(lines.at(-1)).toBe('offline');
  expect(answer.why).toBeUndefined();
  useOnline.setState({ offline: false });
  await pass(8000);
  expect(answer.is).toBe('done');
});

it('starts again once you’re back, when leaving the app cut it off', async () => {
  const work = jest.fn().mockRejectedValueOnce(new Error('lost')).mockResolvedValue('done');
  AppState.currentState = 'active';
  let back = (_: string) => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, on) => {
    back = on as typeof back;
    return { remove() {} } as never;
  });
  const answer = end(newTrip().go({ size: 1, think }, work));
  AppState.currentState = 'background';
  await pass(20_000);
  expect(work).toHaveBeenCalledTimes(1);
  back('active');
  await pass(100);
  expect(answer.is).toBe('done');
});

it('stops at once when it isn’t wanted any more', async () => {
  const stop = new AbortController();
  const answer = end(
    newTrip().go(
      { size: 9_000_000, think, signal: stop.signal },
      over(() => 1000, 9_000_000),
    ),
  );
  await pass(2000);
  stop.abort();
  await pass(0);
  expect(answer.why?.message).toBe('Cancelled');
});

it('goes on with a nudge, or by itself once something gets through', async () => {
  const reach = jest.spyOn(backend, 'reachable').mockResolvedValue(false);
  const first = end(goesOn().then(() => 'on'));
  await pass(40_000);
  expect(first.is).toBeUndefined();
  nudge();
  await pass(0);
  expect(first.is).toBe('on');
  const second = end(goesOn().then(() => 'on'));
  reach.mockResolvedValue(true);
  await pass(15_000);
  expect(second.is).toBe('on');
});

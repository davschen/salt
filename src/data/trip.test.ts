/// <reference types="jest" />
import { AppState } from 'react-native';

import * as backend from './backend';
import { Limited, Refused, Stopped } from './limit';
import { goesOn, nudge, useOnline } from './online';
import { newTrip, type Line, type Try } from './trip';

let hour = 1_800_000_000_000;
beforeEach(() => {
  // What one trip learned about the speed is for the next minute only.
  jest.useFakeTimers({ now: (hour += 3_600_000) });
  useOnline.setState({ offline: false });
});
afterEach(() => {
  AppState.currentState = 'active';
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const think: [number, number] = [12_000, 25_000];
/** A connection that carries so many bytes a second, and a server that takes 2 seconds. The phone says nothing of it. */
const over =
  (speed: () => number, size: number, tries: number[] = []) =>
  (t: Try) =>
    new Promise<string>((resolve, reject) => {
      tries.push(t.n);
      let sent = 0;
      t.part(size);
      const tick = setInterval(() => {
        sent += speed() / 4;
        if (sent < size) return;
        clearInterval(tick);
        setTimeout(() => (t.heard(2000), resolve('done')), 2000);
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
  jest.spyOn(backend, 'reachable').mockResolvedValue(true);
  const lines: Line[] = [];
  const trip = newTrip((line) => lines.push(line));
  const tries: number[] = [];
  const first = end(
    trip.go(
      { size: 900_000, think },
      over(() => 30_000, 900_000, tries),
    ),
  );
  await pass(33_000);
  expect(first.is).toBe('done');
  expect(trip.roomy()).toBe(false);
  // Its speed is known now, so it says how far it is.
  const second = end(
    trip.go(
      { size: 1_500_000, think },
      over(() => 30_000, 1_500_000, tries),
    ),
  );
  await pass(25_000);
  expect(lines.at(-1)).toMatchObject({ is: 'slow', total: 2_400_000 });
  expect(lines.at(-1)!.sent).toBeGreaterThan(1_500_000);
  await pass(29_000);
  expect(second.is).toBe('done');
  trip.over();
  expect(tries).toEqual([0, 0]);
  expect(lines.at(-1)).toEqual({ is: 'fine', sent: 2_400_000, total: 2_400_000 });
});

it('sends two at a time, the first in line first, and one when it’s weak', async () => {
  jest.spyOn(backend, 'reachable').mockResolvedValue(true);
  const trip = newTrip();
  const began: string[] = [];
  let speed = 2_000_000;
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
  await pass(4000);
  expect(began).toEqual(['sound', 'picture', 'split']);
  await pass(5000);
  speed = 50_000;
  put('a', 1);
  await pass(60_000);
  put('b', 1);
  put('c', 1);
  await pass(1000);
  expect(began).toContain('b');
  expect(began).not.toContain('c');
  await pass(45_000);
  expect(began).toContain('c');
});

it('stops 45 seconds after the last thing that got through, and goes on when asked again', async () => {
  const reach = jest.spyOn(backend, 'reachable').mockResolvedValue(true);
  const lines: string[] = [];
  const trip = newTrip((line) => lines.at(-1) !== line.is && lines.push(line.is));
  let speed = 200_000;
  const answer = end(
    trip.go(
      { size: 5_000_000, think },
      over(() => speed, 5_000_000),
    ),
  );
  await pass(12_000);
  speed = 0;
  reach.mockResolvedValue(false);
  await pass(12_000);
  expect(lines.at(-1)).toBe('stalled');
  await pass(28_000);
  expect(answer.why).toBeUndefined();
  await pass(5000);
  expect(answer.why).toBeInstanceOf(Stopped);
  expect(lines.at(-1)).toBe('stopped');
  speed = 1_000_000;
  reach.mockResolvedValue(true);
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

it('gives up a connection from before, when the line was away for long and is back', async () => {
  const reach = jest.spyOn(backend, 'reachable').mockResolvedValue(false);
  const tries: number[] = [];
  let speed = 0;
  const answer = end(
    newTrip().go(
      { size: 9_000_000, think },
      over(() => speed, 9_000_000, tries),
    ),
  );
  await pass(30_000);
  expect(tries).toEqual([0]);
  speed = 3_000_000;
  reach.mockResolvedValue(true);
  await pass(5000);
  expect(tries).toEqual([0, 1]);
  await pass(6000);
  expect(answer.is).toBe('done');
});

it('gives the server its own time, and asks twice at most when only that is silent', async () => {
  jest.spyOn(backend, 'reachable').mockResolvedValue(true);
  const tries: number[] = [];
  const answer = end(
    newTrip().go({ size: 10, think }, (t) => {
      tries.push(t.n);
      t.part(10);
      return new Promise<never>(() => {});
    }),
  );
  await pass(11_000);
  expect(tries).toEqual([0]);
  await pass(4000);
  expect(tries).toEqual([0, 1]);
  await pass(27_000);
  expect(answer.why?.message).toBe('No answer');
  expect(answer.why).not.toBeInstanceOf(Stopped);
});

it('gives it longer when the line has become much slower, rather than giving up', async () => {
  jest.spyOn(backend, 'reachable').mockResolvedValue(true);
  const trip = newTrip();
  let speed = 2_000_000;
  void trip.go(
    { size: 1_000_000, think },
    over(() => speed, 1_000_000),
  );
  await pass(4000);
  speed = 40_000;
  const tries: number[] = [];
  const answer = end(
    trip.go(
      { size: 1_000_000, think },
      over(() => speed, 1_000_000, tries),
    ),
  );
  await pass(45_000);
  expect(answer.is).toBe('done');
  expect(tries).toEqual([0, 1]);
});

it('stops when a line that works drops every try', async () => {
  jest.spyOn(backend, 'reachable').mockResolvedValue(true);
  const work = jest.fn().mockRejectedValue(new Error('lost'));
  const answer = end(newTrip().go({ size: 1_000_000, think }, work));
  await pass(60_000);
  expect(work).toHaveBeenCalledTimes(8);
  expect(answer.why).toBeInstanceOf(Stopped);
});

it('goes by a file’s progress only once it’s more than the phone’s own pocket', async () => {
  jest.spyOn(backend, 'reachable').mockResolvedValue(true);
  const lines: Line[] = [];
  const trip = newTrip((line) => lines.push(line));
  void end(
    trip.go({ size: 20_000_000, think }, (t) => {
      t.part(20_000_000, 0, true);
      let n = 1_500_000;
      setInterval(() => t.moved((n += 100_000)), 1000);
      return new Promise(() => {});
    }),
  );
  await pass(30_000);
  expect(lines.at(-1)).toMatchObject({ is: 'slow' });
  expect(lines.at(-1)!.sent).toBeGreaterThan(2_500_000);
  expect(lines.at(-1)!.sent).toBeLessThan(3_100_000);
  expect(trip.notes().pace).toBe(100);
  // Eight seconds' worth.
  expect(trip.piece()).toBe(3 * 262_144);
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

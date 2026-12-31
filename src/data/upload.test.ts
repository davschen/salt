/// <reference types="jest" />
import * as FileSystem from 'expo-file-system/legacy';
import { AppState } from 'react-native';

import { Full } from './limit';
import { uploadVideo } from './remote';
import { send } from './send';

const mockInvoke = jest.fn();
jest.mock('./backend', () => ({
  live: true,
  reachable: async () => true,
  db: () => ({
    auth: { getSession: async () => ({ data: { session: null } }) },
    functions: { invoke: (...asked: unknown[]) => mockInvoke(...asked) },
  }),
}));
jest.mock('./send');
const size = 30_000_000;
let there = 0;
/** What each try sent, and from where. */
const puts: { from: number; end: number; file: string }[] = [];
jest.mock('expo-file-system/legacy', () => ({
  FileSystemUploadType: { BINARY_CONTENT: 0 },
  FileSystemSessionType: { FOREGROUND: 1 },
  getInfoAsync: async () => ({ exists: true, size: 30_000_000 }),
  deleteAsync: jest.fn(async () => {}),
  createUploadTask: jest.fn(),
}));
jest.mock('expo-file-system', () => ({
  FileMode: {},
  Paths: { cache: 'file:///cache' },
  File: class {
    uri: string;
    constructor(...path: string[]) {
      this.uri = path.join('/');
    }
    create() {}
    open() {
      return { size: 30_000_000, close() {}, readBytes: async () => 0, writeBytes: async () => {} };
    }
  },
}));

/** Takes so many bytes, and then the line drops: Google keeps every 10 MB of that, and all of a piece that got through. */
const takes = (...most: number[]) =>
  jest.mocked(FileSystem.createUploadTask).mockImplementation((_url, file, options, onSent) => {
    const range = /bytes (\d+)-(\d+)/.exec(options?.headers?.['Content-Range'] ?? '');
    const [from, end] = range ? [Number(range[1]), Number(range[2]) + 1] : [0, size];
    puts.push({ from, end, file });
    const sent = Math.min(most.shift() ?? size, end - from);
    return {
      cancelAsync: async () => {},
      uploadAsync: async () => {
        onSent?.({ totalBytesSent: sent, totalBytesExpectedToSend: end - from });
        const whole = from + sent === end;
        there = whole ? end : Math.max(there, Math.floor((from + sent) / KEPT) * KEPT);
        if (!whole) throw new Error('lost');
        return { status: there < size ? 308 : 200 };
      },
    } as never;
  });
const KEPT = 10_485_760;

beforeEach(() => {
  mockInvoke.mockClear();
  puts.length = there = 0;
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mockInvoke.mockResolvedValue({ data: { id: 'u-1', url: 'https://mux.test/1' }, error: null });
  jest.mocked(send).mockImplementation(async () => ({
    ...{ status: there < size ? 308 : 200, text: '' },
    header: () => (there ? `bytes=0-${there - 1}` : null),
  }));
});

it('sends the rest after a drop, in pieces, never the video over', async () => {
  takes(22_000_000, size, 200_000);
  await expect(uploadVideo('file:///v.mp4')).resolves.toBe('u-1');
  const [whole, first, lost, ...rest] = puts;
  expect([whole.from, whole.end]).toEqual([0, size]);
  expect(first.from).toBe(KEPT * 2);
  // Only the piece that was lost goes again, in a smaller one.
  expect(lost.from).toBe(first.end);
  expect(rest[0].from).toBe(lost.from);
  expect(rest[0].end).toBeLessThan(lost.end);
  for (const [i, put] of rest.slice(1).entries()) expect(put.from).toBe(rest[i].end);
  expect(puts.at(-1)!.end).toBe(size);
  expect(puts[1].file).toMatch(/^file:\/\/\/cache\/rest-/);
  expect(mockInvoke).toHaveBeenCalledTimes(1);
}, 10_000);

it('sends the rest in one go when you leave the app, as iOS wouldn’t begin the next piece', async () => {
  takes();
  const began = jest.mocked(FileSystem.createUploadTask).getMockImplementation()!;
  let leave = (_: string) => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, on) => {
    leave = on as typeof leave;
    return { remove() {} } as never;
  });
  let cancelled = false;
  jest.mocked(FileSystem.createUploadTask).mockImplementation((...asked) => {
    if (puts.length !== 1 || cancelled) return began(...asked);
    // The second piece is on its way.
    setTimeout(() => leave('background'), 5);
    return {
      cancelAsync: async () => void (cancelled = true),
      uploadAsync: async () => {
        while (!cancelled) await new Promise((next) => setTimeout(next, 5));
      },
    } as never;
  });
  await expect(uploadVideo('file:///v.mp4', { weak: true })).resolves.toBe('u-1');
  expect(puts).toHaveLength(2);
  expect(puts[0].end).toBeLessThan(size);
  expect(puts[1]).toMatchObject({ from: puts[0].end, end: size });
});

it('goes on where a closed draft was, or anew when that address is gone', async () => {
  takes();
  const address = { id: 'u-0', url: 'https://mux.test/0', size };
  there = KEPT;
  await expect(uploadVideo('file:///v.mp4', { address })).resolves.toBe('u-0');
  expect(puts.map((p) => p.from)).toEqual([KEPT]);
  expect(mockInvoke).not.toHaveBeenCalled();

  jest.mocked(send).mockResolvedValue({ status: 410, text: '', header: () => null });
  const onAddress = jest.fn();
  await expect(uploadVideo('file:///v.mp4', { address, onAddress })).resolves.toBe('u-1');
  expect(puts[1].from).toBe(0);
  expect(onAddress).toHaveBeenCalledWith({ id: 'u-1', url: 'https://mux.test/1', size });
});

it('says that salt is full, and doesn’t try again', async () => {
  const context = { status: 507, json: async () => ({ error: 'Video storage is full' }) };
  mockInvoke.mockResolvedValue({ data: null, error: Object.assign(new Error('no'), { context }) });
  const lines: string[] = [];
  const full = uploadVideo('file:///v.mp4', { onLine: (line) => lines.push(line.is) });
  await expect(full).rejects.toBeInstanceOf(Full);
  expect(lines.at(-1)).toBe('full');
  expect(mockInvoke).toHaveBeenCalledTimes(1);
});

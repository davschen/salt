/// <reference types="jest" />
import * as FileSystem from 'expo-file-system/legacy';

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
const size = 10_000_000;
let there = 0;
/** What each try sent, and from where. */
const puts: { from: number; file: string }[] = [];
jest.mock('expo-file-system/legacy', () => ({
  FileSystemUploadType: { BINARY_CONTENT: 0 },
  getInfoAsync: async () => ({ exists: true, size: 10_000_000 }),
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
      return { size: 10_000_000, close() {}, readBytes: async () => 0, writeBytes: async () => {} };
    }
  },
}));

/** Takes so many bytes, and then the line drops. */
const takes = (...most: number[]) =>
  jest.mocked(FileSystem.createUploadTask).mockImplementation((_url, file, options, onSent) => {
    const from = Number(/bytes (\d+)-/.exec(options?.headers?.['Content-Range'] ?? '')?.[1] ?? 0);
    puts.push({ from, file });
    const sent = Math.min(most.shift() ?? size, size - from);
    return {
      cancelAsync: async () => {},
      uploadAsync: async () => {
        onSent?.({ totalBytesSent: sent, totalBytesExpectedToSend: size - from });
        there = from + sent;
        if (there < size) throw new Error('lost');
        return { status: 200 };
      },
    } as never;
  });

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

it('sends the rest after a drop, never the video over', async () => {
  takes(4_000_000, 3_000_000);
  await expect(uploadVideo('file:///v.mp4')).resolves.toBe('u-1');
  expect(puts.map((p) => p.from)).toEqual([0, 4_000_000, 7_000_000]);
  expect(puts[1].file).toMatch(/^file:\/\/\/cache\/rest-/);
  expect(mockInvoke).toHaveBeenCalledTimes(1);
}, 10_000);

it('goes on where a closed draft was, or anew when that address is gone', async () => {
  takes();
  const address = { id: 'u-0', url: 'https://mux.test/0', size };
  there = 6_000_000;
  await expect(uploadVideo('file:///v.mp4', { address })).resolves.toBe('u-0');
  expect(puts.map((p) => p.from)).toEqual([6_000_000]);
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

import { File, FileMode } from 'expo-file-system';

/**
 * A video's sound on its own: a few megabytes where the video is hundreds, so it can be sent off
 * and written out long before the video has uploaded.
 */
export type Sound = {
  /** An .aac file (ADTS). */
  bytes: Uint8Array<ArrayBuffer>;
  seconds: number;
  /** Add to a time in the sound to get the time in the video (a trimmed video keeps what's cut). */
  shift: number;
};

/** Reads part of a file. */
export type Read = (offset: number, length: number) => Promise<Uint8Array>;

const RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350,
];
/** An index bigger than this isn't a recipe video's. */
const MOST = 32_000_000;

/** Copies the sound out of the video at `uri`; null when it has none. */
export async function readSound(uri: string): Promise<Sound | null> {
  const file = new File(uri).open(FileMode.ReadOnly);
  try {
    return await soundIn((offset, length) => {
      file.offset = offset;
      return file.readBytes(length);
    }, file.size ?? 0);
  } finally {
    file.close();
  }
}

/**
 * Copies the sound out of an MP4 or MOV as it is, nothing re-encoded and never the whole file in
 * memory: the file's index (`moov`) says where each piece of sound is. Throws at a kind of sound
 * it can't copy (phones record AAC).
 */
export async function soundIn(read: Read, size: number): Promise<Sound | null> {
  const index = await findIndex(read, size);
  const tracks = inside(index).filter((b) => b.type === 'trak');
  const sounds = tracks.filter((t) => find(t.data, 'mdia', 'hdlr')?.name(8) === 'soun');
  if (!sounds.length) return null;
  // An iPhone can record spatial sound beside the ordinary kind.
  const track = sounds.find((t) => find(t.data, ...TABLE, 'stsd')?.name(12) === 'mp4a');
  if (!track) throw new Error('Not AAC sound');
  const table = (name: string) => find(track.data, ...TABLE, name);

  const { rate, channels } = settings(table('stsd')!);
  const sizes = table('stsz')!;
  const fixed = sizes.u32(4);
  const count = sizes.u32(8);
  const sizeOf = (i: number) => fixed || sizes.u32(12 + i * 4);
  const chunks = chunksIn(table('stsc')!, table('stco'), table('co64'), count);
  if (!count || !chunks.length) return null;

  let total = 0;
  for (let i = 0; i < count; i++) total += sizeOf(i) + 7;
  const bytes = new Uint8Array(total);
  let [at, sample] = [0, 0];
  for (const { offset, samples } of chunks) {
    let length = 0;
    for (let i = 0; i < samples; i++) length += sizeOf(sample + i);
    const chunk = await read(offset, length);
    if (chunk.length < length) throw new Error('The video is cut short');
    for (let from = 0, i = 0; i < samples; i++) {
      const n = sizeOf(sample + i);
      bytes.set(header(n, rate, channels), at);
      bytes.set(chunk.subarray(from, from + n), at + 7);
      at += n + 7;
      from += n;
    }
    sample += samples;
  }
  return { bytes, seconds: (sample * 1024) / RATES[rate], shift: shiftOf(track, index) };
}

const TABLE = ['mdia', 'minf', 'stbl'];

/** Bytes, read as the numbers and names an MP4 is made of. */
class Data {
  constructor(readonly bytes: Uint8Array) {}
  get length() {
    return this.bytes.length;
  }
  u32(at: number) {
    const b = this.bytes;
    return b[at] * 0x1000000 + ((b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]);
  }
  u64(at: number) {
    return this.u32(at) * 0x100000000 + this.u32(at + 4);
  }
  name(at: number) {
    return String.fromCharCode(...this.bytes.subarray(at, at + 4));
  }
}
type Box = { type: string; data: Data };

/** The file's `moov` box: at the start or the end, whichever the camera chose. */
async function findIndex(read: Read, size: number): Promise<Data> {
  for (let at = 0; at + 8 <= size;) {
    const head = new Data(await read(at, 16));
    let [length, start] = [head.u32(0), 8];
    if (length === 1) [length, start] = [head.u64(8), 16];
    if (length === 0) length = size - at;
    if (length < start) break;
    if (head.name(4) === 'moov') {
      if (length > MOST) break;
      return new Data(await read(at + start, length - start));
    }
    at += length;
  }
  throw new Error('Not a video it can read');
}

function inside(data: Data): Box[] {
  const boxes: Box[] = [];
  for (let at = 0; at + 8 <= data.length;) {
    const length = data.u32(at) || data.length - at;
    if (length < 8) break;
    const body = new Data(data.bytes.subarray(at + 8, at + length));
    boxes.push({ type: data.name(at + 4), data: body });
    at += length;
  }
  return boxes;
}

/** The box at this path. */
function find(data: Data, ...path: string[]): Data | undefined {
  let found: Data | undefined = data;
  for (const type of path) found = found && inside(found).find((b) => b.type === type)?.data;
  return found;
}

/** The AAC settings: which of `RATES`, and how many channels. */
function settings(stsd: Data) {
  const { bytes } = stsd;
  // Straight to the AAC part: MP4 and MOV wrap it differently.
  let at = 0;
  while (at < bytes.length && stsd.name(at) !== 'esds') at++;
  at += 8;
  while (at < bytes.length) {
    const tag = bytes[at++];
    let length = 0;
    for (let more = true; more; at++) {
      more = bytes[at] > 127;
      length = (length << 7) | (bytes[at] & 127);
    }
    if (tag === 5) {
      const bits = (bytes[at] << 8) | bytes[at + 1];
      const rate = (bits >> 7) & 15;
      const channels = (bits >> 3) & 15;
      if (!RATES[rate] || !channels || channels > 7) break;
      return { rate, channels };
    }
    // The first two hold the next one: only past their own fields.
    if (tag === 3) at += 3;
    else if (tag === 4) at += 13;
    else at += length;
  }
  throw new Error('Not AAC sound');
}

/** Where each run of sound is in the file, and how many samples it holds. */
function chunksIn(stsc: Data, stco: Data | undefined, co64: Data | undefined, count: number) {
  const offsets = (stco ?? co64)!;
  const chunks: { offset: number; samples: number }[] = [];
  let left = count;
  for (let run = 0, i = 0; i < offsets.u32(4) && left > 0; i++) {
    if (run + 1 < stsc.u32(4) && stsc.u32(8 + (run + 1) * 12) <= i + 1) run++;
    const samples = Math.min(left, stsc.u32(8 + run * 12 + 4));
    chunks.push({ offset: stco ? stco.u32(8 + i * 4) : co64!.u64(8 + i * 8), samples });
    left -= samples;
  }
  return chunks;
}

/** From the track's edit list: silence put before it, less what was trimmed off its start. */
function shiftOf(track: Box, index: Data): number {
  const list = find(track.data, 'edts', 'elst');
  const media = find(track.data, 'mdia', 'mdhd');
  const movie = find(index, 'mvhd');
  if (!list || !media || !movie) return 0;
  const scale = (d: Data) => d.u32(d.bytes[0] ? 20 : 12);
  const wide = list.bytes[0] === 1;
  let wait = 0;
  for (let i = 0; i < list.u32(4); i++) {
    const at = 8 + i * (wide ? 20 : 12);
    const length = wide ? list.u64(at) : list.u32(at);
    const start = wide ? list.u64(at + 8) : list.u32(at + 4);
    // All ones: nothing plays for this long.
    if (start >= (wide ? 2 ** 63 : 0xffffffff)) wait += length / scale(movie);
    else return wait - start / scale(media);
  }
  return wait;
}

/** What an .aac file has before every sample. */
function header(length: number, rate: number, channels: number) {
  const n = length + 7;
  return [
    ...[0xff, 0xf1, 0x40 | (rate << 2) | (channels >> 2)],
    ...[((channels & 3) << 6) | (n >> 11), (n >> 3) & 255, ((n & 7) << 5) | 31, 0xfc],
  ];
}

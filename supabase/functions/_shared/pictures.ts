// Pictures as they are, for a weak connection: as text in JSON they're a third bigger. The body is four bytes with the length of
// what comes next, the rest of the question as JSON (each picture's `jpeg` is its size), and then the pictures one after the other.
// Shared by the app, which packs, and look and split-video, which open it.

export const PACKED = 'application/octet-stream';

type Asked = { frames: { time: number; jpeg: string }[] };

export function pack({ frames, ...rest }: Asked): Uint8Array<ArrayBuffer> {
  const pictures = frames.map((f) => atob(f.jpeg));
  const what = new TextEncoder().encode(
    JSON.stringify({
      ...rest,
      frames: frames.map((f, i) => ({ time: f.time, jpeg: pictures[i].length })),
    }),
  );
  const all = new Uint8Array(4 + what.length + pictures.reduce((n, p) => n + p.length, 0));
  new DataView(all.buffer).setUint32(0, what.length);
  all.set(what, 4);
  let at = 4 + what.length;
  for (const picture of pictures)
    for (let i = 0; i < picture.length; i++) all[at++] = picture.charCodeAt(i);
  return all;
}

/** The question back as it would have been in JSON. Throws when it isn't one. */
export function unpack(all: Uint8Array): Record<string, unknown> {
  const length = new DataView(all.buffer, all.byteOffset).getUint32(0);
  const what = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + length)));
  let at = 4 + length;
  const frames = what.frames.map(({ time, jpeg }: { time: number; jpeg: number }) => {
    const picture = all.subarray(at, (at += jpeg));
    if (!Number.isInteger(jpeg) || jpeg < 0 || picture.length < jpeg) throw new Error('Cut short');
    let text = '';
    for (let i = 0; i < picture.length; i += 8192)
      text += String.fromCharCode(...picture.subarray(i, i + 8192));
    return { time, jpeg: btoa(text) };
  });
  return { ...what, frames };
}

/** What a request asks, packed or not; nothing when it can't be read. */
export async function asked(req: Request): Promise<Record<string, unknown>> {
  try {
    if (!req.headers.get('content-type')?.startsWith(PACKED)) return await req.json();
    return unpack(new Uint8Array(await req.arrayBuffer()));
  } catch {
    return {};
  }
}

/** Tells the phone how long the server had it, so that it knows what the connection took. `since`: when all of it was here. */
export const took = (since: number) => ({ headers: { 'x-took': String(Date.now() - since) } });

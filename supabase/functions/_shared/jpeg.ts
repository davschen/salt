/** A picture small enough to compare: red, green and blue for each pixel, 0 to 255. */
export type Tiny = { width: number; height: number; rgb: Uint8ClampedArray };

type Table = { counts: Uint8Array; values: Uint8Array };
type Part = {
  id: number;
  h: number;
  v: number;
  table: number;
  quant: number;
  dc: number;
  ac: number;
};

/**
 * A JPEG at an eighth of its size. A JPEG stores each 8 x 8 block's average first, so this reads
 * those and skips the rest: far cheaper than decoding the picture, which a server function hasn't
 * the time for with hundreds of frames. Ordinary (baseline) JPEGs only, as phones write them;
 * throws at anything else.
 */
export function tinyJpeg(data: Uint8Array): Tiny {
  const quant: number[] = [];
  const dcTables: Table[] = [];
  const acTables: Table[] = [];
  const parts: Part[] = [];
  let [width, height, restart] = [0, 0, 0];
  const word = (at: number) => (data[at] << 8) | data[at + 1];

  let at = 2;
  for (;;) {
    if (data[at] !== 0xff) throw new Error('Not a JPEG');
    const marker = data[at + 1];
    const end = at + 2 + word(at + 2);
    let p = at + 4;
    if (marker === 0xdb) {
      while (p < end) {
        const [wide, id] = [data[p] >> 4, data[p] & 15];
        // Only the average's own entry matters.
        quant[id] = wide ? word(p + 1) : data[p + 1];
        p += 1 + (wide ? 128 : 64);
      }
    } else if (marker === 0xc4) {
      while (p < end) {
        const [ac, id] = [data[p] >> 4, data[p] & 15];
        const counts = data.subarray(p + 1, p + 17);
        const size = counts.reduce((a, b) => a + b, 0);
        (ac ? acTables : dcTables)[id] = { counts, values: data.subarray(p + 17, p + 17 + size) };
        p += 17 + size;
      }
    } else if (marker === 0xdd) restart = word(p);
    else if (marker === 0xc0 || marker === 0xc1) {
      [height, width] = [word(p + 1), word(p + 3)];
      for (let i = 0; i < data[p + 5]; i++) {
        const c = p + 6 + i * 3;
        parts.push({
          ...{ id: data[c], h: data[c + 1] >> 4, v: data[c + 1] & 15, table: 0, dc: 0, ac: 0 },
          quant: data[c + 2],
        });
      }
    } else if (marker >= 0xc2 && marker <= 0xcf) throw new Error('Not a baseline JPEG');
    else if (marker === 0xda) {
      for (let i = 0; i < data[p]; i++) {
        const part = parts.find((c) => c.id === data[p + 1 + i * 2]);
        if (part) [part.dc, part.ac] = [data[p + 2 + i * 2] >> 4, data[p + 2 + i * 2] & 15];
      }
      at = end;
      break;
    }
    at = end;
  }
  if (!parts.length || !width) throw new Error('Not a JPEG');

  // The bits, with the zero byte that follows every 0xff in them left out.
  let [bits, left] = [0, 0];
  const bit = () => {
    if (!left) {
      bits = data[at++] ?? 0;
      if (bits === 0xff && data[at] === 0) at++;
      left = 8;
    }
    left--;
    return (bits >> left) & 1;
  };
  const symbol = ({ counts, values }: Table) => {
    let [code, first, index] = [0, 0, 0];
    for (let length = 0; length < 16; length++) {
      code |= bit();
      const count = counts[length];
      if (code - first < count) return values[index + code - first];
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new Error('Broken JPEG');
  };
  const number = (size: number) => {
    let n = 0;
    for (let i = 0; i < size; i++) n = (n << 1) | bit();
    return size && n < 1 << (size - 1) ? n - (1 << size) + 1 : n;
  };

  const [h, v] = [Math.max(...parts.map((c) => c.h)), Math.max(...parts.map((c) => c.v))];
  const [across, down] = [Math.ceil(width / (8 * h)), Math.ceil(height / (8 * v))];
  const planes = parts.map((c) => new Float32Array(across * c.h * down * c.v));
  const last = parts.map(() => 0);
  for (let unit = 0; unit < across * down; unit++) {
    if (restart && unit && unit % restart === 0) {
      left = 0;
      while (!(data[at] === 0xff && data[at + 1] >= 0xd0 && data[at + 1] <= 0xd7)) {
        if (at++ > data.length) throw new Error('Broken JPEG');
      }
      at += 2;
      last.fill(0);
    }
    const [ux, uy] = [unit % across, Math.floor(unit / across)];
    parts.forEach((c, i) => {
      for (let block = 0; block < c.h * c.v; block++) {
        last[i] += number(symbol(dcTables[c.dc]));
        const x = ux * c.h + (block % c.h);
        const y = uy * c.v + Math.floor(block / c.h);
        planes[i][y * across * c.h + x] = (last[i] * quant[c.quant]) / 8 + 128;
        // The rest of the block, only to get past it.
        for (let k = 1; k < 64; k++) {
          const rs = symbol(acTables[c.ac]);
          if (rs === 0) break;
          k += rs >> 4;
          for (let n = rs & 15; n > 0; n--) bit();
        }
      }
    });
  }

  const [w, tall] = [Math.floor(width / 8), Math.floor(height / 8)];
  const rgb = new Uint8ClampedArray(w * tall * 3);
  const value = (i: number, x: number, y: number) => {
    const c = parts[i];
    const [px, py] = [Math.floor((x * c.h) / h), Math.floor((y * c.v) / v)];
    return planes[i][py * across * c.h + px];
  };
  for (let y = 0; y < tall; y++)
    for (let x = 0; x < w; x++) {
      const light = value(0, x, y);
      const [cb, cr] = parts.length === 3 ? [value(1, x, y) - 128, value(2, x, y) - 128] : [0, 0];
      rgb.set(
        [light + 1.402 * cr, light - 0.344 * cb - 0.714 * cr, light + 1.772 * cb],
        (y * w + x) * 3,
      );
    }
  return { width: w, height: tall, rgb };
}

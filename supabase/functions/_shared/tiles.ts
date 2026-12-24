// Cuts Mux's storyboard (small pictures of a whole video in one image) into single pictures.
import { Buffer } from 'node:buffer';

import jpeg from 'npm:jpeg-js@0.4.4';

type Board = { tile_width: number; tile_height: number; tiles: { x: number; y: number }[] };

export function cutTiles(image: Uint8Array, { tile_width: w, tile_height: h, tiles }: Board) {
  const all = jpeg.decode(image, { useTArray: true, maxMemoryUsageInMB: 200 });
  return tiles.map(({ x, y }) => {
    const data = new Uint8Array(w * h * 4);
    for (let row = 0; row < h; row++) {
      const from = ((y + row) * all.width + x) * 4;
      data.set(all.data.subarray(from, from + w * 4), row * w * 4);
    }
    return Buffer.from(jpeg.encode({ data, width: w, height: h }, 85).data).toString('base64');
  });
}

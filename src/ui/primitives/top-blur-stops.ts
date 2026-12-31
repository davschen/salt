type Stops = readonly [number, number, ...number[]];
type Colors = readonly [string, string, ...string[]];

/** Where along its height, from the phone's edge. */
export const stops: Stops = [0, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
/** An even end: it leaves and arrives without a corner, so no line shows. The blur reaches a little further. */
const PARTS = {
  color: [0.94, 0.9, 0.82, 0.68, 0.48, 0.26, 0.08, 0],
  blur: [1, 1, 0.98, 0.92, 0.76, 0.48, 0.17, 0],
};

const hex = (part: number) =>
  Math.round(part * 255)
    .toString(16)
    .padStart(2, '0');

/** `color`, thinning out over `stops`. */
export const thinning = (color: string, what: keyof typeof PARTS) => ({
  colors: PARTS[what].map((part) => `${color}${hex(part)}`) as unknown as Colors,
});

/** The longest a new recipe's video can be, in seconds (the owner, 2026-12-23). */
export const LONGEST = 600;
/** A few seconds over is fine. */
export const tooLong = (seconds: number) => seconds > LONGEST + 5;

const RATES = [96, 88.2, 64, 48, 44.1, 32, 24, 22.05, 16, 12, 11.025, 8, 7.35];
/** How long an .aac file (ADTS, as the phone sends) plays, by counting its frames. */
export function aacSeconds(bytes: Uint8Array): number {
  let [at, seconds] = [0, 0];
  while (at + 7 <= bytes.length && bytes[at] === 0xff && (bytes[at + 1] & 0xf6) === 0xf0) {
    const size = ((bytes[at + 3] & 3) << 11) | (bytes[at + 4] << 3) | (bytes[at + 5] >> 5);
    const rate = RATES[(bytes[at + 2] >> 2) & 15];
    if (size < 7 || !rate) break;
    seconds += (1024 * ((bytes[at + 6] & 3) + 1)) / (rate * 1000);
    at += size;
  }
  return seconds;
}

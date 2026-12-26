/** Nothing to go by: a weak phone connection, in kilobytes a second. */
const WEAK = 40;
/** About what the server takes to look at pictures or listen, which isn't the connection's. */
const SERVER = 2500;

/**
 * How fast this phone is sending, from the pictures and the sound that went before. They go beside each other, so it's all
 * of them over the time from the first to the last answer.
 */
export function pace() {
  let [kilobytes, from, to] = [0, Infinity, 0];
  return {
    sent: (size: number, began: number, ended: number) => {
      kilobytes += size / 1000;
      from = Math.min(from, began);
      to = Math.max(to, ended);
    },
    /** How long this much will be on its way, in ms. */
    takes: (size: number) => {
      const speed = kilobytes ? kilobytes / (Math.max(to - from - SERVER, 300) / 1000) : WEAK;
      return (size / 1000 / speed) * 1000;
    },
  };
}

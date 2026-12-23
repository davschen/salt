/** You've used up a day's worth of something that costs salt money (`docs/limits.md`). */
export class Limited extends Error {
  constructor() {
    super('That’s all Salt can do for you today. Your work is saved here: carry on tomorrow.');
  }
}

/** The error for an answer from one of our functions that isn't good. */
export const failure = (name: string, status?: number) =>
  status === 429 ? new Limited() : new Error(`${name} ${status}`);

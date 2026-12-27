/** You've used up a day's worth of something that costs salt money (`docs/limits.md`). */
export class Limited extends Error {
  constructor() {
    super('That’s all Salt can do for you today. Your work is saved here: carry on tomorrow.');
  }
}

/** It isn't there any more, or never was. Asking again won't bring it back (see `queryClient`). */
export class Gone extends Error {}

/** Nobody new can subscribe right now (`docs/going-live.md`, "The switch that stops it"). Who pays keeps what they have. */
export class Closed extends Error {
  constructor(why = 'Subscribing is closed for a moment. Try again later.') {
    super(why);
  }
}

/** They haven't said yes to an AI company getting their video: ask (`sayAIYes` on `useMe`), then again. */
export class AskFirst extends Error {
  constructor() {
    super('Salt asks before it reads your video.');
  }
}

/** Their bank needs a sign-in code typed just now, sent to `email`: `sendCode`, `verifyCode`, then again. */
export class CodeFirst extends Error {
  constructor(readonly email: string) {
    super('A new code first');
  }
}

/** The error for an answer from one of our functions that isn't good. */
export const failure = (name: string, status?: number) =>
  status === 429 ? new Limited() : status === 428 ? new AskFirst() : new Error(`${name} ${status}`);

import type { Seen } from '../../supabase/functions/_shared/look';
import type { Cue } from '../../supabase/functions/_shared/split-video';

/** Shared data types. When Supabase arrives, these describe its rows as the app sees them. */

export type Access = 'paid' | 'free';

export type Creator = {
  id: string;
  name: string;
  photo?: string;
  bio: string;
  /** Their address on the web, after cookwithsalt.com/. None before their first recipe. */
  link?: string;
  /** Monthly subscription price in US dollars, set by the creator. */
  price: number;
  subscribers: number;
  /** When they joined salt (ISO date). */
  joined?: string;
  /** Days of free trial new subscribers get (0, 7 or 14); none when missing. */
  trialDays?: number;
  /** salt's fee in percent (0 for founding creators) and its last day; 10% after it. */
  feePercent?: number;
  /** Default for "Email this to my subscribers" when publishing; on when missing. */
  emailOnPublish?: boolean;
  feeUntil?: string | null;
  /** Has posted something paid, so there's something to subscribe to. Known on their own page. */
  hasPaid?: boolean;
};

/** A recipe's video: a real file or URL, or (no uri) a sample stand-in. */
/** A recipe's video: `uri` streams it, `poster` is a still from it (both signed, short-lived). */
export type Media = { uri?: string; poster?: string; duration: number };

/** "1½ tsp kosher salt" → { qty: 1.5, unit: 'tsp', name: 'kosher salt' }. qty null: no amount. */
export type Ingredient = {
  qty: number | null;
  unit: string;
  name: string;
  /** Salt estimated the amount, and its creator hasn't checked it. */
  guess?: true;
};

/** A chapter of the video: where it starts (seconds), its one line, and what goes in at that step. */
export type Chapter = {
  start: number;
  text: string;
  ingredients: Ingredient[];
  /** How long it takes and waits; none when it's just something to do. */
  timing?: Timing | null;
};

/** A step's timing: hands-on work, then a wait, once or several times over. */
export type Timing = {
  /** What's waiting, on its timer: "Pasta". */
  label: string;
  /** What goes on while its timer runs: "Rise"; for something done again, what you do: "Fold". */
  verb: string;
  /** What you do in the step, on its own: "Shape". Not there in recipes read before 2026-12-24. */
  does?: string;
  /** Seconds of work, each time. */
  handsOn: number;
  /**
   * The wait after each time, in seconds, and how far it can stretch. None: no wait at all. `overnight`:
   * until the next day, however long that is; its `wait` only stands in for it.
   */
  rounds: { wait: number; min?: number; max?: number; overnight?: true }[];
  /** Nobody says how long it cooks: our guess in seconds, to plan with. Never a timer. */
  about?: number;
  /** Chapter positions that must finish first. */
  needs: number[];
};

export type Recipe = {
  id: string;
  title: string;
  description: string;
  creator: Creator;
  access: Access;
  /** Hand-picked by the owner for Salt picks. */
  pick: boolean;
  postedAt: string;
  likes: number;
  /** How many people have it on their calendar (shown to its creator). */
  onCalendars: number;
  cookCount: number;
  serves: number;
  /** With an intro, chapter 0 is "Intro" and the rest are Step 1, 2...; without, Step 1, 2, 3... */
  intro: boolean;
  chapters: Chapter[];
  media: Media;
  /** The moment of its video it's shown by, and Salt's picks for that, the best first (up to four). */
  coverAt?: number;
  covers?: number[];
  /** Who made the video, when it isn't the creator's own (licensed demo clips). */
  credit?: string;
  /** Salt took it down, and why: only its creator still sees it. */
  takenDown?: string;
};

/** Someone who finished the recipe in cook mode; some post a photo of what they made. */
export type Cook = { id: string; name: string; cookedAt: string; photo: boolean };

/** Someone to follow, with how many recipes they have to watch. */
export type ToFollow = { creator: Creator; recipes: number };

/** How your subscribers changed since a moment, and the (up to five) recipes that brought the most. */
export type Growth = {
  joined: number;
  cancelled: number;
  /** Who pays what now, in cents a period; people in a free trial aren't in it. */
  paying: { plan: 'month' | 'year'; cents: number; people: number }[];
  /** Payments that went back to a subscriber, newest first: what you're without, in cents. `disputed`: through their bank. */
  back: { at: string; cents: number; disputed: boolean }[];
  recipes: { id: string; title: string; poster?: string; joined: number }[];
};

/** A photo of what someone made with a recipe. They can cook it, and show it, many times. */
export type Made = {
  id: string;
  /** None in the sample. */
  uri?: string;
  at: string;
  who: { id: string; name: string; photo?: string };
  mine: boolean;
  /** Yours, still on its way up: it can't be taken away yet. */
  sending?: boolean;
};

/** A comment; `userId` says whose it is (only they can delete it). */
export type Comment = {
  id: string;
  userId?: string;
  name: string;
  photo?: string;
  /** Empty when it's `locked`. */
  text: string;
  /** Its creator's answer on a paid recipe you don't subscribe to: its words aren't here. */
  locked?: true;
  /** The second of the video it's about, and the number of the step that has it now. Neither: the whole recipe. */
  moment?: number;
  step?: number;
  at: string;
  /** The comment this answers. One level: a reply to a reply answers the same comment. */
  replyTo?: string;
};

/** What salt tells you about: a new recipe, a reply to you, a comment on your recipe, new subscribers, money on its way. */
/** `payoutNeeds`: Stripe needs something more from you to keep paying out. It can't be turned off. */
export type NewsKind = 'recipe' | 'reply' | 'comment' | 'subscriber' | 'payout' | 'payoutNeeds';
export type News = {
  id: string;
  kind: NewsKind;
  at: string;
  /** You haven't seen it yet. */
  isNew: boolean;
  /** Who it's about; none for a payout. */
  person?: { id: string; name: string; photo?: string };
  /** How many more than `person` (a day's new subscribers come as one). */
  others: number;
  recipe?: { id: string; title: string; poster?: string };
  /** The reply or comment, its words (none: they're for subscribers), and the step it's on. */
  commentId?: string;
  text?: string;
  step?: number;
  /** A payout, in dollars. */
  amount?: number;
};

export type Feed = { picks: Recipe[]; latest: Recipe[] };

export type Meal = 'breakfast' | 'lunch' | 'dinner';
/** The meals in the order a day shows them. */
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner'];

/**
 * A recipe on your calendar: on a day and meal, or with no day yet ("Anytime"). A recipe can be
 * on several days; a day can hold several recipes.
 */
export type CalendarEntry = {
  id: string;
  recipeId: string;
  /** "2026-12-22"; null is Anytime. */
  day: string | null;
  meal: Meal;
  /** When it should be ready (ISO), if not at the meal's usual time. */
  readyAt?: string | null;
  /** Starts you chose, in minutes after midnight, by the step a part begins with. */
  begins?: Record<number, number> | null;
  createdAt: string;
};

/** What can be reported. */
export type ReportKind = 'recipe' | 'comment' | 'person' | 'photo';
export type NewReport = { kind: ReportKind; id: string; reason: string; note: string };
/** A reported thing with all its reports, as only salt's owner sees it. */
export type Reported = {
  kind: ReportKind;
  id: string;
  /** The recipe's title (a photo's too), the comment's words, or the person's name. */
  title: string;
  by: { id: string; name: string };
  /** The recipe to open: itself, or the one the comment or photo is on. */
  recipeId?: string;
  poster?: string;
  /** The newest report. */
  at: string;
  reports: { reason: string; by: string; note: string; at: string }[];
};
/**
 * `keep` closes its reports; `takeDown` hides it too (a person: suspends them). `undo`, right after,
 * opens them again; `restore`, any time later, only makes it visible.
 */
export type Settle = {
  kind: ReportKind;
  id: string;
  action: 'keep' | 'takeDown' | 'undo' | 'restore';
};
/** Something salt took down, with the reports it went by. */
export type TakenDown = Reported & { settledAt: string };

/** Some recipes, newest first. `next` gets the ones after them; null: that's all. */
export type Page = { recipes: Recipe[]; next: string | null };

export type SearchResults = { recipes: Recipe[]; creators: Creator[] };

/** What a Substack import did (Import paying fans). */
export type ImportResult = {
  /** Paying subscribers found in the file. */
  paid: number;
  /** Of those, how many already have a salt account. */
  matched: number;
  added: number;
  removed: number;
  /** When the free bridge ends for everyone on the list (ISO). */
  expiresAt: string;
};

/** Someone who subscribes to you, as you see them (Your subscribers). */
export type Subscriber = {
  name: string;
  email: string;
  plan: 'month' | 'year';
  /** ISO date-time. */
  startedAt: string;
  source: 'salt' | 'substack';
};

export type { Cue, Seen };

/** What Stripe's sign-up inside the app needs: never keep or log the secret. */
export type PayoutSession = { secret: string; key: string };

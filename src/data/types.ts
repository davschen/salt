/** Shared data types. When Supabase arrives, these describe its rows as the app sees them. */

export type Access = 'paid' | 'free';

export type Creator = {
  id: string;
  name: string;
  photo?: string;
};

/** Until real video exists, media is a sample stand-in with a hue shift so cards differ. */
export type Media = { kind: 'sample'; hue: number } | { kind: 'video'; url: string };

export type Recipe = {
  id: string;
  title: string;
  creator: Creator;
  access: Access;
  /** Hand-picked by the owner for Salt picks. */
  pick: boolean;
  postedAt: string;
  likes: number;
  cookCount: number;
  media: Media;
};

/** Someone who finished the recipe in cook mode; some post a photo of what they made. */
export type Cook = {
  id: string;
  name: string;
  cookedAt: string;
  photo: boolean;
};

export type Feed = { picks: Recipe[]; latest: Recipe[] };

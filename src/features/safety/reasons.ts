import type { ReportKind } from '@/data';

/** Why you'd report something. The words are what salt's owner reads. */
export const REASONS: Record<ReportKind, string[]> = {
  recipe: [
    'It’s someone else’s video',
    'It’s spam, or not a recipe',
    'The food could make someone ill',
    'Nudity or violence',
    'Hate or harassment',
    'Something else',
  ],
  comment: ['Hate or harassment', 'It’s spam', 'The advice could hurt someone', 'Something else'],
  photo: [
    'It’s someone else’s photo',
    'It isn’t this recipe',
    'Nudity or violence',
    'Hate or harassment',
    'Something else',
  ],
  person: [
    'They’re pretending to be someone',
    'They post other people’s videos',
    'Hate or harassment',
    'It’s a fake or spam account',
    'Something else',
  ],
};

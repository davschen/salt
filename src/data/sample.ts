import { parseIngredient } from '@/lib/ingredients';

import type { Chapter, Comment, Cook, Creator, Recipe } from './types';

/**
 * Sample data with early-days numbers (a new app: tens of likes, a handful of cooks). Times are
 * relative to now so "2 days ago" stays true. Replaced by Supabase later.
 */
const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
const ch = (start: number, text: string, ...ings: string[]): Chapter => ({
  start,
  text,
  ingredients: ings.map(parseIngredient),
});

export const ME: Creator = { id: 'c-you', name: 'You', bio: '', price: 5, subscribers: 0 };

export const SAMPLE_CREATORS: Creator[] = [
  {
    id: 'c-maria',
    name: "Maria's kitchen",
    bio: 'Weeknight dinners with restaurant tricks. Ex line cook, now home in Oakland.',
    price: 5,
    subscribers: 41,
  },
  {
    id: 'c-theo',
    name: 'Theo cooks',
    bio: 'Pasta, butter, and patience.',
    price: 4,
    subscribers: 12,
  },
  {
    id: 'c-priya',
    name: 'Priya at home',
    bio: 'Vegetables first. Spice cabinet second. Always under an hour.',
    price: 5,
    subscribers: 27,
  },
  {
    id: 'c-kenji',
    name: 'Kenji Park',
    bio: 'Japanese home cooking, explained slowly.',
    price: 6,
    subscribers: 63,
  },
  { id: 'c-ana', name: 'Ana bakes', bio: 'Cakes that forgive you.', price: 5, subscribers: 19 },
];
const [maria, theo, priya, kenji, ana] = SAMPLE_CREATORS;

const base = { saves: 0, pick: false, intro: true, serves: 4 };

export const SAMPLE_RECIPES: Recipe[] = [
  {
    ...base,
    id: 'r-chicken',
    title: 'Crispy garlic chicken',
    description: 'Weeknight chicken with skin like glass and a pan sauce that makes itself.',
    creator: maria,
    access: 'paid',
    pick: true,
    postedAt: ago(48),
    likes: 34,
    saves: 11,
    cookCount: 5,
    media: { duration: 204, hue: 0 },
    chapters: [
      ch(
        0,
        'Salt the thighs, crisp them skin-down in a cold pan, then baste with garlic, thyme and lemon.',
      ),
      ch(
        18,
        'Pat the thighs dry and salt them well.',
        '6 bone-in chicken thighs',
        '1½ tsp kosher salt',
      ),
      ch(
        52,
        'Lay them skin-down in a cold pan and leave them alone until crackly.',
        '1 tbsp olive oil',
      ),
      ch(
        110,
        'Flip, add smashed garlic and thyme, and spoon the fat over.',
        '1 head garlic',
        '4 sprigs thyme',
      ),
      ch(160, 'Squeeze the lemon over and let it rest before serving.', '1 lemon'),
    ],
  },
  {
    ...base,
    id: 'r-gnocchi',
    title: 'Brown butter gnocchi',
    description: 'Store-bought gnocchi, pan-fried until golden, in sage brown butter.',
    creator: theo,
    access: 'free',
    pick: true,
    postedAt: ago(5),
    likes: 9,
    saves: 3,
    cookCount: 1,
    serves: 2,
    media: { duration: 132, hue: -18 },
    chapters: [
      ch(0, 'Crisp the gnocchi in a dry pan, then toss in brown butter and sage.'),
      ch(
        14,
        'Fry the gnocchi in a hot pan until golden on two sides.',
        '500 g gnocchi',
        '1 tbsp olive oil',
      ),
      ch(
        58,
        'Add butter and sage and cook until it smells like toffee.',
        '4 tbsp butter',
        '12 sage leaves',
      ),
      ch(98, 'Finish with lemon and parmesan.', '½ lemon', '30 g parmesan'),
    ],
  },
  {
    ...base,
    id: 'r-corn',
    title: 'Charred corn salad',
    description: 'Blistered corn, lime, chili and a lot of herbs.',
    creator: priya,
    access: 'free',
    postedAt: ago(26),
    likes: 12,
    saves: 4,
    cookCount: 2,
    media: { duration: 96, hue: 28 },
    chapters: [
      ch(0, 'Char the corn hard, then dress it while it is still warm.'),
      ch(12, 'Char the kernels in a dry pan without stirring.', '4 ears corn'),
      ch(44, 'Toss with lime, chili and salt.', '2 limes', '1 red chili', '1 tsp salt'),
      ch(70, 'Fold in herbs and feta.', '1 bunch cilantro', '100 g feta'),
    ],
  },
  {
    ...base,
    id: 'r-salmon',
    title: 'Miso glazed salmon',
    description: 'Broiled salmon under a sweet, salty miso glaze. Ten minutes of work.',
    creator: kenji,
    access: 'paid',
    postedAt: ago(72),
    likes: 58,
    saves: 17,
    cookCount: 8,
    media: { duration: 168, hue: -34 },
    chapters: [
      ch(0, 'Brush salmon with miso glaze and broil until it blisters.'),
      ch(16, 'Whisk the glaze.', '3 tbsp white miso', '2 tbsp mirin', '1 tbsp honey'),
      ch(60, 'Brush it over the fillets.', '4 salmon fillets'),
      ch(104, 'Broil close to the heat until the edges char.'),
    ],
  },
  {
    ...base,
    id: 'r-dal',
    title: 'Weeknight dal',
    description: 'Red lentils, a sizzling tadka, and rice. Dinner in thirty minutes.',
    creator: priya,
    access: 'free',
    postedAt: ago(96),
    likes: 6,
    saves: 2,
    cookCount: 0,
    media: { duration: 150, hue: 14 },
    chapters: [
      ch(0, 'Simmer red lentils soft, then pour over a sizzling spiced butter.'),
      ch(
        15,
        'Simmer the lentils with turmeric until they fall apart.',
        '1 cup red lentils',
        '1 tsp turmeric',
        '4 cups water',
      ),
      ch(
        70,
        'Sizzle cumin, garlic and chili in ghee.',
        '2 tbsp ghee',
        '1 tsp cumin seeds',
        '3 cloves garlic',
      ),
      ch(118, 'Pour the tadka over and finish with lemon.', '½ lemon', 'Salt to taste'),
    ],
  },
  {
    ...base,
    id: 'r-cake',
    title: 'Olive oil cake',
    description: 'A plain, perfect cake that keeps for days.',
    creator: ana,
    access: 'paid',
    postedAt: ago(170),
    likes: 21,
    saves: 9,
    cookCount: 3,
    serves: 8,
    media: { duration: 240, hue: -8 },
    chapters: [
      ch(0, 'Whisk, pour, bake. The olive oil does the rest.'),
      ch(20, 'Whisk eggs and sugar until pale.', '3 eggs', '1 cup sugar'),
      ch(
        80,
        'Stream in the oil, then the milk and zest.',
        '¾ cup olive oil',
        '¾ cup milk',
        '1 orange',
      ),
      ch(140, 'Fold in the dry ingredients.', '1¾ cups flour', '2 tsp baking powder', '½ tsp salt'),
      ch(190, 'Bake until a skewer comes out clean.'),
    ],
  },
];

const cook = (id: string, name: string, hours: number, photo: boolean): Cook => ({
  id,
  name,
  cookedAt: ago(hours),
  photo,
});

export const SAMPLE_COOKS: Record<string, Cook[]> = {
  'r-chicken': [
    cook('k1', 'Sam Patel', 5, true),
    cook('k2', 'Ana Ruiz', 22, true),
    cook('k3', 'Lena Brandt', 2, false),
    cook('k4', 'Jun Okafor', 20, false),
    cook('k5', 'Marco Silva', 30, false),
  ],
  'r-gnocchi': [cook('k6', 'Ivy Chen', 1, true)],
  'r-corn': [cook('k7', 'Ben Torres', 8, true), cook('k8', 'Noor Haddad', 3, false)],
  'r-salmon': [
    cook('k9', 'Rosa Diaz', 6, true),
    cook('k10', 'Ana Ruiz', 22, true),
    cook('k11', 'Tom Weller', 50, true),
    cook('k12', 'Ivy Chen', 4, false),
    cook('k13', 'Dev Shah', 24, false),
    cook('k14', 'Lena Brandt', 26, false),
    cook('k15', 'Kofi Mensah', 52, false),
    cook('k16', 'Hana Mori', 55, false),
  ],
  'r-dal': [],
  'r-cake': [
    cook('k17', 'Mia Laurent', 72, true),
    cook('k18', 'Sam Patel', 48, false),
    cook('k19', 'Theo Grant', 120, false),
  ],
};

const comment = (id: string, name: string, text: string, hours: number): Comment => ({
  id,
  name,
  text,
  at: ago(hours),
});

export const SAMPLE_COMMENTS: Record<string, Comment[]> = {
  'r-chicken': [
    comment('m1', 'Ana Ruiz', 'Made this twice this week. The cold pan trick is everything.', 20),
    comment('m2', 'Theo Grant', 'Would boneless work if I cut the time?', 9),
    comment('m3', 'Priya Shah', 'The baste at step 3 is so satisfying to watch.', 3),
  ],
  'r-salmon': [comment('m4', 'Dev Shah', 'Used maple instead of honey. Great.', 30)],
};

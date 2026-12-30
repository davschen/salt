import { parseIngredient } from '@/lib/ingredients';

import { dayOf } from './days';
import type {
  CalendarEntry,
  Chapter,
  Comment,
  Cook,
  Creator,
  Recipe,
  Subscriber,
  Timing,
} from './types';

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

/** Adds timing, written in minutes: each round is [wait, min, max]. */
const timed = (
  chapter: Chapter,
  t: Omit<Timing, 'rounds'> & { rounds: [wait: number, min?: number, max?: number][] },
): Chapter => ({
  ...chapter,
  timing: {
    ...t,
    handsOn: t.handsOn * 60,
    rounds: t.rounds.map(([wait, min, max]) => ({
      wait: wait * 60,
      ...(min && { min: min * 60 }),
      ...(max && { max: max * 60 }),
    })),
  },
});

export const ME: Creator = { id: 'c-you', name: 'You', bio: 'Dinners at home.', joined: '2026-12-01', price: 7, subscribers: 0 };

/** Your sample subscribers (Your subscribers, CSV export). */
export const SAMPLE_SUBSCRIBERS: Subscriber[] = [
  {
    name: 'Ana Ruiz',
    email: 'ana.ruiz@example.com',
    startedAt: '2026-12-14T09:00:00Z',
    source: 'salt',
  },
  {
    name: 'Ben Okafor',
    email: 'ben@example.com',
    startedAt: '2026-12-02T18:30:00Z',
    source: 'salt',
  },
  {
    name: 'Chloé Martin',
    email: 'chloe.m@example.com',
    startedAt: '2026-11-21T12:00:00Z',
    source: 'salt',
  },
];

export const SAMPLE_CREATORS: Creator[] = [
  {
    id: 'c-maria',
    name: "Maria's kitchen",
    link: 'maria',
    bio: 'Weeknight dinners with restaurant tricks. Ex line cook, now home in Oakland.',
    price: 5,
    subscribers: 41,
  },
  {
    id: 'c-theo',
    name: 'Theo cooks',
    bio: '',
    price: 4,
    subscribers: 12,
  },
  {
    id: 'c-priya',
    name: 'Priya at home',
    bio: 'Soups and stews from home. Always under an hour of work.',
    price: 5,
    subscribers: 27,
  },
  {
    id: 'c-kenji',
    name: 'Kenji Park cooks at home',
    bio: 'Japanese home cooking, explained slowly.',
    price: 6,
    subscribers: 63,
  },
  {
    id: 'c-ana',
    name: 'Ana bakes',
    bio: 'Breads and cakes that forgive you.',
    price: 5,
    subscribers: 19,
  },
];
const [maria, theo, priya, kenji, ana] = SAMPLE_CREATORS;

const base = { onCalendars: 0, pick: false, intro: true, serves: 4 };

export const SAMPLE_RECIPES: Recipe[] = [
  {
    ...base,
    id: 'r-chicken',
    title: 'Crispy fried chicken cutlet',
    description:
      'Taiwanese night-market chicken: a long marinade, a craggy starch crust, two minutes in the oil.',
    creator: maria,
    access: 'paid',
    pick: true,
    postedAt: ago(48),
    likes: 34,
    onCalendars: 11,
    cookCount: 5,
    serves: 2,
    credit: 'Video: Lee Kum Kee Kitchen, CC BY 3.0',
    media: { duration: 59 },
    chapters: [
      ch(
        0,
        'Marinate thighs for three hours, press into seasoned starch, and fry until shattering.',
      ),
      ch(
        3.2,
        'Mix the marinade right on the chicken: soy, seasonings, ginger juice, garlic, egg white, wine and a spoon of starch.',
        '2 boneless chicken thighs',
        '1 tbsp light soy sauce',
        '1 tsp chicken powder',
        '½ tsp white pepper',
        '1 tsp sesame oil',
        '1 tsp ginger juice',
        '2 cloves garlic',
        '½ tsp sugar',
        '1 egg white',
        '2 tbsp water',
        '1 tbsp Shaoxing wine',
        '1 tbsp sweet potato starch',
      ),
      ch(30, 'Cover and leave it in the fridge for three hours.'),
      ch(
        33.2,
        'Season the coarse starch, then press each thigh in firmly so the crust has craggy bits.',
        '1 cup coarse sweet potato starch',
        '½ tsp white pepper',
        '1 tsp chicken powder',
      ),
      ch(
        48.4,
        'Fry until deep golden, drain, and dust with white pepper and chili powder.',
        '1 tsp chili powder',
      ),
    ],
  },
  {
    ...base,
    id: 'r-gnocchi',
    title: 'Pork belly egg biscuit',
    description:
      'Crackling pork belly, tomato jam, pimento cheese and a runny egg on a buttermilk biscuit.',
    creator: theo,
    access: 'free',
    pick: true,
    postedAt: ago(5),
    likes: 9,
    onCalendars: 3,
    cookCount: 1,
    serves: 2,
    credit: "Video: Chef's Roll, CC BY 3.0",
    media: { duration: 42 },
    chapters: [
      ch(
        0,
        'Roast pork belly until it crackles, then stack it on a biscuit with jam, cheese and an egg.',
      ),
      ch(
        2,
        'Score and season the belly, dry it on a rack, roast until the skin puffs, then slice thick.',
        '500 g skin-on pork belly',
        '2 tsp kosher salt',
        '1 tsp smoked paprika',
      ),
      ch(
        10,
        'Chop onion, pepper and tomato, cook down with vinegar and sugar, then blend into a jam.',
        '1 onion',
        '1 red pepper',
        '3 tomatoes',
        '60 ml cider vinegar',
        '2 tbsp brown sugar',
      ),
      ch(
        24,
        'Mash cheddar, mayonnaise and pimentos into a spread.',
        '150 g sharp cheddar',
        '3 tbsp mayonnaise',
        '2 tbsp chopped pimentos',
      ),
      ch(28, 'Fry the eggs sunny side up.', '2 eggs', '1 tbsp butter'),
      ch(
        30,
        'Split the biscuits, spread, stack the pork and egg, and press.',
        '2 buttermilk biscuits',
      ),
    ],
  },
  {
    ...base,
    id: 'r-corn',
    title: 'Bitterleaf soup',
    description:
      'Onugbu soup from eastern Nigeria, thickened with cocoyam and finished with washed bitterleaf.',
    creator: priya,
    access: 'free',
    postedAt: ago(26),
    likes: 12,
    onCalendars: 4,
    cookCount: 2,
    serves: 6,
    credit: 'Video: Bigkotech, CC BY-SA 4.0',
    media: { duration: 47 },
    chapters: [
      ch(
        0,
        'Soft cow skin and stockfish, a cocoyam-thickened broth, palm oil, and bitterleaf at the end.',
      ),
      ch(
        2,
        'Boil the cow skin until soft, then add the stockfish.',
        '300 g cow skin',
        '1 dried stockfish',
      ),
      ch(
        8,
        'Stir in the blended cocoyam and ogiri, then pour in the palm oil.',
        '6 cocoyams',
        '1 tbsp ogiri',
        '4 tbsp red palm oil',
      ),
      ch(
        12,
        'Season with salt, stock cubes, crayfish and pepper, and bring it to a boil.',
        '1 tsp salt',
        '2 stock cubes',
        '3 tbsp ground crayfish',
        '1 tsp ground pepper',
      ),
      ch(
        22,
        'Add the washed bitterleaf, break it up by hand, and simmer a few minutes.',
        '2 cups washed bitterleaf',
      ),
    ],
  },
  {
    ...base,
    id: 'r-salmon',
    title: 'Salt onigiri',
    description: 'The rice ball I eat most: salt on the wrap, loose hands, warm nori.',
    creator: kenji,
    access: 'paid',
    postedAt: ago(72),
    likes: 58,
    onCalendars: 17,
    cookCount: 8,
    serves: 2,
    credit: 'Video: Ryuji’s Buzz Recipes, CC BY 4.0',
    media: { duration: 56 },
    chapters: [
      ch(0, 'Salt from high up, fluff the rice, and shape gently so the grains stay loose.'),
      ch(
        2,
        'Lay cling film on the counter and spoon the hot rice onto it.',
        '300 g hot cooked rice',
      ),
      ch(8, 'Salt it generously from high up so it lands evenly.', '½ tsp fine salt'),
      ch(14, 'Fluff with a fork so the steam escapes and the grains stay separate.'),
      ch(26, 'Gather the film and shape a triangle with light pressure. Don’t squeeze.'),
      ch(42, 'Unwrap, wrap in nori, and eat it warm.', '1 sheet nori'),
    ],
  },
  {
    ...base,
    id: 'r-dal',
    title: 'No-water keema curry',
    description:
      'Everything in one container, no water, straight into the microwave. Fifteen minutes.',
    creator: kenji,
    access: 'free',
    postedAt: ago(96),
    likes: 6,
    onCalendars: 2,
    cookCount: 0,
    serves: 2,
    credit: 'Video: Ryuji’s Buzz Recipes, CC BY 4.0',
    media: { duration: 33 },
    chapters: [
      ch(0, 'Mince, tomatoes and curry roux in one container, microwaved, over rice with a yolk.'),
      ch(
        2,
        'Chop half an onion finely and add it to the mince with half a can of tomatoes.',
        '250 g minced beef and pork',
        '½ onion',
        '200 g canned tomatoes',
      ),
      ch(
        6,
        'Add grated garlic, Worcestershire and a pinch of salt, and mix.',
        '1 clove garlic',
        '1 tsp Worcestershire sauce',
        '1 pinch salt',
      ),
      ch(
        14,
        'Top with curry roux and butter, cover loosely with wrap, and microwave until cooked through.',
        '2 blocks curry roux',
        '10 g butter',
      ),
      ch(
        24,
        'Mix well, spoon over rice, and finish with an egg yolk.',
        '2 bowls cooked rice',
        '2 egg yolks',
      ),
    ],
  },
  {
    ...base,
    id: 'r-cake',
    title: 'Tandoor lavash',
    description:
      'Armenian flatbread, stretched over a cushion and slapped onto the wall of a clay oven.',
    creator: ana,
    access: 'paid',
    postedAt: ago(170),
    likes: 21,
    onCalendars: 9,
    cookCount: 3,
    serves: 10,
    credit: 'Video: RG72, CC BY-SA 4.0',
    media: { duration: 48 },
    chapters: [
      ch(0, 'Paper-thin dough, a cushion to carry it, and thirty seconds on a hot tandoor wall.'),
      ch(
        2,
        'Roll the rested dough paper-thin, then lay it over the cushion and stretch it to the edges.',
        '1 kg flour',
        '600 ml warm water',
        '1 tsp salt',
      ),
      ch(14, 'Lean into the tandoor and slap the sheet flat onto the hot wall.'),
      ch(20, 'While it bakes, stretch the next sheet by tossing it from hand to hand.'),
      ch(36, 'Hook the bread out once it blisters and stack it under a cloth to stay soft.'),
    ],
  },
  {
    ...base,
    id: 'r-focaccia',
    title: 'Same-day focaccia',
    description: 'Four easy folds, no kneading, and a crust that crackles. Mostly waiting.',
    creator: ana,
    access: 'free',
    postedAt: ago(400),
    likes: 6,
    cookCount: 0,
    serves: 8,
    media: { duration: 96 },
    chapters: [
      ch(0, 'A wet dough, four folds and a hot oven: focaccia by dinner.'),
      timed(
        ch(
          8,
          'Mix flour, water, yeast and salt until no dry flour is left, then cover.',
          '500 g bread flour',
          '400 g water',
          '1 tsp instant yeast',
          '2 tsp salt',
        ),
        { label: 'Dough', verb: 'Mix', handsOn: 15, rounds: [[45, 45, 60]], needs: [] },
      ),
      timed(ch(28, 'Stretch and fold once every 45 minutes, 4 times, then rest it an hour.'), {
        label: 'Dough',
        verb: 'Fold',
        handsOn: 5,
        rounds: [
          [45, 45, 60],
          [45, 45, 60],
          [45, 45, 60],
          [60, 60, 120],
        ],
        needs: [1],
      }),
      timed(
        ch(44, 'Tip it into an oiled pan and leave it to fill the corners.', '3 tbsp olive oil'),
        {
          label: 'Dough',
          verb: 'Pan',
          handsOn: 5,
          rounds: [[75, 60, 90]],
          needs: [2],
        },
      ),
      timed(
        ch(
          56,
          'Crush the garlic into warm oil with the rosemary.',
          '2 cloves garlic',
          '4 tbsp olive oil',
          '1 sprig rosemary',
        ),
        { label: 'Garlic oil', verb: 'Mix', handsOn: 5, rounds: [], needs: [] },
      ),
      timed(
        ch(
          68,
          'Pour over the oil, dimple with wet fingers, and bake until deep gold.',
          '1 pinch flaky salt',
        ),
        {
          label: 'Focaccia',
          verb: 'Bake',
          handsOn: 10,
          rounds: [[25]],
          needs: [3, 4],
        },
      ),
      timed(ch(84, 'Lift it onto a rack and let it cool before you cut it.'), {
        label: 'Focaccia',
        verb: 'Cool',
        handsOn: 5,
        rounds: [[20, 20, 40]],
        needs: [5],
      }),
    ],
  },
  {
    ...base,
    id: 'r-pizza',
    title: '72-hour pizza',
    description: 'Three days in the fridge do the work: a crust with real flavour.',
    creator: ana,
    access: 'free',
    postedAt: ago(420),
    likes: 9,
    cookCount: 0,
    serves: 4,
    media: { duration: 80 },
    chapters: [
      ch(0, 'Mix it on Wednesday, eat it on Saturday.'),
      timed(ch(6, 'Mix the dough until smooth, then cover.', '600 g bread flour', '390 g water'), {
        label: 'Dough',
        verb: 'Mix',
        handsOn: 20,
        rounds: [[60, 60, 120]],
        needs: [],
      }),
      timed(ch(22, 'Shape four balls and put them in the fridge for three days.'), {
        ...{ label: 'Dough', verb: 'Ball', handsOn: 15, needs: [1] },
        rounds: [[66 * 60, 60 * 60, 72 * 60]],
      }),
      timed(ch(38, 'Take them out to lose their chill.'), {
        ...{ label: 'Dough', verb: 'Warm', does: 'Uncover', handsOn: 5, needs: [2] },
        rounds: [[120, 120, 180]],
      }),
      timed(ch(50, 'Heat the oven as hot as it goes, with a steel inside.'), {
        ...{ label: 'Oven', verb: 'Heat', handsOn: 5, needs: [3] },
        rounds: [[45, 45, 60]],
      }),
      timed(ch(62, 'Stretch, top and bake, one at a time.', '400 g tomatoes', '250 g mozzarella'), {
        label: 'Pizza',
        verb: 'Bake',
        handsOn: 20,
        rounds: [],
        needs: [4],
      }),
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
    comment(
      'm1',
      'Ana Ruiz',
      'Made this twice this week. The three-hour marinade is everything.',
      20,
    ),
    comment('m2', 'Theo Grant', 'Could I air-fry these instead?', 9),
    comment('m3', 'Priya Shah', 'Pressing into the starch at step 3 is so satisfying to watch.', 3),
    // On a step of a paid recipe: everyone reads the question, only subscribers its creator's answer.
    {
      ...comment('m7', 'Hana Mori', 'Can I leave it in the fridge overnight instead?', 8),
      moment: 32,
    },
    {
      ...comment(
        'm8',
        maria.name,
        'Yes, up to a day. Use half the soy so it doesn’t get too salty.',
        7,
      ),
      ...{ userId: maria.id, replyTo: 'm7', moment: 32 },
    },
    { ...comment('m9', 'Kofi Mensah', 'How hot should the oil be?', 6), moment: 53 },
    {
      ...comment('m10', maria.name, '175 °C. A pinch of starch should sizzle right away.', 5),
      ...{ userId: maria.id, replyTo: 'm9', moment: 53 },
    },
    {
      ...comment(
        'm11',
        'Rosa Diaz',
        'Drain them on a rack, not on paper. The crust stays crisp.',
        4,
      ),
      moment: 53,
    },
  ],
  'r-salmon': [
    comment('m4', 'Dev Shah', 'Salting the wrap instead of the rice changed my lunches.', 30),
  ],
  'r-cake': [
    { ...comment('m5', 'Theo Grant', 'How thin is paper-thin? Mine tears.', 6), moment: 8 },
    {
      ...comment('m6', ana.name, 'Thin enough to see your hand. Rest it ten minutes more.', 5),
      ...{ userId: ana.id, replyTo: 'm5', moment: 8 },
    },
  ],
};

/** A sample calendar around today: a few dinners this week, a lunch, and one in Anytime. */
export function sampleCalendar(): CalendarEntry[] {
  const at = (n: number) => dayOf(new Date(Date.now() + n * 86_400_000));
  const made = new Date().toISOString();
  return [
    { id: 'e-1', recipeId: 'r-gnocchi', day: at(0), meal: 'dinner', createdAt: made },
    { id: 'e-2', recipeId: 'r-corn', day: at(1), meal: 'lunch', createdAt: made },
    { id: 'e-3', recipeId: 'r-dal', day: at(1), meal: 'dinner', createdAt: made },
    { id: 'e-4', recipeId: 'r-gnocchi', day: at(4), meal: 'dinner', createdAt: made },
    { id: 'e-5', recipeId: 'r-dal', day: null, meal: 'dinner', createdAt: made },
  ];
}

for (const r of [...SAMPLE_RECIPES]) if (r.creator.id === 'c-theo') SAMPLE_RECIPES.push({ ...r, id: r.id + 'b' }, { ...r, id: r.id + 'c', access: 'paid' });

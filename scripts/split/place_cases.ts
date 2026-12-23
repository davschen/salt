// Pasted recipes, and where each ingredient really goes, marked by hand (2026-12-23). `video`: the
// steps are Salt's own answer for that test video (frozen from a run of score_app). `truth`: the
// ingredient, then each step that uses it (by its words) and how much, if the recipe's amount is
// divided there ('~' when any split will do, as a guess).
type Seen = { text: string; in: string };
export type Case = {
  name: string;
  raw: string;
  /** Salt's steps and what it saw go in: "2 tbsp butter~, salt". */
  salt: Seen[];
  /** Use the paste's own steps, with Salt's as what was seen. */
  own?: true;
  said?: string;
  truth: [string, ...[string, (number | null | '~')?][]][];
};

export const CASES: Case[] = [
  {
    name: 'chicken (video)',
    raw: `Crispy chicken cutlets
2 chicken breasts
Marinade: 1 tbsp soy sauce, 1 tsp chicken powder, 1/2 tsp white pepper, 1 tsp sesame oil, 1 egg, 2 cloves garlic, 1 tsp sugar, 2 tbsp water, 1 tbsp Shaoxing wine, 1 tbsp cornstarch
Coating: 200 g potato starch, 1/2 tsp five-spice powder
oil for frying
chili powder to serve`,
    salt: [
      {
        text: 'Butterfly the chicken breast and marinate it with the seasonings.',
        in: 'chicken breast, 1 tbsp soy sauce, 1 tsp chicken powder, 0.5 tsp white pepper, 1 tsp sesame oil, 1 egg~, minced garlic, sugar, water, Shaoxing wine, starch, five-spice powder',
      },
      {
        text: 'Mix the coating and coat the marinated chicken pieces in it.',
        in: '0.5 tsp white pepper, 1 tsp chicken powder, starch, five-spice powder',
      },
      {
        text: 'Deep-fry the coated chicken until golden and crisp, then drain.',
        in: 'oil for deep-frying',
      },
      {
        text: 'Serve the fried chicken cutlets, sprinkled with white pepper and chili powder.',
        in: 'white pepper, chili powder',
      },
    ],
    truth: [
      ['chicken breast', ['Butterfly']],
      ['soy', ['Butterfly']],
      ['chicken powder', ['Butterfly']],
      ['white pepper', ['Butterfly']],
      ['sesame', ['Butterfly']],
      ['egg', ['Butterfly']],
      ['garlic', ['Butterfly']],
      ['sugar', ['Butterfly']],
      ['water', ['Butterfly']],
      ['wine', ['Butterfly']],
      ['corn ?starch', ['Butterfly']],
      ['potato starch', ['coating']],
      ['five', ['coating']],
      ['^oil|frying', ['Deep-fry']],
      ['chil+i', ['Serve']],
    ],
  },
  {
    name: 'curry (video)',
    raw: `1/2 onion, 200g minced beef, 1/2 can tomatoes, 1 clove garlic, 1 tsp sugar, 1 tbsp worcester sauce, salt, pepper, 2 blocks japanese curry roux, 10g butter, 2 bowls rice, 1 egg yolk, dried parsley`,
    salt: [
      {
        text: 'Chop the onion and mix it with the beef, tomato, garlic, sugar, Worcestershire sauce, salt and pepper.',
        in: '0.5 onion, 160 g minced beef, 0.5 can canned tomato, 1 clove grated garlic, 1 tsp sugar, 1 tsp Worcestershire sauce, salt, black pepper',
      },
      {
        text: 'Add curry roux and butter, cover and microwave, then unwrap and stir.',
        in: '2 pieces curry roux, 10 g butter',
      },
      {
        text: 'Serve the curry over rice and top with an egg yolk and parsley.',
        in: '1 egg yolk, parsley',
      },
    ],
    truth: [
      ['onion', ['Chop']],
      ['beef', ['Chop']],
      ['tomato', ['Chop']],
      ['garlic', ['Chop']],
      ['sugar', ['Chop']],
      ['worcester', ['Chop']],
      ['salt', ['Chop']],
      ['pepper', ['Chop']],
      ['roux', ['Add curry']],
      ['butter', ['Add curry']],
      ['rice', ['Serve']],
      ['egg', ['Serve']],
      ['parsley', ['Serve']],
    ],
  },
  {
    name: 'berry cake (video)',
    raw: `Cake
8 tbsp unsalted butter, softened, plus more for the pan
1 cup sugar, divided
2 eggs + 1 egg white
1 tsp vanilla
1 1/2 cups flour
1 1/2 tsp baking powder
1/2 tsp salt
1/3 cup milk
2 cups mixed berries, plus extra to serve

Lemon cream
1 cup heavy cream
1 lemon, zest and juice
1 1/2 tbsp powdered sugar`,
    salt: [
      {
        text: 'Grease a round cake pan with butter, then beat butter and sugar until light and fluffy.',
        in: 'butter, 8 tbsp unsalted butter, 0.75 cup sugar',
      },
      {
        text: 'Add eggs, vanilla, flour, baking powder, salt and milk; mix until smooth.',
        in: '2 whole eggs, 1 egg white, 1 tsp vanilla extract, 1.5 cup flour, 1.5 tsp baking powder, 0.5 tsp salt, 0.333 cup whole milk',
      },
      { text: 'Fold in the mixed berries by hand.', in: '2 cup mixed berries' },
      {
        text: 'Scrape batter into the pan, tap out bubbles and sprinkle with sugar.',
        in: '0.25 cup sugar',
      },
      { text: 'Bake the cake until golden and set, then cool on a rack.', in: '' },
      {
        text: 'Whip cream with lemon zest, lemon juice and sugar until soft peaks form.',
        in: '1 cup heavy whipping cream, 1 tsp lemon zest, 1 tsp lemon juice, 1.5 tbsp sugar',
      },
      {
        text: 'Slice the cake and serve each piece topped with lemon whipped cream and berries.',
        in: 'berries',
      },
    ],
    truth: [
      ['butter', ['Grease']],
      ['^(?!.*powder).*sugar', ['Grease', 0.75], ['Scrape', 0.25]],
      ['^eggs?$|whole egg', ['Add eggs']],
      ['white', ['Add eggs']],
      ['vanilla', ['Add eggs']],
      ['flour', ['Add eggs']],
      ['baking', ['Add eggs']],
      ['salt', ['Add eggs']],
      ['milk', ['Add eggs']],
      ['berr', ['Fold', 2], ['Slice', null]],
      ['cream', ['Whip']],
      ['lemon', ['Whip']],
      ['powdered', ['Whip']],
    ],
  },
  {
    name: 'prawns (video)',
    raw: `Steamed garlic prawns: 5 big prawns, 80 g vermicelli, a whole head of garlic, 1 red chilli, 2 tbsp neutral oil, 2 tbsp seasoned soy, 1 spring onion`,
    salt: [
      {
        text: 'Soak the glass noodles in warm water until softened, then drain.',
        in: '80 g glass noodles',
      },
      {
        text: 'Finely chop the garlic and chili, then pour hot oil over them and let cool.',
        in: '5 clove garlic, 1 chili, 2 tbsp oil',
      },
      {
        text: 'Trim the prawn legs and antennae, cut along the back, remove the vein, and rinse and pat dry.',
        in: '5 prawns',
      },
      {
        text: 'Spread the drained noodles on a plate, arrange the prawns on top, and spoon the garlic-chili oil into the backs.',
        in: 'garlic-chili oil',
      },
      { text: 'Steam the prawns over water until cooked through.', in: '' },
      {
        text: 'Drizzle the steamed prawns with seasoned soy sauce and sprinkle with chopped scallion.',
        in: '2 tbsp seasoned soy sauce, scallion',
      },
    ],
    truth: [
      ['prawn', ['Trim']],
      ['vermicelli', ['Soak']],
      ['garlic', ['Finely']],
      ['chil+i', ['Finely']],
      ['oil', ['Finely']],
      ['soy', ['Drizzle']],
      ['onion', ['Drizzle']],
    ],
  },
  {
    name: 'tortilla (video, in Spanish)',
    raw: `5 potatoes, 6 eggs, 300 ml olive oil, salt`,
    salt: [
      { text: 'Pelar las patatas y cortarlas en trozos pequeños.', in: '5 patatas~' },
      {
        text: 'Calentar aceite en la sartén y freír las patatas a fuego medio.',
        in: '250 ml aceite de oliva~',
      },
      { text: 'Escurrir las patatas fritas y reservarlas.', in: '' },
      { text: 'Batir los huevos en un bol con sal.', in: '6 huevos~, sal' },
      { text: 'Mezclar las patatas escurridas con el huevo batido.', in: '' },
      {
        text: 'Cuajar la mezcla en la sartén con un poco de aceite.',
        in: '1 tbsp aceite de oliva~',
      },
      { text: 'Dar la vuelta a la tortilla con un plato y dorar el otro lado.', in: '' },
    ],
    truth: [
      ['potato', ['Pelar']],
      ['egg', ['Batir']],
      ['oil', ['Calentar', '~'], ['Cuajar', '~']],
      ['salt', ['Batir']],
    ],
  },
  {
    name: 'hollandaise (video, spoken)',
    raw: `1 egg yolk / 1 tsp water / 1 tsp lemon juice / kosher salt / 1 stick butter / asparagus, poached eggs and toast to serve`,
    said: 'Start by combining an egg yolk, a teaspoon of water, a teaspoon of lemon juice and a pinch of salt in the bottom of a cup. Melt a stick of butter on the stove until it is hot and bubbling. Slowly pour in the butter with the blender running.',
    salt: [
      {
        text: 'Combine egg yolk, water, lemon juice and a pinch of salt in the bottom of a blender cup.',
        in: '1 egg yolk, 1 tsp water, 1 tsp lemon juice, salt',
      },
      { text: 'Melt a stick of butter on the stove until hot and bubbling.', in: '1 stick butter' },
      {
        text: 'Blend the egg mixture with the hand blender while slowly drizzling in the hot butter.',
        in: '',
      },
      { text: 'Spoon the hollandaise over asparagus and poached eggs on toast.', in: '' },
    ],
    truth: [
      ['yolk', ['Combine']],
      ['water', ['Combine']],
      ['lemon', ['Combine']],
      ['salt', ['Combine']],
      ['butter', ['Melt']],
      ['asparagus', ['Spoon']],
      ['poached', ['Spoon']],
      ['toast', ['Spoon']],
    ],
  },
  {
    name: 'coconut curry (words that look alike)',
    raw: `1 tbsp coconut oil
1 tsp mustard seeds
10 curry leaves
2 onions
3 cloves garlic
2 tsp curry powder
400 ml coconut milk
500 g eggplant
1 tbsp soy sauce
1 tbsp sweet chili sauce
salt
coriander`,
    salt: [
      {
        text: 'Heat the oil and crackle the mustard seeds and curry leaves.',
        in: '1 tbsp oil~, mustard seeds, curry leaves',
      },
      { text: 'Soften the onion and garlic until golden.', in: '1 onion~, garlic' },
      { text: 'Stir in the spice and toast for a minute.', in: '1 tbsp yellow spice powder~' },
      {
        text: 'Pour in the white liquid with the eggplant and simmer until soft.',
        in: '1 can milk~, eggplant',
      },
      {
        text: 'Season with the dark sauce, the red sauce and salt.',
        in: 'dark sauce, red sauce, salt',
      },
      { text: 'Scatter with herbs and serve.', in: 'herbs' },
    ],
    truth: [
      ['coconut oil', ['Heat']],
      ['mustard', ['Heat']],
      ['leaves', ['Heat']],
      ['onion', ['Soften']],
      ['garlic', ['Soften']],
      ['curry powder', ['Stir']],
      ['milk', ['Pour']],
      ['eggplant', ['Pour']],
      ['soy', ['Season']],
      ['chil+i', ['Season']],
      ['salt', ['Season']],
      ['coriander', ['Scatter']],
    ],
  },
  {
    name: 'butter seen twice (on screen only)',
    raw: `4 chicken thighs, 6 tbsp butter, 4 cloves garlic, 1 tbsp olive oil, 120 ml chicken stock, 1 lemon, parsley, salt and pepper`,
    salt: [
      { text: 'Season the chicken on both sides.', in: '4 chicken thighs, salt, pepper' },
      {
        text: 'Sear the chicken in oil and butter until golden, then set aside.',
        in: '1 tbsp olive oil~, 2 tbsp butter~',
      },
      {
        text: 'Fry the garlic, pour in the stock and let it reduce.',
        in: '4 clove garlic, 0.5 cup stock~',
      },
      {
        text: 'Swirl butter and lemon juice into the sauce until glossy.',
        in: '1 tbsp butter~, lemon juice',
      },
      { text: 'Return the chicken, spoon the sauce over and finish with parsley.', in: 'parsley' },
    ],
    truth: [
      ['thigh', ['Season']],
      ['butter', ['Sear', 4], ['Swirl', 2]],
      ['garlic', ['Fry']],
      ['oil', ['Sear']],
      ['stock', ['Fry']],
      ['lemon', ['Swirl']],
      ['parsley', ['Return']],
      ['salt', ['Season']],
      ['pepper', ['Season']],
    ],
  },
  {
    name: 'two sugars, two peppers, oil three times',
    raw: `600g pork shoulder
2 tbsp brown sugar
1 tbsp caster sugar
1 tsp black pepper
1 red pepper
1 green pepper
3 tbsp vegetable oil
2 tbsp rice vinegar
1 cucumber
3 tbsp soy sauce`,
    salt: [
      {
        text: 'Slice the pork and rub it with sugar, ground pepper, soy and a little oil.',
        in: 'pork, 2 tbsp dark sugar~, pepper, 3 tbsp soy sauce~, 1 tbsp oil~',
      },
      {
        text: 'Slice the cucumber and pickle it in vinegar with white sugar.',
        in: 'cucumber, vinegar, 1 tbsp sugar~',
      },
      {
        text: 'Char the sliced bell peppers in hot oil, then take them out.',
        in: 'bell peppers, 1 tbsp oil~',
      },
      { text: 'Fry the pork in more oil until caramelised.', in: '1 tbsp oil~' },
      { text: 'Toss everything together and serve with the pickles.', in: '' },
    ],
    truth: [
      ['pork', ['rub']],
      ['brown', ['rub']],
      ['caster', ['pickle it']],
      ['black pepper', ['rub']],
      ['red pepper', ['Char']],
      ['green pepper', ['Char']],
      ['oil', ['rub', 1], ['Char', 1], ['Fry the pork', 1]],
      ['vinegar', ['pickle it']],
      ['cucumber', ['pickle it']],
      ['soy', ['rub']],
    ],
  },
  {
    name: 'sections and marinade (own steps)',
    own: true,
    raw: `Chicken shawarma bowls, serves 4

For the marinade
1/4 cup olive oil
2 lemons, juiced
4 garlic cloves, grated
2 tsp cumin
2 tsp paprika
1 tsp turmeric
1 tsp salt

For the bowls
800g chicken thighs
2 cups rice
1 cucumber
2 tomatoes

For the garlic yogurt
1 cup greek yogurt
1 garlic clove
1/2 tsp salt
1 tbsp lemon juice

1. Combine the marinade ingredients, add the chicken and leave for an hour.
2. Mix the yogurt sauce.
3. Cook the rice.
4. Grill the chicken until charred, 6 minutes a side.
5. Chop the vegetables and build the bowls. Drizzle with the sauce.`,
    salt: [
      {
        text: 'Mix the oil, lemon and spices and coat the chicken.',
        in: 'olive oil, lemon juice, garlic, spices, chicken thighs',
      },
      { text: 'Stir the yogurt with garlic and lemon.', in: 'yogurt, garlic, lemon' },
      { text: 'Grill the chicken until charred.', in: '' },
      { text: 'Serve over rice with cucumber and tomato.', in: 'rice, cucumber, tomato' },
    ],
    truth: [
      ['oil', ['marinade']],
      ['lemons', ['marinade']],
      ['cumin', ['marinade']],
      ['paprika', ['marinade']],
      ['turmeric', ['marinade']],
      ['thigh', ['marinade']],
      ['rice', ['rice']],
      ['cucumber', ['bowls']],
      ['tomato', ['bowls']],
      ['yogurt', ['yogurt']],
      ['lemon juice', ['yogurt']],
    ],
  },
  {
    name: 'butter divided in words (own steps)',
    own: true,
    raw: `Mushroom toast
6 tbsp butter, divided
400g mushrooms
2 shallots
1 cup parmesan, plus more for serving
1/2 cup cream
4 slices sourdough
thyme, salt

Melt 2 tbsp of the butter and brown the mushrooms.
Add the shallots, thyme and salt and cook until soft.
Stir in the cream and parmesan until thick.
Spread the remaining butter on the bread and toast it in a pan.
Pile the mushrooms on the toast and grate over extra cheese.`,
    salt: [
      { text: 'Brown the mushrooms in butter.', in: '3 tbsp butter~, mushrooms' },
      { text: 'Add shallots and thyme.', in: 'shallots, thyme' },
      { text: 'Pour in cream and cheese.', in: 'cream, cheese' },
      { text: 'Toast buttered bread and top it.', in: '1 tbsp butter~, 4 slices bread' },
    ],
    truth: [
      ['butter', ['brown the', 2], ['remaining|bread and', 4]],
      ['mushroom', ['brown the']],
      ['shallot', ['shallot']],
      ['parmesan', ['cream', 1], ['Pile|extra', null]],
      ['cream', ['cream']],
      ['sourdough|bread', ['bread and']],
      ['thyme', ['shallot']],
      ['salt', ['shallot']],
    ],
  },
  {
    name: 'butter divided on screen (own steps)',
    own: true,
    raw: `Garlic butter steak
2 ribeye steaks, 6 tbsp butter, 1 tbsp oil, 5 cloves garlic, rosemary, 200g mushrooms, salt, pepper

Season the steaks.
Sear the steaks in oil, 2 minutes a side.
Baste with butter, garlic and rosemary, then rest.
Fry the mushrooms in butter in the same pan.
Slice and serve with the mushrooms on top.`,
    salt: [
      { text: 'Season and sear the steaks.', in: '2 steaks, salt, pepper, 1 tbsp oil~' },
      { text: 'Baste the steaks with foaming butter.', in: '2 tbsp butter~, garlic, rosemary' },
      { text: 'Fry mushrooms in butter.', in: 'mushrooms, 1 tbsp butter~' },
      { text: 'Slice and serve.', in: '' },
    ],
    truth: [
      ['steak', ['Season']],
      ['butter', ['Baste', 4], ['mushrooms in', 2]],
      ['oil', ['Sear']],
      ['garlic', ['Baste']],
      ['rosemary', ['Baste']],
      ['mushroom', ['mushrooms in']],
      ['salt', ['Season']],
      ['pepper', ['Season']],
    ],
  },
  {
    name: 'used three times (own steps)',
    own: true,
    raw: `Baked mac and cheese
450g macaroni
400g cheddar, grated
60g butter
60g flour
1 litre milk
100g breadcrumbs
1 tsp mustard

Boil the macaroni until just tender and drain.
Melt the butter, stir in the flour, then whisk in the milk until thick.
Off the heat, stir in half the cheddar and the mustard.
Fold in the pasta. Layer half in a dish, scatter with 100g cheddar, and add the rest.
Top with the breadcrumbs and the remaining cheddar. Bake 25 min at 200C.`,
    salt: [
      { text: 'Boil pasta.', in: 'macaroni' },
      { text: 'Make a white sauce and melt in the cheese.', in: 'butter, flour, milk, cheese' },
      { text: 'Layer with cheese, top with crumbs and bake.', in: 'cheese, breadcrumbs' },
    ],
    truth: [
      ['macaroni', ['Boil']],
      ['cheddar', ['Off the heat', 200], ['Layer', 100], ['Top', 100]],
      ['butter', ['Melt']],
      ['flour', ['Melt']],
      ['milk', ['Melt']],
      ['crumb', ['Top']],
      ['mustard', ['Off the heat']],
    ],
  },
];
